// @vitest-environment node
import { GatewayError } from "@/lib/errors";

import { simulationFor, toOrderStatus, toPaymentStatus } from "./status-map";

describe("toPaymentStatus", () => {
    it.each([
        ["pending", "PENDING"],
        ["approved", "APPROVED"],
        ["confirmed", "APPROVED"],
        ["captured", "APPROVED"],
        ["declined", "DECLINED"],
        ["failed", "FAILED"],
        ["cancelled", "CANCELLED"],
        ["canceled", "CANCELLED"],
        ["expired", "EXPIRED"],
        ["refunded", "REFUNDED"],
        ["APPROVED", "APPROVED"],
    ])("maps gateway %s to %s", (gateway, local) => {
        expect(toPaymentStatus(gateway)).toBe(local);
    });

    it("rejects an unknown status as a gateway error", () => {
        expect(() => toPaymentStatus("teleported")).toThrow(GatewayError);
    });
});

describe("toOrderStatus", () => {
    it.each([
        ["PENDING", "PENDING_PAYMENT"],
        ["APPROVED", "PAID"],
        ["DECLINED", "PAYMENT_FAILED"],
        ["FAILED", "PAYMENT_FAILED"],
        ["EXPIRED", "PAYMENT_FAILED"],
        ["CANCELLED", "CANCELLED"],
        ["REFUNDED", "REFUNDED"],
    ] as const)("maps %s to %s", (payment, order) => {
        expect(toOrderStatus(payment)).toBe(order);
    });
});

describe("simulationFor", () => {
    it.each([
        ["approve", "approve", "APPROVED"],
        ["decline", "decline", "DECLINED"],
        ["expire", "expire", "EXPIRED"],
        ["cancel", "cancel", "CANCELLED"],
    ] as const)("%s runs the %s action and expects %s", (outcome, action, to) => {
        expect(simulationFor(outcome)).toEqual({ action, to });
    });
});
