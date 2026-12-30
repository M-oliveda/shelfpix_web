// @vitest-environment node
import { http, HttpResponse } from "msw";

import { GatewayError, GatewayUnavailableError } from "@/lib/errors";
import { server, setupMswServer } from "@/test/msw";

import { JuntosSeFazClient, type JuntosSeFazClientOptions, toReais } from "./juntos-se-faz.client";

const BASE_URL = "https://gateway.test/gateway/api/v1";
const TOKEN = "test-token";

setupMswServer();

function makeClient(overrides: Partial<JuntosSeFazClientOptions> = {}) {
    const logger = { warn: vi.fn(), error: vi.fn() };
    const sleep = vi.fn(async (_ms: number): Promise<void> => {});
    const client = new JuntosSeFazClient({
        baseUrl: `${BASE_URL}/`,
        token: TOKEN,
        timeoutMs: 1000,
        logger,
        sleep,
        ...overrides,
    });
    return { client, logger, sleep };
}

const CREATED = {
    id: "pay_123",
    type: "payment",
    status: "pending",
    pix_code: "SIMULATED_PIX_NOT_PAYABLE_ABC",
    environment: "staging",
    simulated: true,
    created_at: "2026-12-30T12:00:00Z",
};

describe("toReais", () => {
    it.each([
        [2990, 29.9],
        [1, 0.01],
        [100, 1],
        [123456, 1234.56],
    ])("converts %i cents to %d reais", (cents, reais) => {
        expect(toReais(cents)).toBe(reais);
    });
});

describe("JuntosSeFazClient.createPixCharge", () => {
    it("posts the charge in reais with the bearer token and maps the answer", async () => {
        let received: { auth: string | null; body: unknown } | null = null;
        server.use(
            http.post(`${BASE_URL}/payments`, async ({ request }) => {
                received = {
                    auth: request.headers.get("Authorization"),
                    body: await request.json(),
                };
                return HttpResponse.json(CREATED, { status: 201 });
            }),
        );
        const { client } = makeClient();

        const charge = await client.createPixCharge({ amountCents: 2990, reference: "p-1" });

        expect(charge).toEqual({
            providerPaymentId: "pay_123",
            status: "pending",
            pixCode: "SIMULATED_PIX_NOT_PAYABLE_ABC",
        });
        expect(received).toEqual({
            auth: `Bearer ${TOKEN}`,
            body: { amount: 29.9, currency: "BRL", reference: "p-1", method: "pix" },
        });
    });

    it("accepts a numeric gateway id", async () => {
        server.use(
            http.post(`${BASE_URL}/payments`, () =>
                HttpResponse.json({ ...CREATED, id: 42 }, { status: 201 }),
            ),
        );

        const charge = await makeClient().client.createPixCharge({
            amountCents: 100,
            reference: "r",
        });

        expect(charge.providerPaymentId).toBe("42");
    });

    it("fails with GATEWAY_NOT_CONFIGURED without a token, before any request", async () => {
        const { client } = makeClient({ token: null });

        await expect(
            client.createPixCharge({ amountCents: 1, reference: "r" }),
        ).rejects.toMatchObject({
            name: "GatewayUnavailableError",
            code: "GATEWAY_NOT_CONFIGURED",
        });
    });

    it("rejects a 2xx body it cannot read as a gateway error, without retrying", async () => {
        const handler = vi.fn(() => HttpResponse.json({ id: "x" }, { status: 201 }));
        server.use(http.post(`${BASE_URL}/payments`, handler));

        await expect(
            makeClient().client.createPixCharge({ amountCents: 1, reference: "r" }),
        ).rejects.toBeInstanceOf(GatewayError);
        expect(handler).toHaveBeenCalledTimes(1);
    });

    it("rejects a non-JSON 2xx body as a gateway error", async () => {
        server.use(
            http.post(`${BASE_URL}/payments`, () => new HttpResponse("ok", { status: 200 })),
        );

        await expect(
            makeClient().client.createPixCharge({ amountCents: 1, reference: "r" }),
        ).rejects.toBeInstanceOf(GatewayError);
    });
});

describe("JuntosSeFazClient error handling", () => {
    const failWith = (status: number) => {
        const handler = vi.fn(() => HttpResponse.json({ error: "x", token: TOKEN }, { status }));
        server.use(http.post(`${BASE_URL}/payments/:id/approve`, handler));
        return handler;
    };

    it.each([
        [400, GatewayError, 1],
        [404, GatewayError, 1],
        [413, GatewayError, 1],
        [422, GatewayError, 1],
        [500, GatewayError, 2],
        [502, GatewayError, 2],
        [429, GatewayUnavailableError, 2],
        [503, GatewayUnavailableError, 2],
    ])("maps %i to %O after %i attempt(s)", async (status, ErrorClass, attempts) => {
        const handler = failWith(status);
        const { client, sleep } = makeClient();

        const failure = client.runAction("pay_1", "approve");

        await expect(failure).rejects.toBeInstanceOf(ErrorClass);
        await expect(failure).rejects.toMatchObject({ upstreamStatus: status });
        expect(handler).toHaveBeenCalledTimes(attempts);
        expect(sleep).toHaveBeenCalledTimes(attempts - 1);
    });

    it("treats a rejected token as unavailable, logs it as an error and does not retry", async () => {
        const handler = failWith(401);
        const { client, logger } = makeClient();

        await expect(client.runAction("pay_1", "approve")).rejects.toMatchObject({
            name: "GatewayUnavailableError",
            code: "GATEWAY_UNAVAILABLE",
            upstreamStatus: 401,
        });
        expect(handler).toHaveBeenCalledTimes(1);
        expect(logger.error).toHaveBeenCalledWith("gateway.unauthorized", {
            operation: "POST /payments/:id/approve",
            gatewayStatus: 401,
        });
        expect(JSON.stringify(logger.error.mock.calls)).not.toContain(TOKEN);
    });

    it("succeeds when the single retry does", async () => {
        let calls = 0;
        server.use(
            http.post(`${BASE_URL}/payments/:id/decline`, () => {
                calls += 1;
                return calls === 1
                    ? new HttpResponse(null, { status: 503 })
                    : HttpResponse.json({ status: "declined" });
            }),
        );
        const { client, logger } = makeClient();

        expect(await client.runAction("pay_1", "decline")).toEqual({ status: "declined" });
        expect(logger.warn).toHaveBeenCalledWith("gateway.request_failed", {
            operation: "POST /payments/:id/decline",
            attempt: 1,
            gatewayStatus: 503,
        });
    });

    it("retries a network failure once, then reports the gateway as unavailable", async () => {
        const handler = vi.fn(() => HttpResponse.error());
        server.use(http.post(`${BASE_URL}/payments/:id/cancel`, handler));
        const { client, logger } = makeClient();

        await expect(client.runAction("pay_1", "cancel")).rejects.toMatchObject({
            code: "GATEWAY_UNAVAILABLE",
        });
        expect(handler).toHaveBeenCalledTimes(2);
        expect(logger.warn).toHaveBeenLastCalledWith("gateway.request_failed", {
            operation: "POST /payments/:id/cancel",
            attempt: 2,
            reason: "network",
        });
    });

    it("reports a timeout as unavailable after one retry", async () => {
        const timeout = Object.assign(new Error("timed out"), { name: "TimeoutError" });
        const fetchMock = vi.fn(async () => {
            throw timeout;
        });
        const { client, logger } = makeClient({ fetch: fetchMock });

        await expect(client.runAction("pay_1", "expire")).rejects.toBeInstanceOf(
            GatewayUnavailableError,
        );
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(logger.warn).toHaveBeenCalledWith(
            "gateway.request_failed",
            expect.objectContaining({ reason: "timeout" }),
        );
    });

    it("escapes the gateway id in the path", async () => {
        const fetchMock = vi.fn(async () => HttpResponse.json({ status: "refunded" }));
        const { client } = makeClient({ fetch: fetchMock });

        await client.runAction("a/b", "refund");

        expect(fetchMock).toHaveBeenCalledWith(
            `${BASE_URL}/payments/a%2Fb/refund`,
            expect.objectContaining({ method: "POST" }),
        );
    });

    it("waits with jittered backoff before retrying", async () => {
        failWith(500);
        const { client, sleep } = makeClient({ retryDelayMs: 200 });

        await expect(client.runAction("pay_1", "approve")).rejects.toBeInstanceOf(GatewayError);

        const [waited] = sleep.mock.calls.map(([ms]) => ms);
        expect(waited).toBeGreaterThanOrEqual(200);
        expect(waited).toBeLessThanOrEqual(300);
    });
});

describe("JuntosSeFazClient defaults", () => {
    it("uses the global fetch and a real timer when none are injected", async () => {
        server.use(
            http.post(`${BASE_URL}/payments/:id/approve`, () =>
                HttpResponse.json({ status: "approved" }),
            ),
        );
        const client = new JuntosSeFazClient({
            baseUrl: BASE_URL,
            token: TOKEN,
            timeoutMs: 1000,
            retryDelayMs: 1,
            logger: { warn: vi.fn(), error: vi.fn() },
        });

        expect(await client.runAction("pay_1", "approve")).toEqual({ status: "approved" });
    });

    it("sleeps for real between attempts by default", async () => {
        let calls = 0;
        server.use(
            http.post(`${BASE_URL}/payments/:id/approve`, () => {
                calls += 1;
                return calls === 1
                    ? new HttpResponse(null, { status: 500 })
                    : HttpResponse.json({ status: "approved" });
            }),
        );
        const client = new JuntosSeFazClient({
            baseUrl: BASE_URL,
            token: TOKEN,
            timeoutMs: 1000,
            retryDelayMs: 1,
            logger: { warn: vi.fn(), error: vi.fn() },
        });

        expect(await client.runAction("pay_1", "approve")).toEqual({ status: "approved" });
        expect(calls).toBe(2);
    });
});
