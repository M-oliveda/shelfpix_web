import { z } from "zod";

/** Payment statuses the gateway reports (MASTERPLAN §5.3), including the US spelling of "canceled". */
export const GATEWAY_PAYMENT_STATUSES = [
    "pending",
    "approved",
    "confirmed",
    "captured",
    "declined",
    "failed",
    "cancelled",
    "canceled",
    "expired",
    "refunded",
] as const;

export type GatewayPaymentStatus = (typeof GATEWAY_PAYMENT_STATUSES)[number];

/** True for a status listed in {@link GATEWAY_PAYMENT_STATUSES} (exact, lowercase). */
export function isGatewayPaymentStatus(value: string): value is GatewayPaymentStatus {
    return (GATEWAY_PAYMENT_STATUSES as readonly string[]).includes(value);
}

export const WEBHOOK_EVENT_TYPES = ["payment.status_changed"] as const;

/** What the receiver did with an event; every one is acknowledged with 200. */
export const WEBHOOK_OUTCOMES = ["applied", "duplicate", "ignored"] as const;

export type WebhookOutcome = (typeof WEBHOOK_OUTCOMES)[number];

/** An opaque provider identifier: short, URL-safe, safe to log. */
const providerIdSchema = z
    .string()
    .min(1)
    .max(128)
    .regex(/^[A-Za-z0-9_.:-]+$/);

/**
 * Body of `POST /api/v1/webhooks/juntos-se-faz` (MASTERPLAN §7). The gateway sends no webhooks
 * today (§5.2), so this is Shelfpix's own contract: one status change of one gateway payment.
 */
export const gatewayWebhookSchema = z.object({
    /** Unique per event; a redelivery repeats it, which is how duplicates are detected. */
    eventId: providerIdSchema,
    type: z.enum(WEBHOOK_EVENT_TYPES),
    data: z.object({
        /** The gateway's payment id (`payments_…`), not ours. */
        paymentId: providerIdSchema,
        status: z.enum(GATEWAY_PAYMENT_STATUSES),
    }),
    occurredAt: z.iso.datetime({ offset: true }),
});

export type GatewayWebhookEvent = z.output<typeof gatewayWebhookSchema>;

/** Response of the webhook receiver. */
export const webhookAckSchema = z.object({
    received: z.literal(true),
    outcome: z.enum(WEBHOOK_OUTCOMES),
});

export type WebhookAck = z.output<typeof webhookAckSchema>;
