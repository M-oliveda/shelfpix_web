import type { OrderDto } from "@/schemas/order";
import type { PaymentDto, PaymentStatusValue } from "@/schemas/payment";

export const ORDER_ID = "8c0e3f4a-5b6c-4d7e-8f90-a1b2c3d4e5f6";
export const PAYMENT_ID = "1f2e3d4c-5b6a-4789-8abc-def012345678";
export const OTHER_PAYMENT_ID = "2a3b4c5d-6e7f-4801-9abc-def012345679";
export const PIX_CODE = "SIMULATED_PIX_NOT_PAYABLE_TEST";

const CREATED_AT = "2026-12-30T15:04:00.000Z";

type PaymentOverrides = Partial<Omit<PaymentDto, "status">> & { status?: PaymentStatusValue };

/** A payment as the payment routes return it; `PENDING` with a Pix code unless overridden. */
export function paymentDto({
    status = "PENDING",
    ...overrides
}: PaymentOverrides = {}): PaymentDto {
    const id = overrides.id ?? PAYMENT_ID;
    const events: PaymentDto["events"] = [
        {
            id: `${id.slice(0, 8)}-0000-4000-8000-000000000001`,
            fromStatus: null,
            toStatus: "PENDING",
            source: "GATEWAY",
            createdAt: CREATED_AT,
        },
    ];
    if (status !== "PENDING") {
        events.push({
            id: `${id.slice(0, 8)}-0000-4000-8000-000000000002`,
            fromStatus: "PENDING",
            toStatus: status,
            source: status === "FAILED" ? "GATEWAY" : "SIMULATION",
            createdAt: "2026-12-30T15:05:00.000Z",
        });
    }
    const orderStatus: PaymentDto["orderStatus"] =
        status === "PENDING"
            ? "PENDING_PAYMENT"
            : status === "APPROVED"
              ? "PAID"
              : status === "CANCELLED" || status === "REFUNDED"
                ? status
                : "PAYMENT_FAILED";
    return {
        id,
        orderId: ORDER_ID,
        orderStatus,
        status,
        method: "PIX",
        amountCents: 9980,
        pixCode: PIX_CODE,
        failureReason: status === "FAILED" ? "GATEWAY_UNAVAILABLE" : null,
        createdAt: CREATED_AT,
        updatedAt: status === "PENDING" ? CREATED_AT : "2026-12-30T15:05:00.000Z",
        events,
        ...overrides,
    };
}

/** An order with one line; its status follows the newest payment, if any. */
export function orderDto(payments: readonly PaymentDto[] = []): OrderDto {
    return {
        id: ORDER_ID,
        status: payments[0]?.orderStatus ?? "PENDING_PAYMENT",
        totalCents: 9980,
        createdAt: CREATED_AT,
        updatedAt: CREATED_AT,
        items: [
            {
                id: "3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f",
                productId: "4d5e6f7a-8b9c-4d0e-8f1a-2b3c4d5e6f7a",
                slug: "pix-in-practice",
                title: "Pix in Practice",
                author: "Ana",
                coverUrl: "/covers/pix.svg",
                unitPriceCents: 4990,
                quantity: 2,
                lineTotalCents: 9980,
            },
        ],
        payments: payments.map(({ orderId: _orderId, orderStatus: _orderStatus, ...rest }) => rest),
    };
}
