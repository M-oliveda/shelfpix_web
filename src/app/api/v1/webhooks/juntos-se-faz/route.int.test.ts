import { randomUUID } from "node:crypto";

import { getDb } from "@/server/db";
import { MAX_JSON_BODY_BYTES } from "@/server/http/json-body";
import { signWebhookPayload } from "@/server/payments/webhook-signature";
import { createOrder, createPayment, createProduct, createUser } from "@/test/factories";
import { TEST_ORIGIN } from "@/test/http";

import { POST } from "./route";

// The secret the receiver reads; one test turns it off to check the 503.
const config = vi.hoisted(() => ({
    secret: "test-webhook-secret-0123456789abcdef" as string | null,
}));
vi.mock("@/lib/env", async (importOriginal) => {
    const original = await importOriginal<typeof import("@/lib/env")>();
    return { ...original, getEnv: () => ({ ...original.getEnv(), WEBHOOK_SECRET: config.secret }) };
});

const SECRET = "test-webhook-secret-0123456789abcdef";
const PATH = "/api/v1/webhooks/juntos-se-faz";

afterEach(() => {
    config.secret = SECRET;
});

async function pendingGatewayPayment() {
    const user = await createUser();
    const order = await createOrder(user.id, [await createProduct({ priceCents: 4990 })]);
    const providerPaymentId = `payments_${randomUUID()}`;
    const payment = await createPayment(order, { providerPaymentId });
    return { order, payment, providerPaymentId };
}

function eventBody(
    providerPaymentId: string,
    status = "approved",
    eventId = `evt_${randomUUID()}`,
) {
    return JSON.stringify({
        eventId,
        type: "payment.status_changed",
        data: { paymentId: providerPaymentId, status },
        occurredAt: new Date().toISOString(),
    });
}

/** A webhook delivery as a gateway would send it: no cookie, no Origin. */
function deliver(
    body: string,
    {
        signature,
        headers = {},
    }: { signature?: string | null; headers?: Record<string, string> } = {},
): Promise<Response> {
    const signatureHeader = signature === undefined ? signWebhookPayload(SECRET, body) : signature;
    return POST(
        new Request(`${TEST_ORIGIN}${PATH}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...(signatureHeader !== null && { "X-Webhook-Signature": signatureHeader }),
                ...headers,
            },
            body,
        }),
        undefined,
    );
}

const errorCode = async (response: Response): Promise<string> =>
    ((await response.json()) as { error: { code: string } }).error.code;

describe("POST /api/v1/webhooks/juntos-se-faz", () => {
    it("applies a signed event and acknowledges it", async () => {
        const { order, payment, providerPaymentId } = await pendingGatewayPayment();

        const response = await deliver(eventBody(providerPaymentId), {
            headers: { "X-Correlation-ID": "hook-1" },
        });

        expect(response.status).toBe(200);
        expect(response.headers.get("X-Correlation-ID")).toBe("hook-1");
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        expect(await response.json()).toEqual({ received: true, outcome: "applied" });
        expect(
            await getDb().payment.findUniqueOrThrow({ where: { id: payment.id } }),
        ).toMatchObject({ status: "APPROVED" });
        expect(await getDb().order.findUniqueOrThrow({ where: { id: order.id } })).toMatchObject({
            status: "PAID",
        });
        expect(
            await getDb().paymentEvent.findFirstOrThrow({ where: { paymentId: payment.id } }),
        ).toMatchObject({ source: "WEBHOOK", correlationId: "hook-1" });
    });

    it("acknowledges a redelivery as a duplicate", async () => {
        const { providerPaymentId } = await pendingGatewayPayment();
        const body = eventBody(providerPaymentId);

        await deliver(body);
        const response = await deliver(body);

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ received: true, outcome: "duplicate" });
    });

    it("acknowledges an event for an unknown payment as ignored", async () => {
        const response = await deliver(eventBody("payments_unknown"));

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ received: true, outcome: "ignored" });
    });

    it.each([
        ["no signature", null],
        ["a malformed signature", "nonsense"],
        ["a signature from another secret", "other"],
        ["an expired signature", "stale"],
    ])("rejects %s with 401 and changes nothing", async (_label, kind) => {
        const { payment, providerPaymentId } = await pendingGatewayPayment();
        const body = eventBody(providerPaymentId);
        const signature =
            kind === "other"
                ? signWebhookPayload("x".repeat(36), body)
                : kind === "stale"
                  ? signWebhookPayload(SECRET, body, Math.floor(Date.now() / 1000) - 3600)
                  : kind;

        const response = await deliver(body, { signature });

        expect(response.status).toBe(401);
        expect(await errorCode(response)).toBe("WEBHOOK_SIGNATURE_INVALID");
        expect(
            (await getDb().payment.findUniqueOrThrow({ where: { id: payment.id } })).status,
        ).toBe("PENDING");
    });

    it("rejects a body changed after signing", async () => {
        const { providerPaymentId } = await pendingGatewayPayment();
        const signed = eventBody(providerPaymentId, "approved");
        const tampered = signed.replace("approved", "refunded");

        const response = await deliver(tampered, { signature: signWebhookPayload(SECRET, signed) });

        expect(response.status).toBe(401);
    });

    it("answers 400 for signed but unparseable JSON", async () => {
        const response = await deliver("{not json");

        expect(response.status).toBe(400);
        expect(await errorCode(response)).toBe("INVALID_JSON");
    });

    it("answers 400 with field errors for a signed but invalid event", async () => {
        const response = await deliver(
            JSON.stringify({ eventId: "evt 1", type: "payment.created", data: {} }),
        );

        expect(response.status).toBe(400);
        const { error } = (await response.json()) as {
            error: { code: string; details: { fieldErrors: Record<string, string[]> } };
        };
        expect(error.code).toBe("VALIDATION_FAILED");
        expect(Object.keys(error.details.fieldErrors).sort()).toEqual(
            ["data", "eventId", "occurredAt", "type"].sort(),
        );
    });

    it("answers 415 for a non-JSON content type", async () => {
        const response = await deliver("{}", { headers: { "Content-Type": "text/plain" } });

        expect(response.status).toBe(415);
    });

    it("answers 413 for a body over the limit", async () => {
        const response = await deliver("x".repeat(MAX_JSON_BODY_BYTES + 1));

        expect(response.status).toBe(413);
    });

    it("answers 503 while no secret is configured", async () => {
        config.secret = null;

        const response = await deliver("{}");

        expect(response.status).toBe(503);
        expect(await errorCode(response)).toBe("WEBHOOK_NOT_CONFIGURED");
    });
});
