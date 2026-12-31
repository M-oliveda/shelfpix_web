import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { ListPagination } from "@/components/layout/list-pagination";

export type CatalogPaginationProps = {
    page: number;
    totalPages: number;
    /** Kept in every page link so paging stays inside the search. */
    query?: string;
};

/** Catalog href for `page`, keeping the search. Page 1 has no `page` parameter. */
export function catalogHref(
    page: number,
    query?: string,
): { pathname: "/"; query: Record<string, string> } {
    return {
        pathname: "/",
        query: { ...(query && { q: query }), ...(page > 1 && { page: String(page) }) },
    };
}

/** Catalog pages, keeping the search. Hidden when everything fits on one page. */
export function CatalogPagination({ page, totalPages, query }: CatalogPaginationProps): ReactNode {
    const t = useTranslations("catalog");
    return (
        <ListPagination
            page={page}
            totalPages={totalPages}
            label={t("pagination")}
            hrefFor={(target) => catalogHref(target, query)}
        />
    );
}
