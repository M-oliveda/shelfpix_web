import "server-only";

import { getLogger } from "@/lib/logger";
import { type Db, getDb } from "@/server/db";
import { pingDatabase } from "@/server/repositories/health.repository";

/** Upper bound for the readiness query, well under Cloud Run's probe timeout. */
export const READINESS_TIMEOUT_MS = 2_000;

/**
 * Whether PostgreSQL answers within `timeoutMs`. Never throws: any failure (unreachable host,
 * bad credentials, timeout, invalid env) becomes `false` and a warning that carries only the error
 * name, since driver messages can include connection details.
 */
export async function isDatabaseReady(
    db?: Db,
    timeoutMs: number = READINESS_TIMEOUT_MS,
): Promise<boolean> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(
            () => reject(new Error("Database readiness check timed out")),
            timeoutMs,
        );
    });

    try {
        await Promise.race([pingDatabase(db ?? getDb()), timeout]);
        return true;
    } catch (error) {
        getLogger().warn("readiness.database_unavailable", {
            error: error instanceof Error ? error.name : "UnknownError",
            timeoutMs,
        });
        return false;
    } finally {
        clearTimeout(timer);
    }
}
