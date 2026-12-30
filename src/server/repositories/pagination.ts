/** 1-based page request; route schemas bound `pageSize` before it reaches a repository. */
export type PageRequest = { page: number; pageSize: number };

/** One page of results plus the total across all pages. */
export type Page<T> = { items: T[]; total: number };

/** Converts a page request into Prisma's `skip`/`take`. */
export function toSkipTake({ page, pageSize }: PageRequest): { skip: number; take: number } {
    return { skip: (Math.max(page, 1) - 1) * pageSize, take: pageSize };
}

/** Inclusive `createdAt` range filter, or undefined when neither bound is set. */
export function createdAtRange(from?: Date, to?: Date): { gte?: Date; lte?: Date } | undefined {
    if (!from && !to) return undefined;
    return { ...(from && { gte: from }), ...(to && { lte: to }) };
}
