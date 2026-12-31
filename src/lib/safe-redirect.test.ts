// @vitest-environment node
import { DEFAULT_REDIRECT_PATH, safeRedirectPath } from "./safe-redirect";

describe("safeRedirectPath", () => {
    it.each([
        ["/", "/"],
        ["/orders", "/orders"],
        ["/orders?status=PAID&page=2", "/orders?status=PAID&page=2"],
        ["/books/clean-code#reviews", "/books/clean-code#reviews"],
        ["/a/../b", "/b"],
        // An encoded newline stays a harmless, still-encoded path.
        ["/%0a", "/%0a"],
        // Locale prefixes are dropped; the locale-aware router adds the active one back.
        ["/en", "/"],
        ["/pt-BR/orders?status=PAID", "/orders?status=PAID"],
        ["/english-books", "/english-books"],
    ])("keeps the same-site path %s", (value, expected) => {
        expect(safeRedirectPath(value)).toBe(expected);
    });

    it.each([
        undefined,
        null,
        42,
        ["/orders", "/cart"],
        "",
        "orders",
        "https://evil.example/",
        "//evil.example",
        "/\\evil.example",
        "\\\\evil.example",
        "/\t/evil.example",
        "javascript:alert(1)",
    ])("falls back to the default for %j", (value) => {
        expect(safeRedirectPath(value)).toBe(DEFAULT_REDIRECT_PATH);
    });
});
