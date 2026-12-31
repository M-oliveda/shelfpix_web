import "server-only";

import type { TransactionDto, TransactionListResponse } from "@/schemas/admin";
import type { TransactionView } from "@/server/repositories/payment.repository";
import type { TransactionPage } from "@/server/services/admin.service";

/**
 * A payment attempt in the admin wire format (`transactionSchema`): ISO dates, its order and its
 * customer. The Pix code, provider ids and idempotency keys stay on the server.
 */
export function toTransactionDto(payment: TransactionView): TransactionDto {
    return {
        id: payment.id,
        status: payment.status,
        method: payment.method,
        amountCents: payment.amountCents,
        failureReason: payment.failureReason,
        createdAt: payment.createdAt.toISOString(),
        updatedAt: payment.updatedAt.toISOString(),
        order: { id: payment.order.id, status: payment.order.status },
        customer: {
            id: payment.user.id,
            name: payment.user.name,
            email: payment.user.email,
        },
    };
}

/** Body of `GET /api/v1/admin/transactions`. */
export function toTransactionListResponse({
    items,
    pageInfo,
}: TransactionPage): TransactionListResponse {
    return { items: items.map(toTransactionDto), pageInfo };
}
