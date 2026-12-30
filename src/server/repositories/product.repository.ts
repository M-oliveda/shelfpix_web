import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { Db } from "@/server/db";

import { type Page, type PageRequest, toSkipTake } from "./pagination";

/** Public catalog fields. `isActive` is a filter, never shown to shoppers. */
export const PRODUCT_SELECT = {
    id: true,
    slug: true,
    title: true,
    author: true,
    description: true,
    priceCents: true,
    coverUrl: true,
    pages: true,
} satisfies Prisma.ProductSelect;

export type ProductView = Prisma.ProductGetPayload<{ select: typeof PRODUCT_SELECT }>;

/** What checkout needs to price an order and reject inactive items. */
export type ProductPricing = Pick<ProductView, "id" | "title" | "priceCents"> & {
    isActive: boolean;
};

export type ProductListQuery = PageRequest & { q?: string };

export type ProductInput = Omit<ProductView, "id"> & { isActive?: boolean };

function activeWhere(q?: string): Prisma.ProductWhereInput {
    const term = q?.trim();
    return {
        isActive: true,
        ...(term && {
            OR: [
                { title: { contains: term, mode: "insensitive" } },
                { author: { contains: term, mode: "insensitive" } },
            ],
        }),
    };
}

/** Active products ordered by title, optionally matching `q` in title or author (case-insensitive). */
export async function listActiveProducts(
    db: Db,
    { q, ...page }: ProductListQuery,
): Promise<Page<ProductView>> {
    const where = activeWhere(q);
    const [items, total] = await Promise.all([
        db.product.findMany({
            where,
            select: PRODUCT_SELECT,
            orderBy: [{ title: "asc" }, { id: "asc" }],
            ...toSkipTake(page),
        }),
        db.product.count({ where }),
    ]);
    return { items, total };
}

/** An active product by slug; inactive products are treated as missing. */
export function findActiveProductBySlug(db: Db, slug: string): Promise<ProductView | null> {
    return db.product.findFirst({ where: { slug, isActive: true }, select: PRODUCT_SELECT });
}

/** Products by id, active or not, so checkout can tell "inactive" from "unknown". */
export function findProductsForPricing(db: Db, ids: readonly string[]): Promise<ProductPricing[]> {
    return db.product.findMany({
        where: { id: { in: [...ids] } },
        select: { id: true, title: true, priceCents: true, isActive: true },
    });
}

/** Inserts or updates a product keyed by slug (idempotent seed). */
export function upsertProductBySlug(db: Db, data: ProductInput): Promise<ProductView> {
    return db.product.upsert({
        where: { slug: data.slug },
        create: data,
        update: data,
        select: PRODUCT_SELECT,
    });
}
