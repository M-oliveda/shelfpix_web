// @vitest-environment node
import { hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
    it("produces an argon2id PHC string with the configured cost", async () => {
        const hashed = await hashPassword("correct horse battery staple");

        expect(hashed).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
        expect(hashed).not.toContain("correct horse");
    });

    it("salts every hash", async () => {
        const [a, b] = await Promise.all([
            hashPassword("same-password"),
            hashPassword("same-password"),
        ]);

        expect(a).not.toBe(b);
    });

    it("verifies the right password and rejects a wrong one", async () => {
        const hashed = await hashPassword("s3cret-passphrase");

        await expect(verifyPassword(hashed, "s3cret-passphrase")).resolves.toBe(true);
        await expect(verifyPassword(hashed, "S3cret-passphrase")).resolves.toBe(false);
    });

    it("treats a malformed hash as a mismatch", async () => {
        await expect(verifyPassword("not-a-hash", "anything")).resolves.toBe(false);
    });
});
