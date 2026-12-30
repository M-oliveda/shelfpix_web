import "server-only";

import type { Db } from "@/server/db";

/** Round-trips the cheapest possible query; rejects when the database cannot be reached. */
export async function pingDatabase(db: Db): Promise<void> {
    await db.$queryRaw`SELECT 1`;
}
