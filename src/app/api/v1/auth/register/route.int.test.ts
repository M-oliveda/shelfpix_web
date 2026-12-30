import { validateSessionToken } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { resetAuthRateLimits } from "@/server/http/rate-limit";
import { createUser } from "@/test/factories";
import { apiRequest, sessionCookieFrom } from "@/test/http";

import { POST } from "./route";

const PATH = "/api/v1/auth/register";
const VALID = { name: "Ada Lovelace", email: "Ada@Example.com", password: "correct horse battery" };

const register = (options: Parameters<typeof apiRequest>[1] = {}): Promise<Response> =>
    POST(apiRequest(PATH, { method: "POST", body: VALID, ...options }), undefined);

beforeEach(() => resetAuthRateLimits());

describe("POST /api/v1/auth/register", () => {
    it("creates the account, returns 201 with the public user, and sets the session cookie", async () => {
        const response = await register({ headers: { "X-Correlation-ID": "reg-1" } });

        expect(response.status).toBe(201);
        expect(response.headers.get("X-Correlation-ID")).toBe("reg-1");
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        const body = await response.json();
        expect(body).toEqual({
            user: {
                id: expect.any(String),
                name: "Ada Lovelace",
                email: "ada@example.com",
                role: "CUSTOMER",
                createdAt: expect.any(String),
            },
        });
        expect(JSON.stringify(body)).not.toMatch(/password/i);

        const setCookie = response.headers.get("Set-Cookie") ?? "";
        expect(setCookie).toContain("HttpOnly");
        expect(setCookie).toMatch(/SameSite=lax/i);
        const token = sessionCookieFrom(response);
        await expect(validateSessionToken(getDb(), token)).resolves.toMatchObject({
            id: body.user.id,
        });
    });

    it("ignores a role sent by the client", async () => {
        const response = await register({ body: { ...VALID, role: "ADMIN" } });

        expect(response.status).toBe(201);
        expect((await response.json()).user.role).toBe("CUSTOMER");
    });

    it("returns 400 with field errors for invalid input", async () => {
        const response = await register({ body: { name: "", email: "nope", password: "short" } });

        expect(response.status).toBe(400);
        const { error } = await response.json();
        expect(error.code).toBe("VALIDATION_FAILED");
        expect(Object.keys(error.details.fieldErrors).sort()).toEqual([
            "email",
            "name",
            "password",
        ]);
        await expect(getDb().user.count()).resolves.toBe(0);
    });

    it("returns 400 for malformed JSON", async () => {
        const response = await register({ body: "{oops" });

        expect(response.status).toBe(400);
        expect((await response.json()).error.code).toBe("INVALID_JSON");
    });

    it("returns 409 when the email is already registered, whatever its case", async () => {
        await createUser({ email: "ada@example.com" });

        const response = await register();

        expect(response.status).toBe(409);
        expect((await response.json()).error.code).toBe("EMAIL_TAKEN");
        expect(sessionCookieFrom(response)).toBeUndefined();
    });

    it("returns 403 for a cross-site request", async () => {
        const response = await register({ headers: { Origin: "https://evil.example" } });

        expect(response.status).toBe(403);
        expect((await response.json()).error.code).toBe("ORIGIN_NOT_ALLOWED");
        await expect(getDb().user.count()).resolves.toBe(0);
    });

    it("returns 415 for a non-JSON body", async () => {
        const response = await register({ headers: { "Content-Type": "text/plain" } });

        expect(response.status).toBe(415);
    });

    it("returns 413 for an oversized body", async () => {
        const response = await register({ body: { ...VALID, name: "x".repeat(20_000) } });

        expect(response.status).toBe(413);
        expect((await response.json()).error.code).toBe("PAYLOAD_TOO_LARGE");
    });

    it("returns 429 with Retry-After once an IP spends its budget", async () => {
        // AUTH_RATE_LIMIT_MAX defaults to 10. Invalid bodies keep the loop fast: the limit is
        // checked before the body is read.
        for (let attempt = 0; attempt < 10; attempt += 1) {
            const response = await register({ ip: "203.0.113.7", body: {} });
            expect(response.status).toBe(400);
        }

        const blocked = await register({ ip: "203.0.113.7" });

        expect(blocked.status).toBe(429);
        expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThan(0);
        expect((await blocked.json()).error.code).toBe("RATE_LIMITED");

        // Other clients keep their own budget.
        expect((await register({ ip: "203.0.113.8" })).status).toBe(201);
    });
});
