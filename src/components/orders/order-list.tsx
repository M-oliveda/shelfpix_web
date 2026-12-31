import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import { formatDateTime, formatOrderReference, formatPrice } from "@/lib/format";
import type { OrderStatusValue } from "@/schemas/order";

import { OrderStatusBadge } from "./order-status-badge";

/** The order fields one row shows. */
export type OrderListItem = {
    id: string;
    status: OrderStatusValue;
    totalCents: number;
    itemCount: number;
    createdAt: Date | string;
};

export type OrderListProps = { orders: readonly OrderListItem[]; locale: string };

/** The customer's orders as a list: reference (linking to the order), date, items, total, status. */
export function OrderList({ orders, locale }: OrderListProps): ReactNode {
    const t = useTranslations("orderHistory");
    return (
        <ul
            aria-label={t("listLabel")}
            className="divide-y divide-border rounded-xl border border-border bg-card"
        >
            {orders.map((order) => (
                <li
                    key={order.id}
                    className="grid gap-x-4 gap-y-1 p-4 sm:grid-cols-[1fr_auto_auto] sm:items-center"
                >
                    <div className="min-w-0">
                        <Link
                            href={`/orders/${order.id}`}
                            className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
                        >
                            {t("reference", { id: formatOrderReference(order.id) })}
                        </Link>
                        <p className="text-sm text-muted-foreground">
                            {t("placedOn", { date: formatDateTime(order.createdAt, locale) })}
                            {" · "}
                            {t("itemCount", { count: order.itemCount })}
                        </p>
                    </div>
                    <p className="font-semibold tabular-nums sm:text-right">
                        <span className="sr-only">{t("total")}: </span>
                        {formatPrice(order.totalCents, locale)}
                    </p>
                    <div>
                        <OrderStatusBadge status={order.status} />
                    </div>
                </li>
            ))}
        </ul>
    );
}
