import "server-only";

import type { PaymentStatus } from "@/generated/prisma/client";
import { getLogger, type Logger } from "@/lib/logger";
import type { GatewayWebhookEvent, WebhookOutcome } from "@/schemas/webhook";
import { getDb } from "@/server/db";
import { canTransition } from "@/server/payments/state-machine";
import { toPaymentStatus } from "@/server/payments/status-map";
import { findPaymentByProviderId } from "@/server/repositories/payment.repository";
import { recordWebhookEvent } from "@/server/repositories/webhook-event.repository";

import {
    logPaymentStatusChange,
    type PaymentTransitionInput,
    recordTransition,
} from "./payment-transition";

/** Collaborators of the webhook service; production code takes the defaults. */
export type WebhookServiceDeps = {
    db?: ReturnType<typeof getDb>;
    logger?: Logger;
    correlationId?: string;
};

/** Why an event was acknowledged without changing anything (logged, not returned). */
type IgnoredReason = "payment_unknown" | "status_unchanged" | "transition_not_allowed";

type HandledEvent =
    | { outcome: "applied"; transition: PaymentTransitionInput }
    | { outcome: "duplicate"; paymentId: string }
    | { outcome: "ignored"; reason: IgnoredReason; paymentId: string | null; to: PaymentStatus };

/**
 * Applies one gateway webhook event (MASTERPLAN §5.2, §10). In a single transaction it records
 * the event id (deduplication) and moves the payment, its order and its audit trail to the
 * reported status with source `WEBHOOK`. Every outcome is acknowledged, so the sender never
 * retries an event that can never apply:
 *
 * - `duplicate`: the event id was already processed.
 * - `ignored`: unknown gateway payment (not recorded, so a redelivery can still apply once the
 *   payment exists), the status is already current, or the state machine forbids the change.
 * - `applied`: the status changed.
 *
 * @throws {InvalidTransitionError} when the payment changed concurrently; nothing is recorded and
 *   the route answers 409, so the sender retries.
 */
export async function handleGatewayWebhook(
    event: GatewayWebhookEvent,
    deps: WebhookServiceDeps = {},
): Promise<WebhookOutcome> {
    const db = deps.db ?? getDb();
    const logger = deps.logger ?? getLogger();
    const correlationId = deps.correlationId ?? null;
    const to = toPaymentStatus(event.data.status);

    const handled = await db.$transaction(async (tx): Promise<HandledEvent> => {
        const payment = await findPaymentByProviderId(tx, event.data.paymentId);
        if (!payment) return { outcome: "ignored", reason: "payment_unknown", paymentId: null, to };

        const isNew = await recordWebhookEvent(tx, {
            eventId: event.eventId,
            payload: {
                eventId: event.eventId,
                type: event.type,
                data: { paymentId: event.data.paymentId, status: event.data.status },
                occurredAt: event.occurredAt,
            },
        });
        if (!isNew) return { outcome: "duplicate", paymentId: payment.id };

        if (payment.status === to) {
            return { outcome: "ignored", reason: "status_unchanged", paymentId: payment.id, to };
        }
        if (!canTransition(payment.status, to)) {
            return {
                outcome: "ignored",
                reason: "transition_not_allowed",
                paymentId: payment.id,
                to,
            };
        }

        const transition: PaymentTransitionInput = {
            paymentId: payment.id,
            orderId: payment.orderId,
            from: payment.status,
            to,
            source: "WEBHOOK",
            correlationId,
        };
        await recordTransition(tx, transition);
        return { outcome: "applied", transition };
    });

    const fields = { eventId: event.eventId, outcome: handled.outcome };
    if (handled.outcome === "applied") {
        logger.info("webhook.received", { ...fields, paymentId: handled.transition.paymentId });
        logPaymentStatusChange(logger, handled.transition);
    } else if (handled.outcome === "duplicate") {
        logger.info("webhook.received", { ...fields, paymentId: handled.paymentId });
    } else {
        // Our own status changes come back as "unchanged": routine. The others deserve a look.
        const level = handled.reason === "status_unchanged" ? "info" : "warn";
        logger.log(level, "webhook.received", {
            ...fields,
            reason: handled.reason,
            paymentId: handled.paymentId,
            to: handled.to,
        });
    }
    return handled.outcome;
}
