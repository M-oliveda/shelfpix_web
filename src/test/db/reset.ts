import { getDb } from "@/server/db";

/**
 * Empties every application table (the migrations table is kept) so each test starts from a known
 * state. Integration files run one at a time (`fileParallelism: false`), so this never races.
 */
export async function resetDatabase(): Promise<void> {
    const db = getDb();
    const tables = await db.$queryRaw<{ tablename: string }[]>`
        SELECT tablename FROM pg_tables
        WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;

    if (tables.length === 0) return;

    const list = tables.map(({ tablename }) => `"public"."${tablename}"`).join(", ");
    await db.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}
