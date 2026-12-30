import "server-only";

import type { Logger } from "@/lib/logger";
import { hashPassword } from "@/server/auth/password";
import type { Db } from "@/server/db";
import { upsertProductBySlug } from "@/server/repositories/product.repository";
import { upsertUserByEmail } from "@/server/repositories/user.repository";

import { SEED_CATALOG } from "./catalog";

export type SeedAdmin = { email: string; password: string };

export type SeedResult = { products: number; admin: "upserted" | "skipped" };

/**
 * Idempotent seed: upserts the sample catalog by slug and, when credentials are given, the admin
 * account by email. Running it again changes nothing except re-hashing the admin password, so a
 * changed `ADMIN_PASSWORD` takes effect on the next run. Logs counts only, never the email.
 */
export async function seedDatabase(
    db: Db,
    admin: SeedAdmin | undefined,
    logger: Pick<Logger, "info" | "warn">,
): Promise<SeedResult> {
    for (const product of SEED_CATALOG) {
        await upsertProductBySlug(db, product);
    }
    logger.info("seed.products_upserted", { count: SEED_CATALOG.length });

    if (!admin) {
        logger.warn("seed.admin_skipped", { reason: "ADMIN_EMAIL or ADMIN_PASSWORD not set" });
        return { products: SEED_CATALOG.length, admin: "skipped" };
    }

    await upsertUserByEmail(db, {
        name: "Shelfpix Admin",
        email: admin.email.trim().toLowerCase(),
        passwordHash: await hashPassword(admin.password),
        role: "ADMIN",
    });
    logger.info("seed.admin_upserted");

    return { products: SEED_CATALOG.length, admin: "upserted" };
}
