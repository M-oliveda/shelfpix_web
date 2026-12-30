import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { getDb } from "@/server/db";
import { createUser } from "@/test/factories";

import { getCurrentUser, requireRole, requireUser } from "./guards";
import { createSessionForUser, SESSION_COOKIE_NAME } from "./session";

const cookieJar = vi.hoisted(() => new Map<string, string>());

// `cookies()` needs a live Next.js request scope; here it reads a test-controlled jar.
vi.mock("next/headers", () => ({
    cookies: vi.fn(async () => ({
        get: (name: string) => {
            const value = cookieJar.get(name);
            return value === undefined ? undefined : { name, value };
        },
    })),
}));

// `connection()` needs a live Next.js request scope; outside one it is a no-op.
vi.mock("next/server", () => ({ connection: vi.fn(async () => undefined) }));

function requestWithCookie(cookie?: string): Request {
    return new Request("http://localhost:3000/api/v1/auth/me", {
        headers: cookie ? { Cookie: cookie } : {},
    });
}

describe("requireUser", () => {
    it("returns the user behind the session cookie", async () => {
        const user = await createUser();
        const { token } = await createSessionForUser(getDb(), user.id);

        const resolved = await requireUser(requestWithCookie(`${SESSION_COOKIE_NAME}=${token}`));

        expect(resolved.id).toBe(user.id);
    });

    it("throws UnauthorizedError without a valid session", async () => {
        await expect(requireUser(requestWithCookie())).rejects.toBeInstanceOf(UnauthorizedError);
        await expect(
            requireUser(requestWithCookie(`${SESSION_COOKIE_NAME}=forged`)),
        ).rejects.toBeInstanceOf(UnauthorizedError);
    });
});

describe("requireRole", () => {
    it("lets a matching role through and forbids the rest", async () => {
        const admin = await createUser({ role: "ADMIN" });
        const customer = await createUser();

        expect(() => requireRole({ ...admin }, "ADMIN")).not.toThrow();
        expect(() => requireRole({ ...customer }, "ADMIN")).toThrow(ForbiddenError);
    });
});

describe("getCurrentUser", () => {
    afterEach(() => cookieJar.clear());

    it("reads the session from the request cookies", async () => {
        const user = await createUser();
        const { token } = await createSessionForUser(getDb(), user.id);
        cookieJar.set(SESSION_COOKIE_NAME, token);

        await expect(getCurrentUser()).resolves.toMatchObject({ id: user.id });
    });

    it("returns null when signed out", async () => {
        await expect(getCurrentUser()).resolves.toBeNull();
    });
});
