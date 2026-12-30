import "server-only";

import type { OrderDto, OrderListResponse, OrderSummaryDto } from "@/schemas/order";
import type { OrderDetail, OrderSummary } from "@/server/repositories/order.repository";
import type { OrderPage } from "@/server/services/order.service";

/**
 * An order in the API's wire format (`orderSchema`): ISO dates, per-line totals, and no owner
 * id or internal payment fields (provider ids, idempotency keys, correlation ids).
 */
export function toOrderDto(order: OrderDetail): OrderDto {
    return {
        id: order.id,
        status: order.status,
        totalCents: order.totalCents,
        createdAt: order.createdAt.toISOString(),
        updatedAt: order.updatedAt.toISOString(),
        items: order.items.map((item) => ({
            id: item.id,
            productId: item.productId,
            slug: item.product.slug,
            title: item.product.title,
            author: item.product.author,
            coverUrl: item.product.coverUrl,
            unitPriceCents: item.unitPriceCents,
            quantity: item.quantity,
            lineTotalCents: item.unitPriceCents * item.quantity,
        })),
        payments: order.payments.map((payment) => ({
            id: payment.id,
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
        })),
    };
}

/** One row of `GET /api/v1/orders`. */
export function toOrderSummaryDto(order: OrderSummary): OrderSummaryDto {
    return {
        id: order.id,
        status: order.status,
        totalCents: order.totalCents,
        itemCount: order._count.items,
        createdAt: order.createdAt.toISOString(),
    };
}

/** Body of `GET /api/v1/orders`. */
export function toOrderListResponse({ items, pageInfo }: OrderPage): OrderListResponse {
    return { items: items.map(toOrderSummaryDto), pageInfo };
}
