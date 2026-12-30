import { createSessionForUser, validateSessionToken } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { createUser } from "@/test/factories";
import { apiRequest } from "@/test/http";

import { POST } from "./route";

const PATH = "/api/v1/auth/logout";

const logout = (options: Parameters<typeof apiRequest>[1] = {}): Promise<Response> =>
    POST(apiRequest(PATH, { method: "POST", ...options }), undefined);

describe("POST /api/v1/auth/logout", () => {
    it("returns 204, deletes the session and clears the cookie", async () => {
        const user = await createUser();
        const { token } = await createSessionForUser(getDb(), user.id);

        const response = await logout({ session: token });

        expect(response.status).toBe(204);
        expect(await response.text()).toBe("");
        const setCookie = response.headers.get("Set-Cookie") ?? "";
        expect(setCookie).toContain("session=;");
        expect(setCookie).toContain("Max-Age=0");
        await expect(validateSessionToken(getDb(), token)).resolves.toBeNull();
    });

    it("keeps the user's other sessions", async () => {
        const user = await createUser();
        const first = await createSessionForUser(getDb(), user.id);
        const second = await createSessionForUser(getDb(), user.id);

        await logout({ session: first.token });

        await expect(validateSessionToken(getDb(), second.token)).resolves.not.toBeNull();
    });

    it("returns 401 without a session or with one already revoked", async () => {
        const user = await createUser();
        const { token } = await createSessionForUser(getDb(), user.id);
        await logout({ session: token });

        for (const response of [await logout(), await logout({ session: token })]) {
            expect(response.status).toBe(401);
            expect((await response.json()).error.code).toBe("UNAUTHENTICATED");
        }
    });

    it("returns 403 for a cross-site request and keeps the session", async () => {
        const user = await createUser();
        const { token } = await createSessionForUser(getDb(), user.id);

        const response = await logout({
            session: token,
            headers: { Origin: "https://evil.example" },
        });

        expect(response.status).toBe(403);
        await expect(validateSessionToken(getDb(), token)).resolves.not.toBeNull();
    });
});
