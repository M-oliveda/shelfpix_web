import "server-only";

import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { BookCover } from "@/components/catalog/book-cover";
import { OrderPayment } from "@/components/payments/order-payment";
import { Card, CardContent } from "@/components/ui/card";
import { Link, redirect } from "@/i18n/navigation";
import { getEnv } from "@/lib/env";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import { formatDateTime, formatOrderReference, formatPrice } from "@/lib/format";
import { orderIdSchema } from "@/schemas/order";
import { getCurrentUser } from "@/server/auth/guards";
import { toOrderDto } from "@/server/http/order-dto";
import type { OrderDetail as OrderDetailView } from "@/server/repositories/order.repository";
import { getOrderForUser } from "@/server/services/order.service";

import { OrderStatusBadge } from "./order-status-badge";

const BACK_LINK_CLASS =
    "inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid";

/**
 * The order behind a URL id for `user`, or null when it is malformed, missing or someone else's:
 * the page never confirms that another customer's order exists.
 */
async function findVisibleOrder(
    id: string,
    user: { id: string; role: "CUSTOMER" | "ADMIN" },
): Promise<OrderDetailView | null> {
    if (!orderIdSchema.safeParse(id).success) return null;
    try {
        return await getOrderForUser(id, user);
    } catch (error) {
        if (error instanceof NotFoundError || error instanceof ForbiddenError) return null;
        throw error;
    }
}

/**
 * The order page body: Pix payment, items, status and total. Visitors without a session go to sign-in and
 * come back here. Reads the session cookie and the database, so it renders behind Suspense.
 */
export async function OrderDetail({
    params,
}: {
    params: Promise<{ id: string }>;
}): Promise<ReactNode> {
    const [{ id }, locale] = await Promise.all([params, getLocale()]);
    const user = await getCurrentUser();
    if (!user) {
        return redirect({
            href: { pathname: "/sign-in", query: { next: `/orders/${id}` } },
            locale,
        });
    }

    const [order, t] = await Promise.all([findVisibleOrder(id, user), getTranslations("orders")]);
    if (!order) notFound();
    const isOwner = order.userId === user.id;

    return (
        <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
            <div className="flex min-w-0 flex-col gap-8">
                <OrderPayment
                    initialOrder={toOrderDto(order)}
                    isOwner={isOwner}
                    isSimulationEnabled={getEnv().PAYMENTS_SIMULATION_ENABLED}
                />
                <section aria-labelledby="order-items">
                    <h2 id="order-items" className="text-lg font-semibold">
                        {t("itemsLabel")}
                    </h2>
                    <ul className="mt-4 divide-y divide-border rounded-xl border border-border bg-card">
                        {order.items.map((item) => (
                            <li key={item.id} className="flex items-center gap-4 p-4">
                                <BookCover src={item.product.coverUrl} className="w-12 shrink-0" />
                                <div className="min-w-0 flex-1">
                                    <p className="font-medium">{item.product.title}</p>
                                    <p className="text-sm text-muted-foreground">
                                        {t("lineQuantity", {
                                            count: item.quantity,
                                            price: formatPrice(item.unitPriceCents, locale),
                                        })}
                                    </p>
                                </div>
                                <span className="font-semibold tabular-nums">
                                    {formatPrice(item.unitPriceCents * item.quantity, locale)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </section>
            </div>
            <Card className="h-fit">
                <CardContent className="flex flex-col gap-4">
                    <p className="text-sm text-muted-foreground">
                        {t("reference", { id: formatOrderReference(order.id) })}
                    </p>
                    <p className="text-sm text-muted-foreground">
                        {t("placedOn", { date: formatDateTime(order.createdAt, locale) })}
                    </p>
                    <div className="flex items-center justify-between gap-4">
                        <span>{t("statusLabel")}</span>
                        <OrderStatusBadge status={order.status} />
                    </div>
                    <p className="flex items-baseline justify-between gap-4 border-t border-border pt-4">
                        <span>{t("total")}</span>
                        <span className="text-xl font-semibold tabular-nums">
                            {formatPrice(order.totalCents, locale)}
                        </span>
                    </p>
                    {isOwner ? (
                        <Link href="/orders" className={BACK_LINK_CLASS}>
                            {t("backToOrders")}
                        </Link>
                    ) : (
                        <Link href="/admin/transactions" className={BACK_LINK_CLASS}>
                            {t("backToTransactions")}
                        </Link>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
