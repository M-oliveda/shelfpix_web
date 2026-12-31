// @vitest-environment node
import { productListQuerySchema, productSlugSchema, SEARCH_MAX_LENGTH } from "./catalog";

describe("productListQuerySchema", () => {
    it("trims the search and treats a blank one as absent", () => {
        expect(productListQuerySchema.parse({ q: "  dune " })).toEqual({
            q: "dune",
            page: 1,
            pageSize: 12,
        });
        expect(productListQuerySchema.parse({ q: "   " }).q).toBeUndefined();
    });

    it("rejects an overlong search with a translatable key", () => {
        const result = productListQuerySchema.safeParse({ q: "x".repeat(SEARCH_MAX_LENGTH + 1) });
        expect(result.success).toBe(false);
        expect(result.error?.issues[0]?.message).toBe("searchTooLong");
    });
});

describe("productSlugSchema", () => {
    it.each(["clean-code", "book-2"])("accepts %s", (slug) => {
        expect(productSlugSchema.safeParse(slug).success).toBe(true);
    });

    it.each(["", "Clean-Code", "a--b", "-a", "a/b", "x".repeat(121)])("rejects %j", (slug) => {
        expect(productSlugSchema.safeParse(slug).success).toBe(false);
    });
});
