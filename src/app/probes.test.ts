// @vitest-environment node
import { GET as health } from "./health/route";
import { GET as ready } from "./ready/route";

// `connection()` needs a live Next.js request scope; outside one it is a no-op for these probes.
vi.mock("next/server", () => ({ connection: vi.fn(async () => undefined) }));

const isDatabaseReady = vi.hoisted(() => vi.fn(async () => true));
vi.mock("@/server/services/health.service", () => ({ isDatabaseReady }));

describe.each([
    ["/health", health],
    ["/ready", ready],
])("GET %s", (_path, handler) => {
    it("returns 200 with an ok status", async () => {
        const response = await handler();

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ status: "ok" });
    });

    it("is never cached", async () => {
        const response = await handler();

        expect(response.headers.get("Cache-Control")).toBe("no-store");
        expect(response.headers.get("Content-Type")).toContain("application/json");
    });
});

describe("GET /ready without a database", () => {
    it("returns 503 with an unavailable status", async () => {
        isDatabaseReady.mockResolvedValueOnce(false);

        const response = await ready();

        expect(response.status).toBe(503);
        expect(await response.json()).toEqual({ status: "unavailable" });
        expect(response.headers.get("Cache-Control")).toBe("no-store");
    });
});

describe("GET /health", () => {
    it("never checks the database (liveness must survive a database outage)", async () => {
        isDatabaseReady.mockClear();

        await health();

        expect(isDatabaseReady).not.toHaveBeenCalled();
    });
});
