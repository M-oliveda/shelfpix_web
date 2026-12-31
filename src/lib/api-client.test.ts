import { http, HttpResponse } from "msw";

import { server, setupMswServer } from "@/test/msw";

import { ApiError, apiFetch } from "./api-client";

setupMswServer();

describe("apiFetch", () => {
    it("sends JSON same-origin and resolves with the parsed body", async () => {
        let received: { contentType: string | null; body: unknown } | undefined;
        server.use(
            http.post("*/api/v1/echo", async ({ request }) => {
                received = {
                    contentType: request.headers.get("Content-Type"),
                    body: await request.json(),
                };
                return HttpResponse.json({ ok: true }, { status: 201 });
            }),
        );

        await expect(
            apiFetch<{ ok: boolean }>("/api/v1/echo", { method: "POST", body: { a: 1 } }),
        ).resolves.toEqual({ ok: true });
        expect(received).toEqual({ contentType: "application/json", body: { a: 1 } });
    });

    it("sends no body or content type for a plain GET", async () => {
        server.use(
            http.get("*/api/v1/thing", ({ request }) =>
                HttpResponse.json({ contentType: request.headers.get("Content-Type") }),
            ),
        );

        await expect(apiFetch("/api/v1/thing")).resolves.toEqual({ contentType: null });
    });

    it("resolves with undefined for 204", async () => {
        server.use(http.post("*/api/v1/empty", () => new HttpResponse(null, { status: 204 })));

        await expect(apiFetch("/api/v1/empty", { method: "POST" })).resolves.toBeUndefined();
    });

    it("rejects with the error body's code, correlation id and field errors", async () => {
        server.use(
            http.post("*/api/v1/fail", () =>
                HttpResponse.json(
                    {
                        error: {
                            code: "VALIDATION_FAILED",
                            message: "Validation failed: email",
                            details: { fieldErrors: { email: ["Bad."] } },
                            correlationId: "corr-1",
                        },
                    },
                    { status: 400 },
                ),
            ),
        );

        const error = await apiFetch("/api/v1/fail", { method: "POST", body: {} }).catch(
            (caught: unknown) => caught,
        );

        expect(error).toBeInstanceOf(ApiError);
        expect(error).toMatchObject({
            name: "ApiError",
            status: 400,
            code: "VALIDATION_FAILED",
            correlationId: "corr-1",
            fieldErrors: { email: ["Bad."] },
        });
    });

    it("exposes other error details", async () => {
        server.use(
            http.post("*/api/v1/orders", () =>
                HttpResponse.json(
                    {
                        error: {
                            code: "PRODUCT_UNAVAILABLE",
                            message: "Gone.",
                            details: { productIds: ["p1"] },
                            correlationId: "corr-2",
                        },
                    },
                    { status: 422 },
                ),
            ),
        );

        await expect(
            apiFetch("/api/v1/orders", { method: "POST", body: {} }),
        ).rejects.toMatchObject({
            status: 422,
            code: "PRODUCT_UNAVAILABLE",
            details: { productIds: ["p1"] },
            fieldErrors: undefined,
        });
    });

    it("reports a body without a usable error as UNEXPECTED_RESPONSE", async () => {
        server.use(
            http.get("*/api/v1/html", () =>
                HttpResponse.text("<h1>Bad gateway</h1>", { status: 502 }),
            ),
        );

        await expect(apiFetch("/api/v1/html")).rejects.toMatchObject({
            status: 502,
            code: "UNEXPECTED_RESPONSE",
            correlationId: undefined,
        });
    });

    it("reports a failed request as NETWORK_ERROR", async () => {
        server.use(http.get("*/api/v1/down", () => HttpResponse.error()));

        await expect(apiFetch("/api/v1/down")).rejects.toMatchObject({
            status: 0,
            code: "NETWORK_ERROR",
        });
    });
});
