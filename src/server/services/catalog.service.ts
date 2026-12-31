import "server-only";

import { NotFoundError } from "@/lib/errors";
import type { ProductListQuery } from "@/schemas/catalog";
import { type PageInfo, toPageInfo } from "@/schemas/pagination";
import { type Db, getDb } from "@/server/db";
import {
    findActiveProductBySlug,
    listActiveProducts,
    type ProductView,
} from "@/server/repositories/product.repository";

/** One page of the catalog. */
export type ProductPage = { items: ProductView[]; pageInfo: PageInfo };

/** Active products matching the search, one page at a time (MASTERPLAN §7 `GET /products`). */
export async function listProducts(
    query: ProductListQuery,
    db: Db = getDb(),
): Promise<ProductPage> {
    const { items, total } = await listActiveProducts(db, query);
    return { items, pageInfo: toPageInfo(query.page, query.pageSize, total) };
}

/**
 * An active product by slug.
 *
 * @throws {NotFoundError} `PRODUCT_NOT_FOUND` when the slug is unknown or the product inactive.
 */
export async function getProductBySlug(slug: string, db: Db = getDb()): Promise<ProductView> {
    const product = await findActiveProductBySlug(db, slug);
    if (!product) throw productNotFound();
    return product;
}

/** The error for a missing product, shared with slug validation in the route. */
export function productNotFound(): NotFoundError {
    return new NotFoundError("PRODUCT_NOT_FOUND", "Product not found.");
}
