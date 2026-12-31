import { randomUUID } from "node:crypto";

import { GatewayError, GatewayUnavailableError } from "@/lib/errors";
import { PAYMENT_RATE_LIMIT_MAX } from "@/server/http/rate-limit";
import { createOrder, createProduct } from "@/test/factories";
import { apiRequest } from "@/test/http";
import { customerWithOrder, signedIn, setupFakeGateway } from "@/test/payments";

import { POST } from "./route";

const gateway = setupFakeGateway();

function pay(
    orderId: string,
    {
        session,
        key = randomUUID(),
        headers = {},
    }: {
        session?: string;
        key?: string | null;
        headers?: Record<string, string>;
    } = {},
): Promise<Response> {
    return POST(
        apiRequest(`/api/v1/orders/${orderId}/payments`, {
            method: "POST",
            session,
            headers: { ...(key !== null && { "Idempotency-Key": key }), ...headers },
        }),
        { params: Promise.resolve({ id: orderId }) },
    );
}

describe("POST /api/v1/orders/{id}/payments", () => {
    it("creates a pending Pix payment (201) without internal fields", async () => {
        const { token, order } = await customerWithOrder(3990);

        const response = await pay(order.id, { session: token });

        expect(response.status).toBe(201);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        const { payment } = await response.json();
        expect(payment).toMatchObject({
            orderId: order.id,
            orderStatus: "PENDING_PAYMENT",
            status: "PENDING",
            method: "PIX",
            amountCents: 3990,
            pixCode: expect.stringMatching(/^SIMULATED_PIX_NOT_PAYABLE_/),
            failureReason: null,
            events: [expect.objectContaining({ fromStatus: null, toStatus: "PENDING" })],
        });
        for (const field of ["userId", "providerPaymentId", "idempotencyKey"]) {
            expect(payment).not.toHaveProperty(field);
        }
        expect(payment.events[0]).not.toHaveProperty("correlationId");
    });

    it("returns the same payment with 200 when the key is repeated", async () => {
        const { token, order } = await customerWithOrder();
        const key = randomUUID();
        const first = await (await pay(order.id, { session: token, key })).json();

        const response = await pay(order.id, { session: token, key });

        expect(response.status).toBe(200);
        expect((await response.json()).payment.id).toBe(first.payment.id);
    });

    it.each<{ key: string | null; label: string }>([
        { key: null, label: "missing" },
        { key: "short", label: "too short" },
        { key: "has spaces in the key", label: "malformed" },
    ])("returns 400 when the Idempotency-Key is $label", async ({ key }) => {
        const { token, order } = await customerWithOrder();

        const response = await pay(order.id, { session: token, key });

        expect(response.status).toBe(400);
        const { error } = await response.json();
        expect(error.code).toBe("VALIDATION_FAILED");
        expect(error.details.fieldErrors).toHaveProperty(["Idempotency-Key"]);
    });

    it("returns 401 without a session", async () => {
        expect((await pay(randomUUID())).status).toBe(401);
    });

    it("returns 403 for another customer's order and for a cross-site request", async () => {
        const { order } = await customerWithOrder();
        const { token } = await signedIn();
        const own = await customerWithOrder();

        expect((await pay(order.id, { session: token })).status).toBe(403);
        const crossSite = await pay(own.order.id, {
            session: own.token,
            headers: { Origin: "https://evil.example" },
        });
        expect(crossSite.status).toBe(403);
        expect((await crossSite.json()).error.code).toBe("ORIGIN_NOT_ALLOWED");
    });

    it.each([randomUUID(), "not-a-uuid"])("returns 404 for order %s", async (id) => {
        const { token } = await signedIn();

        const response = await pay(id, { session: token });

        expect(response.status).toBe(404);
        expect((await response.json()).error.code).toBe("ORDER_NOT_FOUND");
    });

    it("returns 409 for a paid order and while another payment is in progress", async () => {
        const { user, token, order } = await customerWithOrder();
        const paid = await createOrder(user.id, [await createProduct()], "PAID");
        await pay(order.id, { session: token });

        const inProgress = await pay(order.id, { session: token });
        const alreadyPaid = await pay(paid.id, { session: token });

        expect(inProgress.status).toBe(409);
        expect((await inProgress.json()).error.code).toBe("PAYMENT_IN_PROGRESS");
        expect(alreadyPaid.status).toBe(409);
        expect((await alreadyPaid.json()).error.code).toBe("ORDER_ALREADY_PAID");
    });

    it.each([
        [new GatewayError({ upstreamStatus: 500 }), 502, "GATEWAY_ERROR"],
        [new GatewayUnavailableError(), 503, "GATEWAY_UNAVAILABLE"],
        [
            new GatewayUnavailableError({
                code: "GATEWAY_NOT_CONFIGURED",
                message: "Not configured.",
            }),
            503,
            "GATEWAY_NOT_CONFIGURED",
        ],
    ])("returns %i/%s when the gateway fails", async (error, status, code) => {
        const { token, order } = await customerWithOrder();
        gateway().failNext(error);

        const response = await pay(order.id, { session: token });

        expect(response.status).toBe(status);
        expect((await response.json()).error.code).toBe(code);
    });

    it("returns 429 after too many payment attempts", async () => {
        const { token } = await signedIn();
        const unknown = randomUUID();
        for (let i = 0; i < PAYMENT_RATE_LIMIT_MAX; i += 1) {
            await pay(unknown, { session: token });
        }

        const response = await pay(unknown, { session: token });

        expect(response.status).toBe(429);
        expect(response.headers.get("Retry-After")).toMatch(/^\d+$/);
    });
});
