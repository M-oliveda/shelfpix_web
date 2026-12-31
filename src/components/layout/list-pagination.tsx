import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ComponentProps, ReactNode } from "react";

import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/lib/button-variants";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";

export type ListHref = ComponentProps<typeof Link>["href"];

export type ListPaginationProps = {
    page: number;
    totalPages: number;
    /** Accessible name of the navigation landmark, e.g. "Catalog pages". */
    label: string;
    /** Link to `page`, keeping the list's filters. */
    hrefFor: (page: number) => ListHref;
    className?: string;
};

/**
 * Previous / "page X of Y" / next links for any paginated list. Hidden when everything fits on
 * one page. Links are real URLs, so paging works without client JavaScript.
 */
export function ListPagination({
    page,
    totalPages,
    label,
    hrefFor,
    className,
}: ListPaginationProps): ReactNode {
    const t = useTranslations("pagination");
    if (totalPages <= 1) return null;

    const linkClass = cn(buttonVariants({ variant: "outline" }), TOUCH_TARGET_FOCUS, "px-3");
    return (
        <Pagination aria-label={label} className={cn("mt-8", className)}>
            <PaginationContent className="gap-3">
                {page > 1 && (
                    <PaginationItem>
                        <Link
                            href={hrefFor(page - 1)}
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
                            href={hrefFor(page + 1)}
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
