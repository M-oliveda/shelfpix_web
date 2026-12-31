import "server-only";

import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from "@/components/ui/empty";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/lib/button-variants";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";
import {
    CATALOG_PAGE_SIZE,
    type ProductListQuery,
    productListQuerySchema,
} from "@/schemas/catalog";
import { listProducts } from "@/server/services/catalog.service";

import { BookGrid } from "./book-grid";
import { CatalogPagination } from "./catalog-pagination";
import { CatalogSearch } from "./catalog-search";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined): string | undefined =>
    Array.isArray(value) ? value[0] : value;

/**
 * The catalog query from the URL. Hand-edited, invalid values fall back to the first page of
 * the full catalog instead of an error page; the page size is fixed for the UI.
 */
export async function readCatalogQuery(searchParams: SearchParams): Promise<ProductListQuery> {
    const params = await searchParams;
    const parsed = productListQuerySchema.safeParse({
        q: first(params.q),
        page: first(params.page),
    });
    const query = parsed.success ? parsed.data : { page: 1 };
    return { ...query, pageSize: CATALOG_PAGE_SIZE };
}

/**
 * Search form, result count, book grid and pagination. Reads the URL and the database, so the
 * page renders it behind a Suspense boundary; a database failure reaches the error boundary.
 */
export async function CatalogResults({
    searchParams,
}: {
    searchParams: SearchParams;
}): Promise<ReactNode> {
    const query = await readCatalogQuery(searchParams);
    const [{ items, pageInfo }, t] = await Promise.all([
        listProducts(query),
        getTranslations("catalog"),
    ]);
    const emptyLinkClass = cn(buttonVariants({ variant: "outline" }), TOUCH_TARGET_FOCUS);

    return (
        <>
            <CatalogSearch query={query.q} />
            <p className="mt-6 text-sm text-muted-foreground">
                {query.q
                    ? t("resultCountFor", { count: pageInfo.total, query: query.q })
                    : t("resultCount", { count: pageInfo.total })}
                {query.q && (
                    <>
                        {" · "}
                        <Link
                            href="/"
                            className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
                        >
                            {t("clearSearch")}
                        </Link>
                    </>
                )}
            </p>
            {items.length > 0 ? (
                <div className="mt-4">
                    <BookGrid books={items} />
                    <CatalogPagination
                        page={pageInfo.page}
                        totalPages={pageInfo.totalPages}
                        query={query.q}
                    />
                </div>
            ) : (
                <Empty className="mt-6 border">
                    <EmptyHeader>
                        <EmptyTitle className="text-lg">
                            {pageInfo.total > 0 ? t("emptyPageTitle") : t("emptyTitle")}
                        </EmptyTitle>
                        <EmptyDescription>
                            {pageInfo.total > 0 ? t("emptyPageDescription") : t("emptyDescription")}
                        </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                        <Link
                            href={
                                pageInfo.total > 0
                                    ? { pathname: "/", query: query.q ? { q: query.q } : {} }
                                    : "/"
                            }
                            className={emptyLinkClass}
                        >
                            {pageInfo.total > 0 ? t("firstPage") : t("clearSearch")}
                        </Link>
                    </EmptyContent>
                </Empty>
            )}
        </>
    );
}
