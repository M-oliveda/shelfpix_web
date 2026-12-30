import { createSessionForUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { createUser } from "@/test/factories";
import { apiRequest } from "@/test/http";

import { GET } from "./route";

const PATH = "/api/v1/auth/me";

describe("GET /api/v1/auth/me", () => {
    it("returns the signed-in user without caching", async () => {
        const user = await createUser();
        const { token } = await createSessionForUser(getDb(), user.id);

        const response = await GET(apiRequest(PATH, { session: token }), undefined);

        expect(response.status).toBe(200);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        expect(await response.json()).toEqual({
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: "CUSTOMER",
                createdAt: user.createdAt.toISOString(),
            },
        });
    });

    it("returns 401 without a session", async () => {
        const response = await GET(apiRequest(PATH), undefined);

        expect(response.status).toBe(401);
        expect((await response.json()).error.code).toBe("UNAUTHENTICATED");
    });

    it("returns 401 for an expired session", async () => {
        const user = await createUser();
        const { token } = await createSessionForUser(getDb(), user.id, new Date("2020-01-01"));

        const response = await GET(apiRequest(PATH, { session: token }), undefined);

        expect(response.status).toBe(401);
    });
});
