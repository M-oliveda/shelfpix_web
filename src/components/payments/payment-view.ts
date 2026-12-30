import type { OrderDto } from "@/schemas/order";
import type { PaymentDto } from "@/schemas/payment";

/** A payment as an order payload lists it (no order id or order status). */
export type OrderPaymentDto = OrderDto["payments"][number];

/** How often the order page asks for the status of a pending payment (MASTERPLAN §6.5). */
export const PAYMENT_POLL_INTERVAL_MS = 3000;

/** Served from `public/`: the store ships no real files (MASTERPLAN §2.2). */
export const DEMO_DOWNLOAD_PATH = "/demo/shelfpix-sample.pdf";

/** TanStack Query key of one order, shared by the order page and its payment updates. */
export function orderQueryKey(orderId: string): readonly ["order", string] {
    return ["order", orderId];
}

/** The order's newest payment (the API lists payments newest first), or null before the first. */
export function latestPayment(order: OrderDto): OrderPaymentDto | null {
    return order.payments[0] ?? null;
}

/**
 * True when the customer can start a Pix payment: the order still awaits payment (or the last
 * attempt failed) and no attempt is in progress.
 */
export function canStartPayment(order: OrderDto): boolean {
    const isPayable = order.status === "PENDING_PAYMENT" || order.status === "PAYMENT_FAILED";
    return isPayable && latestPayment(order)?.status !== "PENDING";
}

/**
 * The order with `payment` merged in: replaced when known, prepended when new, and the order
 * status taken from it. A reply older than the copy already held (a slow poll racing a
 * simulation) is ignored, so the page never steps back to an earlier status.
 */
export function applyPayment(order: OrderDto, payment: PaymentDto): OrderDto {
    const known = order.payments.find(({ id }) => id === payment.id) ?? null;
    if (known !== null && Date.parse(known.updatedAt) > Date.parse(payment.updatedAt)) {
        return order;
    }

    const entry: OrderPaymentDto = {
        id: payment.id,
        status: payment.status,
        method: payment.method,
        amountCents: payment.amountCents,
        pixCode: payment.pixCode,
        failureReason: payment.failureReason,
        createdAt: payment.createdAt,
        updatedAt: payment.updatedAt,
        events: payment.events,
    };
    const payments =
        known === null
            ? [entry, ...order.payments]
            : order.payments.map((existing) => (existing.id === payment.id ? entry : existing));
    return { ...order, status: payment.orderStatus, payments };
}
