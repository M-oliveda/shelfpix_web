import { randomUUID } from "node:crypto";

import { createPayment } from "@/test/factories";
import { apiRequest } from "@/test/http";
import { customerWithOrder, signedIn } from "@/test/payments";

import { GET } from "./route";

const get = (id: string, session?: string): Promise<Response> =>
    GET(apiRequest(`/api/v1/payments/${id}`, { session }), { params: Promise.resolve({ id }) });

describe("GET /api/v1/payments/{id}", () => {
    it("returns the payment with its order status to the owner", async () => {
        const { token, order } = await customerWithOrder(1500);
        const payment = await createPayment(order, { pixCode: "SIMULATED_PIX" });

        const response = await get(payment.id, token);

        expect(response.status).toBe(200);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        expect((await response.json()).payment).toMatchObject({
            id: payment.id,
            orderId: order.id,
            orderStatus: "PENDING_PAYMENT",
            status: "PENDING",
            amountCents: 1500,
            pixCode: "SIMULATED_PIX",
            events: [],
        });
    });

    it("returns any payment to an admin and 403 to another customer", async () => {
        const { order } = await customerWithOrder();
        const payment = await createPayment(order);
        const admin = await signedIn("ADMIN");
        const stranger = await signedIn();

        expect((await get(payment.id, admin.token)).status).toBe(200);
        const forbidden = await get(payment.id, stranger.token);
        expect(forbidden.status).toBe(403);
        expect((await forbidden.json()).error.code).toBe("FORBIDDEN");
    });

    it.each([randomUUID(), "pay_1"])("returns 404 for %s", async (id) => {
        const { token } = await signedIn();

        const response = await get(id, token);

        expect(response.status).toBe(404);
        expect((await response.json()).error.code).toBe("PAYMENT_NOT_FOUND");
    });

    it("returns 401 without a session", async () => {
        expect((await get(randomUUID())).status).toBe(401);
    });
});
