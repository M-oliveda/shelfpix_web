"use client";

import { useMutation } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import { FormAlert } from "@/components/auth/form-alert";
import { CartSkeleton } from "@/components/cart/cart-skeleton";
import { EmptyCart } from "@/components/cart/empty-cart";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link, useRouter } from "@/i18n/navigation";
import { useApiErrorMessage } from "@/i18n/use-error-messages";
import { ApiError, apiFetch } from "@/lib/api-client";
import { buttonVariants } from "@/lib/button-variants";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";
import { formatPrice } from "@/lib/format";
import type { OrderResponse } from "@/schemas/order";
import { CHECKOUT_SIGN_IN_HREF } from "./sign-in-href";
import {
    type CartItem,
    selectSubtotalCents,
    useCartHydrated,
    useCartStore,
} from "@/stores/cart-store";

/** Error codes the API returns for problems the customer can fix from here. */
const SESSION_ENDED = "UNAUTHENTICATED";
const PRODUCT_UNAVAILABLE = "PRODUCT_UNAVAILABLE";

/** Only ids and quantities leave the browser: the server prices the order (MASTERPLAN §10). */
function placeOrder(items: readonly CartItem[]): Promise<OrderResponse> {
    return apiFetch<OrderResponse>("/api/v1/orders", {
        method: "POST",
        body: { items: items.map(({ productId, quantity }) => ({ productId, quantity })) },
    });
}

/** Product ids a `PRODUCT_UNAVAILABLE` error names, if any. */
function unavailableIds(error: unknown): string[] {
    if (!(error instanceof ApiError) || error.code !== PRODUCT_UNAVAILABLE) return [];
    const ids = error.details?.productIds;
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
}

/**
 * Order review and creation (MASTERPLAN §6.5): places the order, empties the cart and opens the
 * new order, where payment happens. Fixable API errors offer their fix next to the message.
 */
export function CheckoutView(): ReactNode {
    const t = useTranslations("checkout");
    const cart = useTranslations("cart");
    const common = useTranslations("common");
    const locale = useLocale();
    const router = useRouter();
    const apiErrorMessage = useApiErrorMessage();
    const isHydrated = useCartHydrated();
    const items = useCartStore((state) => state.items);
    const subtotalCents = useCartStore(selectSubtotalCents);
    const clear = useCartStore((state) => state.clear);
    const removeItems = useCartStore((state) => state.removeItems);
    const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);

    const mutation = useMutation({
        mutationFn: placeOrder,
        onSuccess: ({ order }) => {
            setPlacedOrderId(order.id);
            clear();
            router.push(`/orders/${order.id}`);
        },
    });

    if (placedOrderId) {
        return (
            <p role="status" className="py-8 text-center text-muted-foreground">
                {t("placed")}
            </p>
        );
    }
    if (!isHydrated) return <CartSkeleton label={common("loading")} />;
    if (items.length === 0) {
        return (
            <EmptyCart
                title={t("emptyTitle")}
                description={t("emptyDescription")}
                action={cart("browse")}
            />
        );
    }

    const error = mutation.error;
    const code = error instanceof ApiError ? error.code : "UNEXPECTED";
    const unavailable = unavailableIds(error);
    const isPending = mutation.isPending;

    return (
        <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
            <ul
                aria-label={t("itemsLabel")}
                className="divide-y divide-border rounded-xl border border-border bg-card"
            >
                {items.map((item) => (
                    <li
                        key={item.productId}
                        className="flex items-baseline justify-between gap-4 p-4"
                    >
                        <div className="min-w-0">
                            <p className="font-medium">{item.title}</p>
                            <p className="text-sm text-muted-foreground">
                                {t("lineQuantity", {
                                    count: item.quantity,
                                    price: formatPrice(item.priceCents, locale),
                                })}
                            </p>
                        </div>
                        <span className="font-semibold tabular-nums">
                            {formatPrice(item.priceCents * item.quantity, locale)}
                        </span>
                    </li>
                ))}
            </ul>
            <Card className="h-fit">
                <CardContent className="flex flex-col gap-4">
                    <p className="flex items-baseline justify-between gap-4">
                        <span>{t("total")}</span>
                        <span className="text-xl font-semibold tabular-nums">
                            {formatPrice(subtotalCents, locale)}
                        </span>
                    </p>
                    <p className="text-sm text-muted-foreground">{cart("priceNote")}</p>
                    {error && (
                        <div className="flex flex-col gap-2">
                            <FormAlert
                                message={apiErrorMessage(code)}
                                correlationId={
                                    error instanceof ApiError ? error.correlationId : undefined
                                }
                            />
                            {unavailable.length > 0 && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        removeItems(unavailable);
                                        mutation.reset();
                                    }}
                                    className={TOUCH_TARGET_FOCUS}
                                >
                                    {t("removeUnavailable")}
                                </Button>
                            )}
                            {code === SESSION_ENDED && (
                                <Link
                                    href={CHECKOUT_SIGN_IN_HREF}
                                    className={cn(
                                        buttonVariants({ variant: "outline" }),
                                        TOUCH_TARGET_FOCUS,
                                    )}
                                >
                                    {t("signInAgain")}
                                </Link>
                            )}
                        </div>
                    )}
                    <Button
                        type="button"
                        size="lg"
                        disabled={isPending}
                        onClick={() => mutation.mutate(items)}
                        className={cn(TOUCH_TARGET_FOCUS, "w-full")}
                    >
                        {isPending ? t("placing") : t("placeOrder")}
                    </Button>
                    <Link
                        href="/cart"
                        className={cn(
                            buttonVariants({ variant: "ghost" }),
                            TOUCH_TARGET_FOCUS,
                            "w-full",
                        )}
                    >
                        {t("editCart")}
                    </Link>
                </CardContent>
            </Card>
        </div>
    );
}
