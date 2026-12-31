import { z } from "zod";

/** Highest page number accepted; deeper pages would only produce empty results. */
export const MAX_PAGE = 1000;

/**
 * `page` and `pageSize` query parameters: strings in the URL, coerced to bounded integers so a
 * repository never receives an unbounded `take`.
 */
export function pageQuerySchema(defaultPageSize: number, maxPageSize: number) {
    return z.object({
        page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
        pageSize: z.coerce.number().int().min(1).max(maxPageSize).default(defaultPageSize),
    });
}

/** Pagination block of every list response. */
export const pageInfoSchema = z.object({
    page: z.number().int(),
    pageSize: z.number().int(),
    total: z.number().int(),
    totalPages: z.number().int(),
});

export type PageInfo = z.infer<typeof pageInfoSchema>;

/** Page metadata for `total` results; at least one page, so an empty list still has page 1. */
export function toPageInfo(page: number, pageSize: number, total: number): PageInfo {
    return { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}
