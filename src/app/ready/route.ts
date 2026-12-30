import { healthResponse } from "@/lib/health";
import { isDatabaseReady } from "@/server/services/health.service";

/** Readiness probe: 200 while PostgreSQL answers, 503 otherwise (MASTERPLAN §7). */
export function GET(): Promise<Response> {
    return healthResponse(isDatabaseReady);
}
