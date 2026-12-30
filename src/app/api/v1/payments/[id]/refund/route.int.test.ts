import { randomUUID } from "node:crypto";

import { GatewayError } from "@/lib/errors";
import { createPayment } from "@/test/factories";
import { apiRequest } from "@/test/http";
import { customerWithOrder, signedIn, setupFakeGateway } from "@/test/payments";

import { POST } from "./route";

const gateway = setupFakeGateway();

const refund = (id: string, session?: string): Promise<Response> =>
    POST(apiRequest(`/api/v1/payments/${id}/refund`, { method: "POST", session }), {
        params: Promise.resolve({ id }),
    });

async function approvedPayment() {
    const { order } = await customerWithOrder();
    return createPayment(order, { status: "APPROVED", providerPaymentId: `fake_${randomUUID()}` });
}

describe("POST /api/v1/payments/{id}/refund", () => {
    it("lets an admin refund an approved payment", async () => {
        const payment = await approvedPayment();
        const { token } = await signedIn("ADMIN");

        const response = await refund(payment.id, token);

        expect(response.status).toBe(200);
        expect((await response.json()).payment).toMatchObject({
            id: payment.id,
            status: "REFUNDED",
            orderStatus: "REFUNDED",
            events: [expect.objectContaining({ fromStatus: "APPROVED", source: "ADMIN" })],
        });
    });

    it("returns 401 without a session and 403 to customers, owners included", async () => {
        const { token, order } = await customerWithOrder();
        const payment = await createPayment(order, { status: "APPROVED" });

        expect((await refund(payment.id)).status).toBe(401);
        expect((await refund(payment.id, token)).status).toBe(403);
    });

    it.each([randomUUID(), "pay_1"])("returns 404 for %s", async (id) => {
        const { token } = await signedIn("ADMIN");

        expect((await refund(id, token)).status).toBe(404);
    });

    it("returns 409 for a payment that is not approved", async () => {
        const { order } = await customerWithOrder();
        const payment = await createPayment(order);
        const { token } = await signedIn("ADMIN");

        const response = await refund(payment.id, token);

        expect(response.status).toBe(409);
        expect((await response.json()).error.code).toBe("PAYMENT_INVALID_TRANSITION");
    });

    it("returns 502 when the gateway refuses the refund", async () => {
        const payment = await approvedPayment();
        const { token } = await signedIn("ADMIN");
        gateway().failNext(new GatewayError({ upstreamStatus: 422 }));

        expect((await refund(payment.id, token)).status).toBe(502);
    });
});
