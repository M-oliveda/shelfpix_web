import "server-only";

import type { PaymentStatus } from "@/generated/prisma/client";
import { InvalidTransitionError } from "@/lib/errors";

/**
 * Allowed payment status changes (MASTERPLAN §6.4). `PENDING` is the only open state; `APPROVED`
 * can still be refunded; everything else is final. The gateway does not check the previous state
 * itself (§5.2), so every change is validated here first.
 */
export const PAYMENT_TRANSITIONS: Readonly<Record<PaymentStatus, readonly PaymentStatus[]>> = {
    PENDING: ["APPROVED", "DECLINED", "FAILED", "EXPIRED", "CANCELLED"],
    APPROVED: ["REFUNDED"],
    DECLINED: [],
    FAILED: [],
    EXPIRED: [],
    CANCELLED: [],
    REFUNDED: [],
};

/** True when a payment may move from `from` to `to`. */
export function canTransition(from: PaymentStatus, to: PaymentStatus): boolean {
    return PAYMENT_TRANSITIONS[from].includes(to);
}

/**
 * @throws {InvalidTransitionError} when the state machine forbids `from → to`.
 */
export function assertTransition(from: PaymentStatus, to: PaymentStatus): void {
    if (!canTransition(from, to)) throw new InvalidTransitionError(from, to);
}

/** True for statuses the UI stops polling at: nothing but a refund can follow them. */
export function isSettledStatus(status: PaymentStatus): boolean {
    return status !== "PENDING";
}
