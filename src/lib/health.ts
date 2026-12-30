import { connection } from "next/server";

export type HealthStatus = { status: "ok" | "unavailable" };

/**
 * Builds a probe response: 200 `{ status: "ok" }`, or 503 `{ status: "unavailable" }` when `check`
 * resolves to false. `connection()` opts the handler out of build-time prerendering (Cache
 * Components), so the probe always reflects the running instance.
 */
export async function healthResponse(check?: () => Promise<boolean>): Promise<Response> {
    await connection();
    const isHealthy = check ? await check() : true;
    const body: HealthStatus = { status: isHealthy ? "ok" : "unavailable" };

    return Response.json(body, {
        status: isHealthy ? 200 : 503,
        headers: { "Cache-Control": "no-store" },
    });
}
