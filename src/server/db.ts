import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";

import { type Prisma, PrismaClient } from "@/generated/prisma/client";
import { getEnv } from "@/lib/env";

/**
 * A Prisma client or an interactive-transaction client. Repositories accept either, so services
 * can run several repository calls inside one `$transaction` (MASTERPLAN §6.1).
 */
export type Db = PrismaClient | Prisma.TransactionClient;

/** Builds a Prisma Client on the `pg` driver adapter (Prisma 7 has no built-in engine). */
export function createPrismaClient(connectionString: string): PrismaClient {
    return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

// Kept on globalThis so Next.js dev hot reloads reuse one connection pool instead of leaking one
// per reload. In production the module is evaluated once, so this is a plain singleton.
const globalForPrisma = globalThis as typeof globalThis & { shelfpixPrisma?: PrismaClient };

/**
 * Process-wide Prisma Client, created on first use. Lazy so that importing a repository (for
 * example during `next build`) never needs `DATABASE_URL`.
 */
export function getDb(): PrismaClient {
    globalForPrisma.shelfpixPrisma ??= createPrismaClient(getEnv().DATABASE_URL);
    return globalForPrisma.shelfpixPrisma;
}
