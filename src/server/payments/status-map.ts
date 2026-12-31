import "server-only";

import type { OrderStatus, PaymentStatus } from "@/generated/prisma/client";
import { GatewayError } from "@/lib/errors";
import type { SimulationOutcome } from "@/schemas/payment";
import { type GatewayPaymentStatus, isGatewayPaymentStatus } from "@/schemas/webhook";

import type { GatewayAction } from "./gateway";

/** Gateway `status` values → local payment status (MASTERPLAN §5.3). */
const PAYMENT_STATUS_BY_GATEWAY_STATUS: Readonly<Record<GatewayPaymentStatus, PaymentStatus>> = {
    pending: "PENDING",
    approved: "APPROVED",
    confirmed: "APPROVED",
    captured: "APPROVED",
    declined: "DECLINED",
    failed: "FAILED",
    cancelled: "CANCELLED",
    canceled: "CANCELLED",
    expired: "EXPIRED",
    refunded: "REFUNDED",
};

/** Order status that follows each payment status (MASTERPLAN §5.3). */
const ORDER_STATUS_BY_PAYMENT_STATUS: Readonly<Record<PaymentStatus, OrderStatus>> = {
    PENDING: "PENDING_PAYMENT",
    APPROVED: "PAID",
    DECLINED: "PAYMENT_FAILED",
    FAILED: "PAYMENT_FAILED",
    EXPIRED: "PAYMENT_FAILED",
    CANCELLED: "CANCELLED",
    REFUNDED: "REFUNDED",
};

/** Gateway action and the status it should produce, per sandbox outcome. */
const SIMULATIONS: Readonly<
    Record<SimulationOutcome, { action: GatewayAction; to: PaymentStatus }>
> = {
    approve: { action: "approve", to: "APPROVED" },
    decline: { action: "decline", to: "DECLINED" },
    expire: { action: "expire", to: "EXPIRED" },
    cancel: { action: "cancel", to: "CANCELLED" },
};

/**
 * Local status for a gateway `status` string (case-insensitive).
 *
 * @throws {GatewayError} for a status the gateway documentation does not list.
 */
export function toPaymentStatus(gatewayStatus: string): PaymentStatus {
    const key = gatewayStatus.toLowerCase();
    if (!isGatewayPaymentStatus(key)) {
        throw new GatewayError({ message: "The payment gateway returned an unknown status." });
    }
    return PAYMENT_STATUS_BY_GATEWAY_STATUS[key];
}

/** The order status a payment in `status` puts its order in. */
export function toOrderStatus(status: PaymentStatus): OrderStatus {
    return ORDER_STATUS_BY_PAYMENT_STATUS[status];
}

/** The gateway action a sandbox outcome runs, and the status the payment should reach. */
export function simulationFor(outcome: SimulationOutcome): {
    action: GatewayAction;
    to: PaymentStatus;
} {
    return SIMULATIONS[outcome];
}
