// @vitest-environment node
import { GET } from "./route";

// The route's request logger reads the environment; keep the test independent of the machine's.
vi.mock("@/lib/env", () => ({ getEnv: () => ({ APP_ENV: "local", LOG_LEVEL: "info" }) }));

describe("GET /api/v1/openapi.json", () => {
    it("serves the OpenAPI 3.1 document with a correlation id", async () => {
        const response = await GET(
            new Request("http://localhost:3000/api/v1/openapi.json", {
                headers: { "X-Correlation-ID": "docs-test-1" },
            }),
            undefined,
        );

        expect(response.status).toBe(200);
        expect(response.headers.get("Content-Type")).toContain("application/json");
        expect(response.headers.get("Cache-Control")).toBe("public, max-age=300");
        expect(response.headers.get("X-Correlation-ID")).toBe("docs-test-1");

        const document = await response.json();
        expect(document.openapi).toBe("3.1.0");
        expect(document.info.title).toBe("Shelfpix API");
        expect(document.paths["/api/v1/openapi.json"]).toBeDefined();
    });
});
