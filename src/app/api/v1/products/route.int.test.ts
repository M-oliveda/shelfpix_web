import { createProduct } from "@/test/factories";
import { apiRequest } from "@/test/http";

import { GET } from "./route";

const list = (search = ""): Promise<Response> =>
    GET(apiRequest(`/api/v1/products${search}`), undefined);

describe("GET /api/v1/products", () => {
    it("lists active products with page info and no internal fields", async () => {
        const book = await createProduct({ title: "Alpha", priceCents: 4990 });
        await createProduct({ title: "Inactive", isActive: false });

        const response = await list();

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({
            items: [
                {
                    id: book.id,
                    slug: book.slug,
                    title: "Alpha",
                    author: book.author,
                    description: book.description,
                    priceCents: 4990,
                    coverUrl: book.coverUrl,
                    pages: book.pages,
                },
            ],
            pageInfo: { page: 1, pageSize: 12, total: 1, totalPages: 1 },
        });
    });

    it("filters by search and paginates", async () => {
        await createProduct({ title: "Refactoring" });
        await createProduct({ title: "Refactoring Databases" });
        await createProduct({ title: "Something else" });

        const body = await (await list("?q=refactor&pageSize=1&page=2")).json();

        expect(body.items).toHaveLength(1);
        expect(body.items[0].title).toBe("Refactoring Databases");
        expect(body.pageInfo).toEqual({ page: 2, pageSize: 1, total: 2, totalPages: 2 });
    });

    it("returns 400 with field errors for an invalid query", async () => {
        const response = await list("?page=0&pageSize=500");

        expect(response.status).toBe(400);
        const { error } = await response.json();
        expect(error.code).toBe("VALIDATION_FAILED");
        expect(Object.keys(error.details.fieldErrors).sort()).toEqual(["page", "pageSize"]);
    });
});
