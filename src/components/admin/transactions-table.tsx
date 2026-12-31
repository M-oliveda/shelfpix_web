"use client";

import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useMemo } from "react";

import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { PaymentStatusBadge } from "@/components/payments/payment-status-badge";
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { formatDateTime, formatOrderReference, formatPrice } from "@/lib/format";
import type { TransactionDto } from "@/schemas/admin";

import { RefundAction } from "./refund-action";

/** Rows come from the server already filtered and paginated: only the core features are needed. */
const features = tableFeatures({});
const helper = createColumnHelper<typeof features, TransactionDto>();

/** Right-aligned numbers; everything else reads left to right. */
const CELL_CLASS: Partial<Record<string, string>> = { amount: "text-right tabular-nums" };

/**
 * Below 1024 px (where all six columns no longer fit) each row becomes a card: cells stack as "label: value" lines, the label coming from
 * `data-label` (the column header), and the header row stays only for screen readers. One DOM
 * serves both layouts, so the page never scrolls sideways at 320 px.
 */
const STACKED_CELL =
    "max-lg:flex max-lg:items-start max-lg:justify-between max-lg:gap-4 max-lg:py-1.5 max-lg:text-right max-lg:whitespace-normal max-lg:before:shrink-0 max-lg:before:text-left max-lg:before:text-xs max-lg:before:font-semibold max-lg:before:uppercase max-lg:before:text-muted-foreground max-lg:before:content-[attr(data-label)]";

export type TransactionsTableProps = {
    transactions: TransactionDto[];
    onRefunded: (transaction: TransactionDto) => void;
    onStale: () => void;
};

/**
 * Admin transactions as a data table (TanStack Table): date, customer, order, amount, payment
 * status, and a refund action on approved payments. Scrolls sideways on narrow screens.
 */
export function TransactionsTable({
    transactions,
    onRefunded,
    onStale,
}: TransactionsTableProps): ReactNode {
    const t = useTranslations("admin.transactions");
    const locale = useLocale();
    const labels: Record<string, string> = {
        createdAt: t("columns.date"),
        customer: t("columns.customer"),
        order: t("columns.order"),
        amount: t("columns.amount"),
        status: t("columns.status"),
        actions: t("columns.actions"),
    };

    const columns = useMemo(
        () =>
            helper.columns([
                helper.accessor("createdAt", {
                    header: () => t("columns.date"),
                    cell: (info) => formatDateTime(info.getValue(), locale),
                }),
                helper.accessor("customer", {
                    header: () => t("columns.customer"),
                    cell: (info) => (
                        <div className="flex flex-col">
                            <span className="font-medium">{info.getValue().name}</span>
                            <span className="text-muted-foreground">{info.getValue().email}</span>
                        </div>
                    ),
                }),
                helper.accessor("order", {
                    header: () => t("columns.order"),
                    cell: (info) => (
                        <div className="flex flex-col items-start gap-1">
                            <Link
                                href={`/orders/${info.getValue().id}`}
                                className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
                            >
                                {t("orderReference", {
                                    id: formatOrderReference(info.getValue().id),
                                })}
                            </Link>
                            <OrderStatusBadge status={info.getValue().status} />
                        </div>
                    ),
                }),
                helper.accessor("amountCents", {
                    id: "amount",
                    header: () => t("columns.amount"),
                    cell: (info) => formatPrice(info.getValue(), locale),
                }),
                helper.accessor("status", {
                    header: () => t("columns.status"),
                    cell: (info) => <PaymentStatusBadge status={info.getValue()} />,
                }),
                helper.display({
                    id: "actions",
                    header: () => t("columns.actions"),
                    cell: ({ row }) =>
                        row.original.status === "APPROVED" ? (
                            <RefundAction
                                transaction={row.original}
                                amount={formatPrice(row.original.amountCents, locale)}
                                orderReference={formatOrderReference(row.original.order.id)}
                                onRefunded={onRefunded}
                                onStale={onStale}
                            />
                        ) : (
                            <span className="text-muted-foreground">
                                <span aria-hidden="true">—</span>
                                <span className="sr-only">{t("noActions")}</span>
                            </span>
                        ),
                }),
            ]),
        [t, locale, onRefunded, onStale],
    );

    const table = useTable({
        features,
        columns,
        data: transactions,
        getRowId: (row) => row.id,
    });

    return (
        <Table className="max-lg:block lg:min-w-[56rem]">
            <TableCaption className="sr-only">{t("caption")}</TableCaption>
            <TableHeader className="max-lg:sr-only">
                {table.getHeaderGroups().map((group) => (
                    <TableRow key={group.id}>
                        {group.headers.map((header) => (
                            <TableHead
                                key={header.id}
                                scope="col"
                                className={CELL_CLASS[header.column.id] ?? ""}
                            >
                                {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                            </TableHead>
                        ))}
                    </TableRow>
                ))}
            </TableHeader>
            <TableBody className="max-lg:block">
                {table.getRowModel().rows.map((row) => (
                    <TableRow key={row.id} className="max-lg:block max-lg:py-2">
                        {row.getAllCells().map((cell) => (
                            <TableCell
                                key={cell.id}
                                data-label={labels[cell.column.id] ?? ""}
                                className={cn(CELL_CLASS[cell.column.id], STACKED_CELL)}
                            >
                                <table.FlexRender cell={cell} />
                            </TableCell>
                        ))}
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}
