import "server-only";

import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { ListPagination } from "@/components/layout/list-pagination";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from "@/components/ui/empty";
import { Link, redirect } from "@/i18n/navigation";
import { buttonVariants } from "@/lib/button-variants";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";
import type { RawSearchParams } from "@/lib/search-params";
import { getCurrentUser } from "@/server/auth/guards";
import { toOrderSummaryDto } from "@/server/http/order-dto";
import { listMyOrders } from "@/server/services/order.service";

import { OrderFilters } from "./order-filters";
import { hasOrderFilters, orderHistoryHref, readOrderHistoryQuery } from "./order-history-query";
import { OrderList } from "./order-list";

/**
 * "My orders": filters, result count, the list and pagination. Visitors without a session go to
 * sign-in and come back here. Reads the session cookie, the URL and the database, so the page
 * renders it behind Suspense; a database failure reaches the error boundary.
 */
export async function OrderHistory({
    searchParams,
}: {
    searchParams: Promise<RawSearchParams>;
}): Promise<ReactNode> {
    const [params, locale, user] = await Promise.all([searchParams, getLocale(), getCurrentUser()]);
    if (!user) {
        return redirect({ href: { pathname: "/sign-in", query: { next: "/orders" } }, locale });
    }

    const { query, values, error } = readOrderHistoryQuery(params);
    const [{ items, pageInfo }, t] = await Promise.all([
        listMyOrders(user.id, query),
        getTranslations("orderHistory"),
    ]);
    const isFiltered = error === null && hasOrderFilters(values);
    const emptyLinkClass = cn(buttonVariants({ variant: "outline" }), TOUCH_TARGET_FOCUS);

    return (
        <>
            {/* Remount on navigation so "Clear filters" and the back button reset the fields. */}
            <OrderFilters key={JSON.stringify(values)} values={values} error={error} />
            {error !== null && (
                <Alert className="mt-4">
                    <AlertDescription>{t("filtersIgnored")}</AlertDescription>
                </Alert>
            )}
            <p className="mt-6 text-sm text-muted-foreground">
                {t("resultCount", { count: pageInfo.total })}
            </p>
            {items.length > 0 ? (
                <div className="mt-4">
                    <OrderList orders={items.map(toOrderSummaryDto)} locale={locale} />
                    <ListPagination
                        page={pageInfo.page}
                        totalPages={pageInfo.totalPages}
                        label={t("pagination")}
                        hrefFor={(page) => orderHistoryHref(page, values)}
                    />
                </div>
            ) : (
                <Empty className="mt-4 border">
                    <EmptyHeader>
                        <EmptyTitle className="text-lg">
                            {pageInfo.total > 0
                                ? t("emptyPageTitle")
                                : isFiltered
                                  ? t("noMatchesTitle")
                                  : t("emptyTitle")}
                        </EmptyTitle>
                        <EmptyDescription>
                            {pageInfo.total > 0
                                ? t("emptyPageDescription")
                                : isFiltered
                                  ? t("noMatchesDescription")
                                  : t("emptyDescription")}
                        </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                        {pageInfo.total > 0 ? (
                            <Link href={orderHistoryHref(1, values)} className={emptyLinkClass}>
                                {t("firstPage")}
                            </Link>
                        ) : isFiltered ? (
                            <Link href="/orders" className={emptyLinkClass}>
                                {t("clear")}
                            </Link>
                        ) : (
                            <Link href="/" className={emptyLinkClass}>
                                {t("browse")}
                            </Link>
                        )}
                    </EmptyContent>
                </Empty>
            )}
        </>
    );
}
