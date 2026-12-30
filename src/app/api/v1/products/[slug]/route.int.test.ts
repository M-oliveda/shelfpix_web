import { createProduct } from "@/test/factories";
import { apiRequest } from "@/test/http";

import { GET } from "./route";

const get = (slug: string): Promise<Response> =>
    GET(apiRequest(`/api/v1/products/${slug}`), { params: Promise.resolve({ slug }) });

describe("GET /api/v1/products/{slug}", () => {
    it("returns an active product", async () => {
        const book = await createProduct();

        const response = await get(book.slug);

        expect(response.status).toBe(200);
        expect((await response.json()).product).toMatchObject({ id: book.id, slug: book.slug });
    });

    it.each(["unknown-book", "Not A Slug!"])("returns 404 for %j", async (slug) => {
        const response = await get(slug);

        expect(response.status).toBe(404);
        expect((await response.json()).error.code).toBe("PRODUCT_NOT_FOUND");
    });

    it("returns 404 for an inactive product", async () => {
        const book = await createProduct({ isActive: false });

        expect((await get(book.slug)).status).toBe(404);
    });
});
