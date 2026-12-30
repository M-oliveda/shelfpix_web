import { z } from "zod";

import { ORDER_STATUSES, orderPaymentSchema } from "./order";

export const PAYMENT_STATUSES = [
    "PENDING",
    "APPROVED",
    "DECLINED",
    "FAILED",
    "CANCELLED",
    "EXPIRED",
    "REFUNDED",
] as const;

export type PaymentStatusValue = (typeof PAYMENT_STATUSES)[number];

/** Sandbox outcomes `POST /payments/{id}/simulate` accepts (MASTERPLAN §7). */
export const SIMULATION_OUTCOMES = ["approve", "decline", "expire", "cancel"] as const;

export type SimulationOutcome = (typeof SIMULATION_OUTCOMES)[number];

/** Header that makes `POST /orders/{id}/payments` safe to repeat. */
export const IDEMPOTENCY_KEY_HEADER = "Idempotency-Key";

/** A UUID fits; so does any opaque client token of 8–128 URL-safe characters. */
export const idempotencyKeySchema = z
    .string()
    .min(8)
    .max(128)
    .regex(/^[A-Za-z0-9_-]+$/);

/** The `{id}` path parameter of payment routes. */
export const paymentIdSchema = z.uuid();

/** Body of `POST /api/v1/payments/{id}/simulate`. */
export const simulatePaymentSchema = z.object({
    outcome: z.enum(SIMULATION_OUTCOMES),
});

export type SimulatePaymentData = z.output<typeof simulatePaymentSchema>;

/**
 * A payment as the payment routes return it: the order's payment shape plus the order it pays
 * and that order's status, so a polling client can follow both.
 */
export const paymentSchema = orderPaymentSchema.extend({
    status: z.enum(PAYMENT_STATUSES),
    orderId: z.uuid(),
    orderStatus: z.enum(ORDER_STATUSES),
});

export type PaymentDto = z.infer<typeof paymentSchema>;

export const paymentResponseSchema = z.object({ payment: paymentSchema });

export type PaymentResponse = z.infer<typeof paymentResponseSchema>;
