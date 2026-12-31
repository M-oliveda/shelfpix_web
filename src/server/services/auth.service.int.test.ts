import { ConflictError, InvalidCredentialsError } from "@/lib/errors";
import { hashPassword } from "@/server/auth/password";
import { validateSessionToken } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { isUniqueConstraintError } from "@/server/repositories/prisma-errors";
import { createUser } from "@/test/factories";

import { loginUser, logoutUser, registerUser } from "./auth.service";

const PASSWORD = "correct horse battery";

describe("registerUser", () => {
    it("creates a customer with an argon2id hash and signs them in", async () => {
        const { user, session } = await registerUser({
            name: "Ada",
            email: "ada@example.com",
            password: PASSWORD,
        });

        expect(user).toEqual({
            id: expect.any(String),
            name: "Ada",
            email: "ada@example.com",
            role: "CUSTOMER",
            createdAt: expect.any(Date),
        });
        const stored = await getDb().user.findUniqueOrThrow({ where: { id: user.id } });
        expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
        await expect(validateSessionToken(getDb(), session.token)).resolves.toMatchObject({
            id: user.id,
        });
    });

    it("maps a duplicate email to EMAIL_TAKEN and leaves no extra rows", async () => {
        await createUser({ email: "taken@example.com" });

        const error = await registerUser({
            name: "Copy",
            email: "taken@example.com",
            password: PASSWORD,
        }).catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(ConflictError);
        expect(error).toMatchObject({ code: "EMAIL_TAKEN" });
        await expect(getDb().user.count()).resolves.toBe(1);
        await expect(getDb().session.count()).resolves.toBe(0);
    });

    it("rethrows unexpected database errors", async () => {
        const failing = {
            $transaction: vi.fn().mockRejectedValue(new Error("connection lost")),
        } as unknown as ReturnType<typeof getDb>;

        await expect(
            registerUser({ name: "Ada", email: "ada@example.com", password: PASSWORD }, failing),
        ).rejects.toThrow("connection lost");
    });
});

describe("loginUser", () => {
    it("signs in with the right password and never returns the hash", async () => {
        const existing = await createUser({
            email: "grace@example.com",
            passwordHash: await hashPassword(PASSWORD),
        });

        const { user, session } = await loginUser({
            email: "grace@example.com",
            password: PASSWORD,
        });

        expect(user.id).toBe(existing.id);
        expect(user).not.toHaveProperty("passwordHash");
        await expect(validateSessionToken(getDb(), session.token)).resolves.toMatchObject({
            id: existing.id,
        });
    });

    it("rejects a wrong password and an unknown email the same way", async () => {
        await createUser({
            email: "grace@example.com",
            passwordHash: await hashPassword(PASSWORD),
        });

        await expect(
            loginUser({ email: "grace@example.com", password: "wrong password" }),
        ).rejects.toBeInstanceOf(InvalidCredentialsError);
        await expect(
            loginUser({ email: "nobody@example.com", password: PASSWORD }),
        ).rejects.toBeInstanceOf(InvalidCredentialsError);
        await expect(getDb().session.count()).resolves.toBe(0);
    });
});

describe("logoutUser", () => {
    it("revokes the session", async () => {
        const { session } = await registerUser({
            name: "Ada",
            email: "ada@example.com",
            password: PASSWORD,
        });

        await expect(logoutUser(session.token)).resolves.toBe(true);
        await expect(logoutUser(session.token)).resolves.toBe(false);
    });
});

describe("isUniqueConstraintError", () => {
    it("recognizes only Prisma P2002", async () => {
        await createUser({ email: "dup@example.com" });
        const duplicate = await createUser({ email: "dup@example.com" }).catch(
            (caught: unknown) => caught,
        );

        expect(isUniqueConstraintError(duplicate)).toBe(true);
        expect(isUniqueConstraintError(new Error("P2002"))).toBe(false);
    });
});
