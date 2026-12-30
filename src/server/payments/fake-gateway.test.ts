// @vitest-environment node
import { GatewayError } from "@/lib/errors";

import { FakePaymentGateway } from "./fake-gateway";

describe("FakePaymentGateway", () => {
    it("creates a pending, non-payable Pix charge and records the call", async () => {
        const gateway = new FakePaymentGateway();

        const charge = await gateway.createPixCharge({ amountCents: 2990, reference: "p1" });

        expect(charge.status).toBe("pending");
        expect(charge.providerPaymentId).toMatch(/^fake_/);
        expect(charge.pixCode).toMatch(/^SIMULATED_PIX_NOT_PAYABLE_FAKE_[0-9A-F]{32}$/);
        expect(gateway.calls).toEqual([
            { kind: "create", input: { amountCents: 2990, reference: "p1" } },
        ]);
    });

    it.each([
        ["approve", "approved"],
        ["decline", "declined"],
        ["expire", "expired"],
        ["cancel", "cancelled"],
        ["refund", "refunded"],
    ] as const)("answers %s with %s", async (action, status) => {
        expect(await new FakePaymentGateway().runAction("fake_1", action)).toEqual({ status });
    });

    it("throws queued failures in order, then recovers", async () => {
        const gateway = new FakePaymentGateway();
        const first = new GatewayError({ message: "first" });
        const second = new GatewayError({ message: "second" });
        gateway.failNext(first);
        gateway.failNext(second);

        await expect(gateway.createPixCharge({ amountCents: 1, reference: "r" })).rejects.toBe(
            first,
        );
        await expect(gateway.runAction("fake_1", "approve")).rejects.toBe(second);
        await expect(gateway.runAction("fake_1", "approve")).resolves.toEqual({
            status: "approved",
        });
    });
});
