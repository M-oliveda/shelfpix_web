import { randomUUID } from "node:crypto";

import { createSessionForUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { createOrder, createPayment, createProduct, createUser } from "@/test/factories";
import { apiRequest } from "@/test/http";

import { GET } from "./route";

const get = (id: string, session?: string): Promise<Response> =>
    GET(apiRequest(`/api/v1/orders/${id}`, { session }), { params: Promise.resolve({ id }) });

async function sessionFor(role: "CUSTOMER" | "ADMIN" = "CUSTOMER") {
    const user = await createUser({ role });
    const { token } = await createSessionForUser(getDb(), user.id);
    return { user, token };
}

describe("GET /api/v1/orders/{id}", () => {
    it("returns the order with items and payments to its owner", async () => {
        const { user, token } = await sessionFor();
        const order = await createOrder(user.id, [await createProduct({ priceCents: 2500 })]);
        const payment = await createPayment(order, { pixCode: "000201pix" });

        const response = await get(order.id, token);

        expect(response.status).toBe(200);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        const body = await response.json();
        expect(body.order).toMatchObject({
            id: order.id,
            status: "PENDING_PAYMENT",
            totalCents: 2500,
            items: [expect.objectContaining({ unitPriceCents: 2500, lineTotalCents: 2500 })],
            payments: [
                expect.objectContaining({
                    id: payment.id,
                    status: "PENDING",
                    pixCode: "000201pix",
                    events: [],
                }),
            ],
        });
        expect(body.order).not.toHaveProperty("userId");
        expect(body.order.payments[0]).not.toHaveProperty("idempotencyKey");
    });

    it("returns any order to an admin", async () => {
        const order = await createOrder((await createUser()).id, [await createProduct()]);
        const { token } = await sessionFor("ADMIN");

        expect((await get(order.id, token)).status).toBe(200);
    });

    it("returns 403 to another customer", async () => {
        const order = await createOrder((await createUser()).id, [await createProduct()]);
        const { token } = await sessionFor();

        const response = await get(order.id, token);

        expect(response.status).toBe(403);
        expect((await response.json()).error.code).toBe("FORBIDDEN");
    });

    it.each([randomUUID(), "not-a-uuid"])("returns 404 for %s", async (id) => {
        const { token } = await sessionFor();

        const response = await get(id, token);

        expect(response.status).toBe(404);
        expect((await response.json()).error.code).toBe("ORDER_NOT_FOUND");
    });

    it("returns 401 without a session", async () => {
        expect((await get(randomUUID())).status).toBe(401);
    });
});
