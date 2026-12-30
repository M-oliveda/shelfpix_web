import { getDb } from "@/server/db";
import { createUser as insertUser } from "@/test/factories";

import {
    createUser,
    findUserById,
    findUserCredentialsByEmail,
    upsertUserByEmail,
} from "./user.repository";

const data = { name: "Ada Lovelace", email: "ada@example.test", passwordHash: "hash-1" };

describe("user repository", () => {
    it("creates a customer and never returns the password hash", async () => {
        const user = await createUser(getDb(), data);

        expect(user).toMatchObject({
            name: "Ada Lovelace",
            email: "ada@example.test",
            role: "CUSTOMER",
        });
        expect(user).not.toHaveProperty("passwordHash");
    });

    it("rejects a duplicate email with P2002", async () => {
        await createUser(getDb(), data);

        await expect(createUser(getDb(), data)).rejects.toMatchObject({ code: "P2002" });
    });

    it("finds users by id, and null for unknown ids", async () => {
        const user = await insertUser();

        await expect(findUserById(getDb(), user.id)).resolves.toMatchObject({ id: user.id });
        await expect(
            findUserById(getDb(), "00000000-0000-7000-8000-000000000000"),
        ).resolves.toBeNull();
    });

    it("returns credentials only through the email lookup", async () => {
        await createUser(getDb(), data);

        await expect(findUserCredentialsByEmail(getDb(), data.email)).resolves.toMatchObject({
            email: data.email,
            passwordHash: "hash-1",
        });
        await expect(
            findUserCredentialsByEmail(getDb(), "nobody@example.test"),
        ).resolves.toBeNull();
    });

    it("upserts by email: creates first, then updates name, hash and role", async () => {
        const created = await upsertUserByEmail(getDb(), { ...data, role: "ADMIN" });
        const updated = await upsertUserByEmail(getDb(), {
            ...data,
            name: "Admin",
            passwordHash: "hash-2",
            role: "ADMIN",
        });

        expect(updated.id).toBe(created.id);
        expect(updated).toMatchObject({ name: "Admin", role: "ADMIN" });
        await expect(findUserCredentialsByEmail(getDb(), data.email)).resolves.toMatchObject({
            passwordHash: "hash-2",
        });
        expect(await getDb().user.count()).toBe(1);
    });
});
