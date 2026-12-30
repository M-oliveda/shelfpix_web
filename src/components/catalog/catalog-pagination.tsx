import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/lib/button-variants";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";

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

/** Previous / "page X of Y" / next. Hidden when everything fits on one page. */
export function CatalogPagination({ page, totalPages, query }: CatalogPaginationProps): ReactNode {
    const t = useTranslations("catalog");
    if (totalPages <= 1) return null;

    const linkClass = cn(buttonVariants({ variant: "outline" }), TOUCH_TARGET_FOCUS, "px-3");
    return (
        <Pagination aria-label={t("pagination")} className="mt-8">
            <PaginationContent className="gap-3">
                {page > 1 && (
                    <PaginationItem>
                        <Link
                            href={catalogHref(page - 1, query)}
                            aria-label={t("previousLabel")}
                            rel="prev"
                            className={linkClass}
                        >
                            <ChevronLeftIcon aria-hidden="true" />
                            <span className="hidden sm:inline">{t("previous")}</span>
                        </Link>
                    </PaginationItem>
                )}
                <PaginationItem className="text-sm text-muted-foreground">
                    {t("pageOf", { page, totalPages })}
                </PaginationItem>
                {page < totalPages && (
                    <PaginationItem>
                        <Link
                            href={catalogHref(page + 1, query)}
                            aria-label={t("nextLabel")}
                            rel="next"
                            className={linkClass}
                        >
                            <span className="hidden sm:inline">{t("next")}</span>
                            <ChevronRightIcon aria-hidden="true" />
                        </Link>
                    </PaginationItem>
                )}
            </PaginationContent>
        </Pagination>
    );
}
