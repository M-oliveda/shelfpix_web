import { hashPassword } from "@/server/auth/password";
import { validateSessionToken } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { resetAuthRateLimits } from "@/server/http/rate-limit";
import { captureLogs } from "@/test/capture-logs";
import { createUser } from "@/test/factories";
import { apiRequest, sessionCookieFrom } from "@/test/http";

import { POST } from "./route";

// The real service, wrapped so one test can make it fail unexpectedly.
vi.mock("@/server/services/auth.service", async (importOriginal) => {
    const actual = await importOriginal<typeof import("@/server/services/auth.service")>();
    return { ...actual, loginUser: vi.fn(actual.loginUser) };
});

const PATH = "/api/v1/auth/login";
const PASSWORD = "correct horse battery";

const login = (options: Parameters<typeof apiRequest>[1] = {}): Promise<Response> =>
    POST(
        apiRequest(PATH, {
            method: "POST",
            body: { email: "grace@example.com", password: PASSWORD },
            ...options,
        }),
        undefined,
    );

let passwordHash: string;

beforeAll(async () => {
    passwordHash = await hashPassword(PASSWORD);
});

beforeEach(() => resetAuthRateLimits());

describe("POST /api/v1/auth/login", () => {
    it("returns 200 with the user and a fresh session cookie", async () => {
        const user = await createUser({ email: "grace@example.com", passwordHash });

        const response = await login({
            body: { email: " GRACE@example.com ", password: PASSWORD },
        });

        expect(response.status).toBe(200);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        expect(await response.json()).toEqual({
            user: {
                id: user.id,
                name: user.name,
                email: "grace@example.com",
                role: "CUSTOMER",
                createdAt: user.createdAt.toISOString(),
            },
        });
        await expect(
            validateSessionToken(getDb(), sessionCookieFrom(response)),
        ).resolves.toMatchObject({ id: user.id });
    });

    it("returns the ADMIN role from the database", async () => {
        await createUser({ email: "grace@example.com", passwordHash, role: "ADMIN" });

        const response = await login();

        expect((await response.json()).user.role).toBe("ADMIN");
    });

    it("returns the same 401 for a wrong password and an unknown email, and logs no email", async () => {
        await createUser({ email: "grace@example.com", passwordHash });
        const output = captureLogs();

        const wrongPassword = await login({
            body: { email: "grace@example.com", password: "not the password" },
        });
        const unknownEmail = await login({
            body: { email: "nobody@example.com", password: PASSWORD },
        });

        for (const response of [wrongPassword, unknownEmail]) {
            expect(response.status).toBe(401);
            expect(sessionCookieFrom(response)).toBeUndefined();
            const { error } = await response.json();
            expect(error.code).toBe("INVALID_CREDENTIALS");
            expect(error.message).toBe("Email or password is incorrect.");
        }
        const logged = JSON.stringify(output.lines());
        expect(logged).toContain("auth.login_failed");
        expect(logged).not.toContain("@example.com");
        expect(logged).not.toContain(PASSWORD);
    });

    it("returns 400 when a field is missing", async () => {
        const response = await login({ body: { email: "grace@example.com" } });

        expect(response.status).toBe(400);
        expect((await response.json()).error.details.fieldErrors).toEqual({
            password: ["Enter your password."],
        });
    });

    it("returns 403 for a cross-site request", async () => {
        const response = await login({ headers: { Origin: "https://evil.example" } });

        expect(response.status).toBe(403);
    });

    it("returns 429 once an IP spends its budget", async () => {
        for (let attempt = 0; attempt < 10; attempt += 1) {
            await login({ ip: "198.51.100.1", body: {} });
        }

        const blocked = await login({ ip: "198.51.100.1" });

        expect(blocked.status).toBe(429);
        expect(blocked.headers.get("Retry-After")).not.toBeNull();
    });

    it("turns an unexpected failure into an opaque 500 without logging a failed sign-in", async () => {
        const { loginUser } = await import("@/server/services/auth.service");
        vi.mocked(loginUser).mockRejectedValueOnce(new Error("connection reset"));
        const output = captureLogs();

        const response = await login();

        expect(response.status).toBe(500);
        expect((await response.json()).error.code).toBe("INTERNAL_ERROR");
        const logged = JSON.stringify(output.lines());
        expect(logged).not.toContain("auth.login_failed");
        expect(logged).not.toContain("connection reset");
    });
});
