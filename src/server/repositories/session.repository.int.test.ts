import { getDb } from "@/server/db";
import { createUser } from "@/test/factories";

import {
    createSession,
    deleteExpiredSessions,
    deleteSessionByTokenHash,
    findSessionByTokenHash,
} from "./session.repository";

const HOUR = 60 * 60 * 1000;

describe("session repository", () => {
    it("creates a session and finds it by token hash with its public user", async () => {
        const user = await createUser();
        const expiresAt = new Date(Date.now() + HOUR);

        const session = await createSession(getDb(), {
            userId: user.id,
            tokenHash: "h1",
            expiresAt,
        });
        const found = await findSessionByTokenHash(getDb(), "h1");

        expect(found).toEqual({
            id: session.id,
            expiresAt,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: "CUSTOMER",
                createdAt: user.createdAt,
            },
        });
    });

    it("returns null for an unknown token hash", async () => {
        await expect(findSessionByTokenHash(getDb(), "missing")).resolves.toBeNull();
    });

    it("deletes a session by token hash and reports whether it existed", async () => {
        const user = await createUser();
        await createSession(getDb(), {
            userId: user.id,
            tokenHash: "h2",
            expiresAt: new Date(Date.now() + HOUR),
        });

        await expect(deleteSessionByTokenHash(getDb(), "h2")).resolves.toBe(true);
        await expect(deleteSessionByTokenHash(getDb(), "h2")).resolves.toBe(false);
    });

    it("deletes only sessions expired at or before now", async () => {
        const user = await createUser();
        const now = new Date();
        await createSession(getDb(), {
            userId: user.id,
            tokenHash: "old",
            expiresAt: new Date(now.getTime() - HOUR),
        });
        await createSession(getDb(), { userId: user.id, tokenHash: "edge", expiresAt: now });
        await createSession(getDb(), {
            userId: user.id,
            tokenHash: "live",
            expiresAt: new Date(now.getTime() + HOUR),
        });

        await expect(deleteExpiredSessions(getDb(), now)).resolves.toBe(2);
        await expect(findSessionByTokenHash(getDb(), "live")).resolves.not.toBeNull();
    });

    it("removes sessions when their user is deleted (cascade)", async () => {
        const user = await createUser();
        await createSession(getDb(), {
            userId: user.id,
            tokenHash: "h3",
            expiresAt: new Date(Date.now() + HOUR),
        });

        await getDb().user.delete({ where: { id: user.id } });

        expect(await getDb().session.count()).toBe(0);
    });
});
