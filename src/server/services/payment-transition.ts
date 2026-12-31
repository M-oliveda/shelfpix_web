import "server-only";

import type { PaymentEventSource, PaymentStatus } from "@/generated/prisma/client";
import { InvalidTransitionError } from "@/lib/errors";
import type { Logger } from "@/lib/logger";
import type { Db, getDb } from "@/server/db";
import { assertTransition } from "@/server/payments/state-machine";
import { toOrderStatus } from "@/server/payments/status-map";
import { updateOrderStatus } from "@/server/repositories/order.repository";
import {
    createPaymentEvent,
    transitionPaymentStatus,
} from "@/server/repositories/payment.repository";

/** One payment status change and what caused it. */
export type PaymentTransitionInput = {
    paymentId: string;
    orderId: string;
    from: PaymentStatus;
    to: PaymentStatus;
    source: PaymentEventSource;
    correlationId: string | null;
    failureReason?: string;
};

/**
 * Writes one status change to `payments`, `orders` and `payment_events` with the caller's
 * transaction client, so it can be combined with other writes (the webhook records its event in
 * the same transaction). The payment update only applies while it is still in `from`, so of two
 * concurrent changes exactly one wins.
 *
 * @throws {InvalidTransitionError} when the state machine forbids `from → to`, or the payment
 *   is no longer in `from`.
 */
export async function recordTransition(tx: Db, input: PaymentTransitionInput): Promise<void> {
    const { paymentId, orderId, from, to, source, correlationId, failureReason } = input;
    assertTransition(from, to);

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
}

/**
 * {@link recordTransition} in its own transaction (MASTERPLAN §6.4), then logs
 * `payment.status_changed`. The loser of a concurrent change gets a 409.
 */
export async function applyTransition(
    db: ReturnType<typeof getDb>,
    logger: Logger,
    input: PaymentTransitionInput,
): Promise<void> {
    assertTransition(input.from, input.to);
    await db.$transaction((tx) => recordTransition(tx, input));
    logPaymentStatusChange(logger, input);
}

/** The `payment.status_changed` business event: ids and statuses only. */
export function logPaymentStatusChange(logger: Logger, input: PaymentTransitionInput): void {
    const { paymentId, orderId, from, to, source } = input;
    logger.info("payment.status_changed", { paymentId, orderId, from, to, source });
}
