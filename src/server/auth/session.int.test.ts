import { getDb } from "@/server/db";
import { createUser } from "@/test/factories";

import {
    createSessionForUser,
    generateSessionToken,
    hashSessionToken,
    revokeSession,
    validateSessionToken,
} from "./session";

const DAY = 24 * 60 * 60 * 1000;

describe("session service against PostgreSQL", () => {
    it("issues a 7-day session and stores only the token hash", async () => {
        const user = await createUser();
        const now = new Date("2026-12-30T12:00:00.000Z");

        const session = await createSessionForUser(getDb(), user.id, now);

        expect(session.expiresAt).toEqual(new Date(now.getTime() + 7 * DAY));
        const rows = await getDb().session.findMany({ where: { userId: user.id } });
        expect(rows).toHaveLength(1);
        expect(rows[0]?.tokenHash).toBe(hashSessionToken(session.token));
        expect(rows[0]?.tokenHash).not.toBe(session.token);
    });

    it("resolves a valid token to its public user", async () => {
        const user = await createUser({ role: "ADMIN" });
        const { token } = await createSessionForUser(getDb(), user.id);

        const resolved = await validateSessionToken(getDb(), token);

        expect(resolved).toEqual({
            id: user.id,
            name: user.name,
            email: user.email,
            role: "ADMIN",
            createdAt: user.createdAt,
        });
        expect(resolved).not.toHaveProperty("passwordHash");
    });

    it("returns null for missing, malformed and unknown tokens", async () => {
        await expect(validateSessionToken(getDb(), undefined)).resolves.toBeNull();
        await expect(validateSessionToken(getDb(), "not a token")).resolves.toBeNull();
        await expect(validateSessionToken(getDb(), generateSessionToken())).resolves.toBeNull();
    });

    it("rejects and deletes an expired session", async () => {
        const user = await createUser();
        const issuedAt = new Date(Date.now() - 8 * DAY);
        const { token, expiresAt } = await createSessionForUser(getDb(), user.id, issuedAt);

        await expect(validateSessionToken(getDb(), token, expiresAt)).resolves.toBeNull();
        await expect(getDb().session.count({ where: { userId: user.id } })).resolves.toBe(0);
    });

    it("revokes a session once", async () => {
        const user = await createUser();
        const { token } = await createSessionForUser(getDb(), user.id);

        await expect(revokeSession(getDb(), token)).resolves.toBe(true);
        await expect(revokeSession(getDb(), token)).resolves.toBe(false);
        await expect(validateSessionToken(getDb(), token)).resolves.toBeNull();
    });

    it("does not touch the database for malformed tokens on revoke", async () => {
        await expect(revokeSession(getDb(), undefined)).resolves.toBe(false);
        await expect(revokeSession(getDb(), "garbage")).resolves.toBe(false);
    });
});
