import { GET } from "./route";

// `connection()` needs a live Next.js request scope; outside one it is a no-op for this probe.
vi.mock("next/server", () => ({ connection: vi.fn(async () => undefined) }));

describe("GET /ready against PostgreSQL", () => {
    it("returns 200 when the database answers", async () => {
        const response = await GET();

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ status: "ok" });
    });
});
