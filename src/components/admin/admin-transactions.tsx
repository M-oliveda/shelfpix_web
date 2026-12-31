"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useCallback, useRef, useState } from "react";

import { FormAlert } from "@/components/auth/form-alert";
import { ListPagination } from "@/components/layout/list-pagination";
import { Button } from "@/components/ui/button";
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { useRouter } from "@/i18n/navigation";
import { useApiErrorMessage } from "@/i18n/use-error-messages";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatPrice } from "@/lib/format";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";
import type {
    TransactionDto,
    TransactionFilterValues,
    TransactionListResponse,
} from "@/schemas/admin";

import { TransactionFilters } from "./transaction-filters";
import {
    EMPTY_TRANSACTION_FILTERS,
    hasTransactionFilters,
    readTransactionFilters,
    TRANSACTIONS_PATH,
    transactionSearch,
    transactionsApiPath,
    transactionsQueryKey,
} from "./transaction-query";
import { TransactionsTable } from "./transactions-table";

function TableSkeleton(): ReactNode {
    return (
        <div className="flex flex-col gap-2" aria-hidden="true">
            {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} className="h-14 w-full" />
            ))}
        </div>
    );
}

/**
 * The admin transactions screen below its heading: filters and page held in the URL, the list
 * from `GET /api/v1/admin/transactions` (TanStack Query), and refunds. Loading, error, empty and
 * success states each have their own view; outcomes are announced through a live region.
 */
export function AdminTransactions(): ReactNode {
    const t = useTranslations("admin.transactions");
    const refundCopy = useTranslations("admin.transactions.refund");
    const apiErrorMessage = useApiErrorMessage();
    const locale = useLocale();
    const router = useRouter();
    const queryClient = useQueryClient();
    const searchParams = useSearchParams();
    const resultsRef = useRef<HTMLElement>(null);
    const [announcement, setAnnouncement] = useState("");

    const { values, page } = readTransactionFilters(searchParams);
    const search = transactionSearch(values, page);
    const query = useQuery({
        queryKey: transactionsQueryKey(search),
        queryFn: () => apiFetch<TransactionListResponse>(transactionsApiPath(search)),
        placeholderData: keepPreviousData,
    });

    function applyFilters(next: TransactionFilterValues): void {
        setAnnouncement("");
        router.replace({ pathname: TRANSACTIONS_PATH, query: transactionSearch(next, 1) });
    }

    const reload = useCallback(
        () => queryClient.invalidateQueries({ queryKey: transactionsQueryKey() }),
        [queryClient],
    );

    const handleRefunded = useCallback(
        (transaction: TransactionDto) => {
            setAnnouncement(
                refundCopy("done", {
                    amount: formatPrice(transaction.amountCents, locale),
                    name: transaction.customer.name,
                }),
            );
            // The refund button leaves the row: keep keyboard focus on the results instead.
            resultsRef.current?.focus();
            void reload();
        },
        [locale, refundCopy, reload],
    );

    const data = query.data;
    const isFiltered = hasTransactionFilters(values);
    const error = query.error;

    return (
        <div className="flex flex-col gap-6">
            <TransactionFilters
                key={JSON.stringify(values)}
                values={values}
                onApply={applyFilters}
            />
            <p role="status" className="sr-only">
                {query.isPending ? t("loading") : announcement}
            </p>
            <section
                ref={resultsRef}
                tabIndex={-1}
                aria-labelledby="transactions-results"
                aria-busy={query.isFetching}
                className="flex flex-col gap-4 outline-none"
            >
                <h2 id="transactions-results" className="text-sm text-muted-foreground">
                    {data ? t("resultCount", { count: data.pageInfo.total }) : t("loading")}
                </h2>
                {error && (
                    <div className="flex flex-col items-start gap-3">
                        <FormAlert
                            message={`${t("loadError")} ${apiErrorMessage(
                                error instanceof ApiError ? error.code : "UNEXPECTED",
                            )}`}
                            {...(error instanceof ApiError &&
                                error.correlationId && { correlationId: error.correlationId })}
                        />
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => void query.refetch()}
                            className={TOUCH_TARGET_FOCUS}
                        >
                            {t("retry")}
                        </Button>
                    </div>
                )}
                {!data && !error && <TableSkeleton />}
                {data && data.items.length > 0 && (
                    <>
                        <TransactionsTable
                            transactions={data.items}
                            onRefunded={handleRefunded}
                            onStale={reload}
                        />
                        <ListPagination
                            page={data.pageInfo.page}
                            totalPages={data.pageInfo.totalPages}
                            label={t("pagination")}
                            hrefFor={(target) => ({
                                pathname: TRANSACTIONS_PATH,
                                query: transactionSearch(values, target),
                            })}
                            className="mt-2"
                        />
                    </>
                )}
                {data && data.items.length === 0 && (
                    <Empty className="border">
                        <EmptyHeader>
                            <EmptyTitle className="text-lg">
                                {data.pageInfo.total > 0
                                    ? t("emptyPageTitle")
                                    : isFiltered
                                      ? t("noMatchesTitle")
                                      : t("emptyTitle")}
                            </EmptyTitle>
                            <EmptyDescription>
                                {data.pageInfo.total > 0
                                    ? t("emptyPageDescription")
                                    : isFiltered
                                      ? t("noMatchesDescription")
                                      : t("emptyDescription")}
                            </EmptyDescription>
                        </EmptyHeader>
                        {(data.pageInfo.total > 0 || isFiltered) && (
                            <EmptyContent>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className={TOUCH_TARGET_FOCUS}
                                    onClick={() =>
                                        data.pageInfo.total > 0
                                            ? router.replace({
                                                  pathname: TRANSACTIONS_PATH,
                                                  query: transactionSearch(values, 1),
                                              })
                                            : applyFilters(EMPTY_TRANSACTION_FILTERS)
                                    }
                                >
                                    {data.pageInfo.total > 0 ? t("firstPage") : t("clear")}
                                </Button>
                            </EmptyContent>
                        )}
                    </Empty>
                )}
            </section>
        </div>
    );
}
