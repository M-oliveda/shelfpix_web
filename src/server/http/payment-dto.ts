import "server-only";

import type { PaymentDto } from "@/schemas/payment";
import type { PaymentWithEvents } from "@/server/repositories/payment.repository";

/**
 * A payment in the API's wire format (`paymentSchema`): ISO dates, the order's status, and no
 * owner id, provider id, idempotency key or correlation ids.
 */
export function toPaymentDto(payment: PaymentWithEvents): PaymentDto {
    return {
        id: payment.id,
        orderId: payment.orderId,
        orderStatus: payment.order.status,
        status: payment.status,
        method: payment.method,
        amountCents: payment.amountCents,
        pixCode: payment.pixCode,
        failureReason: payment.failureReason,
        createdAt: payment.createdAt.toISOString(),
        updatedAt: payment.updatedAt.toISOString(),
        events: payment.events.map((event) => ({
            id: event.id,
            fromStatus: event.fromStatus,
            toStatus: event.toStatus,
            source: event.source,
            createdAt: event.createdAt.toISOString(),
        })),
    };
}
