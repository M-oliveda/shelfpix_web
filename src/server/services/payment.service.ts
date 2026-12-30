import "server-only";

import type { PaymentEventSource, PaymentStatus } from "@/generated/prisma/client";
import { getEnv } from "@/lib/env";
import {
    ConflictError,
    DomainError,
    ForbiddenError,
    InvalidTransitionError,
    NotFoundError,
} from "@/lib/errors";
import { getLogger, type Logger } from "@/lib/logger";
import type { SimulationOutcome } from "@/schemas/payment";
import { getDb } from "@/server/db";
import type { GatewayAction, IPaymentGateway } from "@/server/payments/gateway";
import { getPaymentGateway } from "@/server/payments";
import { assertTransition } from "@/server/payments/state-machine";
import { simulationFor, toOrderStatus, toPaymentStatus } from "@/server/payments/status-map";
import { lockOrderForUpdate, updateOrderStatus } from "@/server/repositories/order.repository";
import {
    attachGatewayCharge,
    createPayment,
    createPaymentEvent,
    findPaymentById,
    findPaymentByIdempotencyKey,
    findPendingPaymentForOrder,
    type PaymentWithEvents,
    transitionPaymentStatus,
} from "@/server/repositories/payment.repository";
import { isUniqueConstraintError } from "@/server/repositories/prisma-errors";
import type { PublicUser } from "@/server/repositories/user.repository";

import { orderNotFound } from "./order.service";

type DbClient = ReturnType<typeof getDb>;

type Actor = Pick<PublicUser, "id" | "role">;

/** Collaborators of the payment service; production code takes the defaults. */
export type PaymentServiceDeps = {
    db?: DbClient;
    gateway?: IPaymentGateway;
    logger?: Logger;
    correlationId?: string;
    /** Overrides `PAYMENTS_SIMULATION_ENABLED`. */
    isSimulationEnabled?: boolean;
};

/** Result of {@link startPayment}: `isReplay` is true when the idempotency key was already used. */
export type StartPaymentResult = { payment: PaymentWithEvents; isReplay: boolean };

/** Order statuses that accept a new payment attempt (MASTERPLAN §5.3). */
const PAYABLE_ORDER_STATUSES = new Set(["PENDING_PAYMENT", "PAYMENT_FAILED"]);

function resolveDeps(deps: PaymentServiceDeps) {
    return {
        db: deps.db ?? getDb(),
        gateway: deps.gateway ?? getPaymentGateway(),
        logger: deps.logger ?? getLogger(),
        correlationId: deps.correlationId ?? null,
    };
}

/** The error for a missing payment, shared with id validation in the routes. */
export function paymentNotFound(): NotFoundError {
    return new NotFoundError("PAYMENT_NOT_FOUND", "Payment not found.");
}

/**
 * Starts a Pix payment for the customer's own order (MASTERPLAN §6.5), idempotently.
 *
 * 1. In one transaction that locks the order row: replay the payment this key already created,
 *    or check the order can be paid, insert a `PENDING` payment for the order total and record
 *    its creation event.
 * 2. Outside the transaction (no lock held during network I/O): create the gateway charge and
 *    store its id and Pix code.
 * 3. If the gateway fails, the payment becomes `FAILED` and the order `PAYMENT_FAILED` in one
 *    transaction, and the gateway error is rethrown (502/503). A new key can then try again.
 *
 * @throws {NotFoundError} `ORDER_NOT_FOUND`. {@link ForbiddenError} when the order is someone
 *   else's (admins included: only the owner pays).
 * @throws {ConflictError} `ORDER_ALREADY_PAID`, `ORDER_NOT_PAYABLE` (cancelled),
 *   `PAYMENT_IN_PROGRESS` (another key already opened a payment) or `IDEMPOTENCY_KEY_REUSED`
 *   (the key belongs to a payment of another order).
 */
export async function startPayment(
    orderId: string,
    user: Actor,
    idempotencyKey: string,
    deps: PaymentServiceDeps = {},
): Promise<StartPaymentResult> {
    const { db, gateway, logger, correlationId } = resolveDeps(deps);

    /** The payment this key already created, as long as it was for this same order. */
    const replay = async (): Promise<StartPaymentResult> => {
        const existing = await findPaymentByIdempotencyKey(db, user.id, idempotencyKey);
        if (existing?.orderId !== orderId) {
            throw new ConflictError(
                "IDEMPOTENCY_KEY_REUSED",
                "This Idempotency-Key was already used for another order.",
            );
        }
        return { payment: await loadPayment(db, existing.id), isReplay: true };
    };

    let created: { id: string; amountCents: number } | "replay";
    try {
        created = await db.$transaction(async (tx) => {
            const order = await lockOrderForUpdate(tx, orderId);
            if (!order) throw orderNotFound();
            if (order.userId !== user.id) throw new ForbiddenError();

            const previous = await findPaymentByIdempotencyKey(tx, user.id, idempotencyKey);
            if (previous) return "replay" as const;

            if (order.status === "PAID" || order.status === "REFUNDED") {
                throw new ConflictError("ORDER_ALREADY_PAID", "This order is already paid.");
            }
            if (!PAYABLE_ORDER_STATUSES.has(order.status)) {
                throw new ConflictError("ORDER_NOT_PAYABLE", "This order can no longer be paid.");
            }
            if (await findPendingPaymentForOrder(tx, order.id)) {
                throw new ConflictError(
                    "PAYMENT_IN_PROGRESS",
                    "This order already has a payment in progress.",
                );
            }

            const payment = await createPayment(tx, {
                orderId: order.id,
                userId: user.id,
                amountCents: order.totalCents,
                idempotencyKey,
            });
            await createPaymentEvent(tx, {
                paymentId: payment.id,
                fromStatus: null,
                toStatus: "PENDING",
                source: "GATEWAY",
                correlationId,
            });
            if (order.status !== "PENDING_PAYMENT") {
                await updateOrderStatus(tx, order.id, "PENDING_PAYMENT");
            }
            return { id: payment.id, amountCents: payment.amountCents };
        });
    } catch (error) {
        // The same key used concurrently on another order lost the unique-index race.
        if (isUniqueConstraintError(error)) return replay();
        throw error;
    }

    if (created === "replay") return replay();

    try {
        const charge = await gateway.createPixCharge({
            amountCents: created.amountCents,
            reference: created.id,
            ...(correlationId && { correlationId }),
        });
        await attachGatewayCharge(db, created.id, {
            providerPaymentId: charge.providerPaymentId,
            pixCode: charge.pixCode,
        });
    } catch (error) {
        if (error instanceof DomainError) {
            await applyTransition(db, logger, {
                paymentId: created.id,
                orderId,
                from: "PENDING",
                to: "FAILED",
                source: "GATEWAY",
                correlationId,
                failureReason: error.code,
            });
        }
        throw error;
    }

    logger.info("payment.created", {
        paymentId: created.id,
        orderId,
        userId: user.id,
        amountCents: created.amountCents,
    });
    return { payment: await loadPayment(db, created.id), isReplay: false };
}

/**
 * A payment as `user` may see it: their own, or any payment for an `ADMIN`.
 *
 * @throws {NotFoundError} `PAYMENT_NOT_FOUND`. {@link ForbiddenError} for another customer's.
 */
export async function getPaymentForUser(
    paymentId: string,
    user: Actor,
    deps: Pick<PaymentServiceDeps, "db"> = {},
): Promise<PaymentWithEvents> {
    const payment = await findPaymentById(deps.db ?? getDb(), paymentId);
    if (!payment) throw paymentNotFound();
    if (payment.userId !== user.id && user.role !== "ADMIN") throw new ForbiddenError();
    return payment;
}

/**
 * Sandbox only: drives the customer's own payment to an outcome through the gateway action of the
 * same name (MASTERPLAN §6.5). The transition is checked before the gateway is called; if the
 * gateway fails the payment stays `PENDING`.
 *
 * @throws {NotFoundError} `SIMULATION_DISABLED` when `PAYMENTS_SIMULATION_ENABLED` is off, or
 *   `PAYMENT_NOT_FOUND`. {@link ForbiddenError} for someone else's payment.
 * @throws {InvalidTransitionError} when the payment is no longer `PENDING`.
 * @throws {ConflictError} `PAYMENT_NOT_READY` while the gateway charge is still being created.
 */
export async function simulatePayment(
    paymentId: string,
    user: Actor,
    outcome: SimulationOutcome,
    deps: PaymentServiceDeps = {},
): Promise<PaymentWithEvents> {
    const isEnabled = deps.isSimulationEnabled ?? getEnv().PAYMENTS_SIMULATION_ENABLED;
    if (!isEnabled) {
        throw new NotFoundError("SIMULATION_DISABLED", "Payment simulation is disabled.");
    }

    const { db } = resolveDeps(deps);
    const payment = await findPaymentById(db, paymentId);
    if (!payment) throw paymentNotFound();
    if (payment.userId !== user.id) throw new ForbiddenError();

    const { action, to } = simulationFor(outcome);
    return runGatewayTransition(payment, action, to, "SIMULATION", deps);
}

/**
 * Admin refund of an `APPROVED` payment: the order becomes `REFUNDED`. The caller checks the role.
 *
 * @throws {NotFoundError} `PAYMENT_NOT_FOUND`. {@link InvalidTransitionError} unless `APPROVED`.
 */
export async function refundPayment(
    paymentId: string,
    deps: PaymentServiceDeps = {},
): Promise<PaymentWithEvents> {
    const { db } = resolveDeps(deps);
    const payment = await findPaymentById(db, paymentId);
    if (!payment) throw paymentNotFound();
    return runGatewayTransition(payment, "refund", "REFUNDED", "ADMIN", deps);
}

/** Validates `payment → to`, runs the gateway action, then records the change. */
async function runGatewayTransition(
    payment: PaymentWithEvents,
    action: GatewayAction,
    to: PaymentStatus,
    source: PaymentEventSource,
    deps: PaymentServiceDeps,
): Promise<PaymentWithEvents> {
    const { db, gateway, logger, correlationId } = resolveDeps(deps);

    assertTransition(payment.status, to);
    if (!payment.providerPaymentId) {
        throw new ConflictError(
            "PAYMENT_NOT_READY",
            "The payment is still being created. Try again in a moment.",
        );
    }

    const result = await gateway.runAction(payment.providerPaymentId, action, {
        ...(correlationId && { correlationId }),
    });
    const reached = toPaymentStatus(result.status);
    if (reached !== to) {
        logger.warn("gateway.unexpected_status", { paymentId: payment.id, action, reached });
        throw new InvalidTransitionError(payment.status, reached);
    }

    await applyTransition(db, logger, {
        paymentId: payment.id,
        orderId: payment.orderId,
        from: payment.status,
        to,
        source,
        correlationId,
    });
    return loadPayment(db, payment.id);
}

type TransitionInput = {
    paymentId: string;
    orderId: string;
    from: PaymentStatus;
    to: PaymentStatus;
    source: PaymentEventSource;
    correlationId: string | null;
    failureReason?: string;
};

/**
 * Writes one status change to `payments`, `orders` and `payment_events` in a single transaction
 * (MASTERPLAN §6.4). The payment update only applies while it is still in `from`, so of two
 * concurrent changes exactly one wins; the loser gets a 409.
 */
async function applyTransition(
    db: DbClient,
    logger: Logger,
    input: TransitionInput,
): Promise<void> {
    const { paymentId, orderId, from, to, source, correlationId, failureReason } = input;
    assertTransition(from, to);

    await db.$transaction(async (tx) => {
        const updated = await transitionPaymentStatus(tx, {
            id: paymentId,
            from,
            to,
            ...(failureReason && { failureReason }),
        });
        if (!updated) throw new InvalidTransitionError(from, to);
        await updateOrderStatus(tx, orderId, toOrderStatus(to));
        await createPaymentEvent(tx, {
            paymentId,
            fromStatus: from,
            toStatus: to,
            source,
            correlationId,
        });
    });

    logger.info("payment.status_changed", { paymentId, orderId, from, to, source });
}

async function loadPayment(db: DbClient, id: string): Promise<PaymentWithEvents> {
    const payment = await findPaymentById(db, id);
    if (!payment) throw paymentNotFound();
    return payment;
}
