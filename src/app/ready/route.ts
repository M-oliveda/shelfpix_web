import { healthResponse } from "@/lib/health";

/** Readiness probe: trivial until the database lands; Phase 2 adds the PostgreSQL check (MASTERPLAN §7). */
export function GET(): Promise<Response> {
    return healthResponse();
}
