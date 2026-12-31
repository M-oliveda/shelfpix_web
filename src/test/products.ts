import type { ProductView } from "@/server/repositories/product.repository";

/** A catalog product as the repository returns it, for Server Component tests. */
export function productView(overrides: Partial<ProductView> = {}): ProductView {
    return {
        id: "6f1c2b8e-1d2c-4a8b-9c3d-2e4f5a6b7c8d",
        slug: "pix-in-practice",
        title: "Pix in Practice",
        author: "Ana Souza",
        description: "Everything about Pix.",
        priceCents: 4990,
        coverUrl: "/covers/pix-in-practice.svg",
        pages: 180,
        ...overrides,
    };
}
