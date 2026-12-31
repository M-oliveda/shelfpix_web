// @vitest-environment node
import { ForbiddenError } from "@/lib/errors";

import { assertSameOrigin } from "./origin";

vi.mock("@/lib/env", () => ({
    getEnv: () => ({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000/" }),
}));

const SITE = "http://localhost:3000";

function request(method: string, headers: Record<string, string> = {}): Request {
    return new Request(`${SITE}/api/v1/auth/login`, { method, headers });
}

describe("assertSameOrigin", () => {
    it("ignores safe methods whatever their origin", () => {
        for (const method of ["GET", "HEAD", "OPTIONS"]) {
            expect(() =>
                assertSameOrigin(request(method, { Origin: "https://evil.example" })),
            ).not.toThrow();
        }
    });

    it("accepts a matching Origin, compared against the configured site origin", () => {
        expect(() => assertSameOrigin(request("POST", { Origin: SITE }))).not.toThrow();
    });

    it.each(["https://evil.example", "http://localhost:3001", "null"])(
        "rejects Origin %s",
        (origin) => {
            const call = (): void => assertSameOrigin(request("POST", { Origin: origin }));

            expect(call).toThrow(ForbiddenError);
            expect(call).toThrow("Request origin is not allowed.");
        },
    );

    it("rejects a cross-site fetch without Origin", () => {
        expect(() => assertSameOrigin(request("POST", { "Sec-Fetch-Site": "cross-site" }))).toThrow(
            expect.objectContaining({ code: "ORIGIN_NOT_ALLOWED" }),
        );
    });

    it.each(["same-origin", "none"])("accepts Sec-Fetch-Site %s without Origin", (fetchSite) => {
        expect(() =>
            assertSameOrigin(request("DELETE", { "Sec-Fetch-Site": fetchSite })),
        ).not.toThrow();
    });

    it("accepts non-browser clients that send neither header", () => {
        expect(() => assertSameOrigin(request("POST"))).not.toThrow();
    });

    it("takes an explicit site origin", () => {
        expect(() =>
            assertSameOrigin(
                request("POST", { Origin: "https://shelfpix.example" }),
                "https://shelfpix.example",
            ),
        ).not.toThrow();
    });
});
