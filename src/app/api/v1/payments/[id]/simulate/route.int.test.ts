import { randomUUID } from "node:crypto";

import { GatewayError, GatewayUnavailableError } from "@/lib/errors";
import { createPayment } from "@/test/factories";
import { apiRequest } from "@/test/http";
import { customerWithOrder, signedIn, setupFakeGateway } from "@/test/payments";

import { POST as createPaymentRoute } from "../../../orders/[id]/payments/route";
import { POST } from "./route";

const gateway = setupFakeGateway();

function simulate(
    id: string,
    body: unknown,
    { session, headers = {} }: { session?: string; headers?: Record<string, string> } = {},
): Promise<Response> {
    return POST(
        apiRequest(`/api/v1/payments/${id}/simulate`, { method: "POST", body, session, headers }),
        { params: Promise.resolve({ id }) },
    );
}

async function pendingPayment() {
    const { token, order } = await customerWithOrder();
    const response = await createPaymentRoute(
        apiRequest(`/api/v1/orders/${order.id}/payments`, {
            method: "POST",
            session: token,
            headers: { "Idempotency-Key": randomUUID() },
        }),
        { params: Promise.resolve({ id: order.id }) },
    );
    const { payment } = (await response.json()) as { payment: { id: string } };
    return { token, order, paymentId: payment.id };
}

describe("POST /api/v1/payments/{id}/simulate", () => {
    it.each([
        ["approve", "APPROVED", "PAID"],
        ["decline", "DECLINED", "PAYMENT_FAILED"],
        ["expire", "EXPIRED", "PAYMENT_FAILED"],
        ["cancel", "CANCELLED", "CANCELLED"],
    ])("%s → payment %s, order %s", async (outcome, status, orderStatus) => {
        const { token, paymentId } = await pendingPayment();

        const response = await simulate(paymentId, { outcome }, { session: token });

        expect(response.status).toBe(200);
        expect((await response.json()).payment).toMatchObject({
            id: paymentId,
            status,
            orderStatus,
            events: [
                expect.objectContaining({ toStatus: "PENDING" }),
                expect.objectContaining({
                    fromStatus: "PENDING",
                    toStatus: status,
                    source: "SIMULATION",
                }),
            ],
        });
    });

    it.each([{ outcome: "refund" }, {}, "not json"])("returns 400 for body %o", async (body) => {
        const { token, paymentId } = await pendingPayment();

        const response = await simulate(paymentId, body, { session: token });

        expect(response.status).toBe(400);
    });

    it("returns 401 without a session", async () => {
        expect((await simulate(randomUUID(), { outcome: "approve" })).status).toBe(401);
    });

    it("returns 403 to another customer and to cross-site requests", async () => {
        const { token, paymentId } = await pendingPayment();
        const stranger = await signedIn();

        expect(
            (await simulate(paymentId, { outcome: "approve" }, { session: stranger.token })).status,
        ).toBe(403);
        expect(
            (
                await simulate(
                    paymentId,
                    { outcome: "approve" },
                    { session: token, headers: { Origin: "https://evil.example" } },
                )
            ).status,
        ).toBe(403);
    });

    it.each([randomUUID(), "pay_1"])("returns 404 for %s", async (id) => {
        const { token } = await signedIn();

        const response = await simulate(id, { outcome: "approve" }, { session: token });

        expect(response.status).toBe(404);
        expect((await response.json()).error.code).toBe("PAYMENT_NOT_FOUND");
    });

    it("returns 409 with both statuses once the payment is settled", async () => {
        const { token, paymentId } = await pendingPayment();
        await simulate(paymentId, { outcome: "approve" }, { session: token });

        const response = await simulate(paymentId, { outcome: "decline" }, { session: token });

        expect(response.status).toBe(409);
        expect((await response.json()).error).toMatchObject({
            code: "PAYMENT_INVALID_TRANSITION",
            details: { from: "APPROVED", to: "DECLINED" },
        });
    });

    it("returns 409 while the gateway charge is not created yet", async () => {
        const { token, order } = await customerWithOrder();
        const payment = await createPayment(order);

        const response = await simulate(payment.id, { outcome: "approve" }, { session: token });

        expect(response.status).toBe(409);
        expect((await response.json()).error.code).toBe("PAYMENT_NOT_READY");
    });

    it.each([
        [new GatewayError({ upstreamStatus: 500 }), 502],
        [new GatewayUnavailableError(), 503],
    ])("maps a gateway failure to %i and keeps the payment pending", async (error, status) => {
        const { token, paymentId } = await pendingPayment();
        gateway().failNext(error);

        const response = await simulate(paymentId, { outcome: "approve" }, { session: token });

        expect(response.status).toBe(status);
        const retry = await simulate(paymentId, { outcome: "approve" }, { session: token });
        expect((await retry.json()).payment.status).toBe("APPROVED");
    });
});
