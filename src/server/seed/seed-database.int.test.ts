import { existsSync } from "node:fs";
import path from "node:path";

import { verifyPassword } from "@/server/auth/password";
import { getDb } from "@/server/db";
import { findUserCredentialsByEmail } from "@/server/repositories/user.repository";

import { SEED_CATALOG } from "./catalog";
import { seedDatabase } from "./seed-database";

const logger = { info: vi.fn(), warn: vi.fn() };
const admin = { email: " Admin@Example.Test ", password: "first-passphrase" };

describe("seedDatabase", () => {
    it("seeds the catalog and the admin on an empty database", async () => {
        const result = await seedDatabase(getDb(), admin, logger);

        expect(result).toEqual({ products: SEED_CATALOG.length, admin: "upserted" });
        expect(await getDb().product.count({ where: { isActive: true } })).toBe(
            SEED_CATALOG.length,
        );
        const stored = await findUserCredentialsByEmail(getDb(), "admin@example.test");
        expect(stored?.role).toBe("ADMIN");
        await expect(verifyPassword(stored?.passwordHash ?? "", "first-passphrase")).resolves.toBe(
            true,
        );
    });

    it("is idempotent and applies a changed admin password", async () => {
        await seedDatabase(getDb(), admin, logger);
        const before = await getDb().product.findMany({
            orderBy: { slug: "asc" },
            select: { id: true, slug: true },
        });

        await seedDatabase(getDb(), { ...admin, password: "second-passphrase" }, logger);

        expect(
            await getDb().product.findMany({
                orderBy: { slug: "asc" },
                select: { id: true, slug: true },
            }),
        ).toEqual(before);
        expect(await getDb().user.count()).toBe(1);
        const stored = await findUserCredentialsByEmail(getDb(), "admin@example.test");
        await expect(verifyPassword(stored?.passwordHash ?? "", "second-passphrase")).resolves.toBe(
            true,
        );
    });

    it("skips the admin with a warning when no credentials are given", async () => {
        const result = await seedDatabase(getDb(), undefined, logger);

        expect(result.admin).toBe("skipped");
        expect(logger.warn).toHaveBeenCalledWith("seed.admin_skipped", expect.any(Object));
        expect(await getDb().user.count()).toBe(0);
    });

    it("logs counts only, never the admin email", async () => {
        await seedDatabase(getDb(), admin, logger);

        expect(JSON.stringify([logger.info.mock.calls, logger.warn.mock.calls])).not.toMatch(
            /example\.test/i,
        );
    });
});

describe("SEED_CATALOG", () => {
    it("has unique slugs, positive prices and a cover per book", () => {
        const slugs = SEED_CATALOG.map((product) => product.slug);

        expect(new Set(slugs).size).toBe(slugs.length);
        for (const product of SEED_CATALOG) {
            expect(product.priceCents).toBeGreaterThan(0);
            expect(product.coverUrl).toBe(`/covers/${product.slug}.svg`);
            expect(existsSync(path.join(process.cwd(), "public", product.coverUrl))).toBe(true);
        }
    });
});
