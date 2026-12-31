import { createProduct } from "@/test/factories";

import { getProductBySlug, listProducts } from "./catalog.service";

describe("listProducts", () => {
    it("returns one page of active products with page info", async () => {
        await createProduct({ title: "Alpha" });
        await createProduct({ title: "Beta" });
        await createProduct({ title: "Gamma" });
        await createProduct({ title: "Hidden", isActive: false });

        const page = await listProducts({ page: 2, pageSize: 2 });

        expect(page.items.map((product) => product.title)).toEqual(["Gamma"]);
        expect(page.pageInfo).toEqual({ page: 2, pageSize: 2, total: 3, totalPages: 2 });
    });

    it("searches by title or author", async () => {
        await createProduct({ title: "Domain Modeling" });
        await createProduct({ title: "Other", author: "Eric Domain" });
        await createProduct({ title: "Unrelated" });

        const page = await listProducts({ q: "domain", page: 1, pageSize: 12 });

        expect(page.items).toHaveLength(2);
    });
});

describe("getProductBySlug", () => {
    it("returns an active product", async () => {
        const product = await createProduct();

        await expect(getProductBySlug(product.slug)).resolves.toMatchObject({ id: product.id });
    });

    it("treats unknown and inactive products as not found", async () => {
        const inactive = await createProduct({ isActive: false });

        await expect(getProductBySlug("missing")).rejects.toMatchObject({
            code: "PRODUCT_NOT_FOUND",
        });
        await expect(getProductBySlug(inactive.slug)).rejects.toMatchObject({
            code: "PRODUCT_NOT_FOUND",
        });
    });
});
