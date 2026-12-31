import "server-only";

import type { ProductDto, ProductListResponse } from "@/schemas/catalog";
import type { ProductView } from "@/server/repositories/product.repository";
import type { ProductPage } from "@/server/services/catalog.service";

/** A product in the API's wire format (`productSchema`). */
export function toProductDto(product: ProductView): ProductDto {
    return {
        id: product.id,
        slug: product.slug,
        title: product.title,
        author: product.author,
        description: product.description,
        priceCents: product.priceCents,
        coverUrl: product.coverUrl,
        pages: product.pages,
    };
}

/** Body of `GET /api/v1/products`. */
export function toProductListResponse({ items, pageInfo }: ProductPage): ProductListResponse {
    return { items: items.map(toProductDto), pageInfo };
}
