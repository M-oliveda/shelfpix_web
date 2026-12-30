import { z } from "zod";

import { pageInfoSchema, pageQuerySchema } from "./pagination";

/** Catalog cards per page in the UI and the API default. */
export const CATALOG_PAGE_SIZE = 12;
export const CATALOG_MAX_PAGE_SIZE = 48;
export const SEARCH_MAX_LENGTH = 100;
const SLUG_MAX_LENGTH = 120;

/**
 * Query of `GET /api/v1/products` and of the catalog page. A blank search is the same as none.
 */
export const productListQuerySchema = z
    .object({
        q: z
            .string()
            .trim()
            .max(SEARCH_MAX_LENGTH, "searchTooLong")
            .optional()
            .transform((value) => value || undefined),
    })
    .extend(pageQuerySchema(CATALOG_PAGE_SIZE, CATALOG_MAX_PAGE_SIZE).shape);

/** Parsed catalog query; `q` is absent when there is no search. */
export type ProductListQuery = { q?: string; page: number; pageSize: number };

/** A product slug: lowercase words joined by single hyphens, as the seed writes them. */
export const productSlugSchema = z
    .string()
    .max(SLUG_MAX_LENGTH)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u);

/** A product as the API returns it. Prices are integer cents (BRL). */
export const productSchema = z.object({
    id: z.uuid(),
    slug: z.string(),
    title: z.string(),
    author: z.string(),
    description: z.string(),
    priceCents: z.number().int().positive(),
    coverUrl: z.string(),
    pages: z.number().int().positive(),
});

export type ProductDto = z.infer<typeof productSchema>;

/** Response of `GET /api/v1/products`. */
export const productListResponseSchema = z.object({
    items: z.array(productSchema),
    pageInfo: pageInfoSchema,
});

export type ProductListResponse = z.infer<typeof productListResponseSchema>;

/** Response of `GET /api/v1/products/{slug}`. */
export const productResponseSchema = z.object({ product: productSchema });

export type ProductResponse = z.infer<typeof productResponseSchema>;
