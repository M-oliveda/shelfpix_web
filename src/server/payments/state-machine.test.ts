// @vitest-environment node
import type { PaymentStatus } from "@/generated/prisma/client";
import { InvalidTransitionError } from "@/lib/errors";

import {
    assertTransition,
    canTransition,
    isSettledStatus,
    PAYMENT_TRANSITIONS,
} from "./state-machine";

const STATUSES: PaymentStatus[] = [
    "PENDING",
    "APPROVED",
    "DECLINED",
    "FAILED",
    "CANCELLED",
    "EXPIRED",
    "REFUNDED",
];

const ALLOWED = new Set([
    "PENDING>APPROVED",
    "PENDING>DECLINED",
    "PENDING>FAILED",
    "PENDING>EXPIRED",
    "PENDING>CANCELLED",
    "APPROVED>REFUNDED",
]);

const PAIRS = STATUSES.flatMap((from) => STATUSES.map((to) => [from, to] as const));

describe("payment state machine", () => {
    it("lists every status", () => {
        expect(Object.keys(PAYMENT_TRANSITIONS).sort()).toEqual([...STATUSES].sort());
    });

    it.each(PAIRS)("%s → %s follows MASTERPLAN §6.4", (from, to) => {
        const isAllowed = ALLOWED.has(`${from}>${to}`);

        expect(canTransition(from, to)).toBe(isAllowed);
        if (isAllowed) {
            expect(() => assertTransition(from, to)).not.toThrow();
        } else {
            expect(() => assertTransition(from, to)).toThrow(InvalidTransitionError);
        }
    });

    it("names both statuses when a transition is refused", () => {
        expect(() => assertTransition("APPROVED", "DECLINED")).toThrow(
            "Payment cannot transition from APPROVED to DECLINED.",
        );
    });

    it("treats every status but PENDING as settled", () => {
        expect(STATUSES.filter((status) => !isSettledStatus(status))).toEqual(["PENDING"]);
    });
});
