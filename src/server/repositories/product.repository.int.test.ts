import { getDb } from "@/server/db";
import { createProduct } from "@/test/factories";

import {
    findActiveProductBySlug,
    findProductsForPricing,
    listActiveProducts,
    upsertProductBySlug,
} from "./product.repository";

const firstPage = { page: 1, pageSize: 10 };

describe("listActiveProducts", () => {
    it("lists only active products, ordered by title, without isActive", async () => {
        await createProduct({ title: "Zebra Patterns" });
        await createProduct({ title: "Algorithms" });
        await createProduct({ title: "Hidden", isActive: false });

        const { items, total } = await listActiveProducts(getDb(), firstPage);

        expect(total).toBe(2);
        expect(items.map((item) => item.title)).toEqual(["Algorithms", "Zebra Patterns"]);
        expect(items[0]).not.toHaveProperty("isActive");
    });

    it("matches q case-insensitively in title or author and ignores blank q", async () => {
        await createProduct({ title: "Clean TypeScript", author: "Grace" });
        await createProduct({ title: "Gardening", author: "Ann Typer" });
        await createProduct({ title: "Cooking", author: "Bob" });

        const matches = await listActiveProducts(getDb(), { ...firstPage, q: "  TYP " });
        const blank = await listActiveProducts(getDb(), { ...firstPage, q: "   " });

        expect(matches.items.map((item) => item.title).sort()).toEqual([
            "Clean TypeScript",
            "Gardening",
        ]);
        expect(blank.total).toBe(3);
    });

    it("paginates while reporting the full total", async () => {
        for (const title of ["A", "B", "C"]) await createProduct({ title });

        const page2 = await listActiveProducts(getDb(), { page: 2, pageSize: 2 });

        expect(page2).toMatchObject({ total: 3, items: [expect.objectContaining({ title: "C" })] });
    });
});

describe("findActiveProductBySlug", () => {
    it("returns active products and hides inactive or unknown ones", async () => {
        const active = await createProduct();
        const inactive = await createProduct({ isActive: false });

        await expect(findActiveProductBySlug(getDb(), active.slug)).resolves.toMatchObject({
            id: active.id,
        });
        await expect(findActiveProductBySlug(getDb(), inactive.slug)).resolves.toBeNull();
        await expect(findActiveProductBySlug(getDb(), "nope")).resolves.toBeNull();
    });
});

describe("findProductsForPricing", () => {
    it("returns price and active flag for known ids only", async () => {
        const a = await createProduct({ priceCents: 1500 });
        const b = await createProduct({ priceCents: 2500, isActive: false });

        const rows = await findProductsForPricing(getDb(), [
            a.id,
            b.id,
            "00000000-0000-7000-8000-000000000000",
        ]);

        expect(rows).toHaveLength(2);
        expect(rows).toEqual(
            expect.arrayContaining([
                { id: a.id, title: a.title, priceCents: 1500, isActive: true },
                { id: b.id, title: b.title, priceCents: 2500, isActive: false },
            ]),
        );
    });
});

describe("upsertProductBySlug", () => {
    const input = {
        slug: "the-book",
        title: "The Book",
        author: "Someone",
        description: "About things.",
        priceCents: 3990,
        coverUrl: "/covers/the-book.svg",
        pages: 200,
    };

    it("creates once and updates in place on repeat", async () => {
        const first = await upsertProductBySlug(getDb(), input);
        const second = await upsertProductBySlug(getDb(), { ...input, priceCents: 4990 });

        expect(second.id).toBe(first.id);
        expect(second.priceCents).toBe(4990);
        expect(await getDb().product.count()).toBe(1);
    });
});
