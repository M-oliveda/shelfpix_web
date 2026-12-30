"use client";

import { Trash2Icon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { BookCover } from "@/components/catalog/book-cover";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/lib/button-variants";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";
import { formatPrice } from "@/lib/format";
import { selectSubtotalCents, useCartHydrated, useCartStore } from "@/stores/cart-store";

import { CartSkeleton } from "./cart-skeleton";
import { EmptyCart } from "./empty-cart";
import { QuantityStepper } from "./quantity-stepper";

/** The cart page body: lines with quantity and remove controls, and the estimated subtotal. */
export function CartView(): ReactNode {
    const t = useTranslations("cart");
    const common = useTranslations("common");
    const locale = useLocale();
    const isHydrated = useCartHydrated();
    const items = useCartStore((state) => state.items);
    const subtotalCents = useCartStore(selectSubtotalCents);
    const setQuantity = useCartStore((state) => state.setQuantity);
    const removeItems = useCartStore((state) => state.removeItems);

    if (!isHydrated) return <CartSkeleton label={common("loading")} />;
    if (items.length === 0) {
        return (
            <EmptyCart
                title={t("emptyTitle")}
                description={t("emptyDescription")}
                action={t("browse")}
            />
        );
    }

    return (
        <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
            <ul aria-label={t("itemsLabel")} className="flex flex-col gap-4">
                {items.map((item) => (
                    <li
                        key={item.productId}
                        className="flex gap-4 rounded-xl border border-border bg-card p-3 sm:p-4"
                    >
                        <BookCover src={item.coverUrl} className="w-16 shrink-0 sm:w-20" />
                        <div className="flex min-w-0 flex-1 flex-col gap-2">
                            <div>
                                <h2 className="font-semibold">
                                    <Link
                                        href={`/books/${item.slug}`}
                                        className="hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
                                    >
                                        {item.title}
                                    </Link>
                                </h2>
                                <p className="text-sm text-muted-foreground">{item.author}</p>
                                <p className="text-sm text-muted-foreground">
                                    {t("unitPrice", {
                                        price: formatPrice(item.priceCents, locale),
                                    })}
                                </p>
                            </div>
                            <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                                <QuantityStepper
                                    title={item.title}
                                    quantity={item.quantity}
                                    onChange={(quantity) => setQuantity(item.productId, quantity)}
                                />
                                <div className="flex items-center gap-2">
                                    <span className="font-semibold tabular-nums">
                                        {formatPrice(item.priceCents * item.quantity, locale)}
                                    </span>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        aria-label={t("remove", { title: item.title })}
                                        onClick={() => removeItems([item.productId])}
                                        className={cn(TOUCH_TARGET_FOCUS, "min-w-11")}
                                    >
                                        <Trash2Icon aria-hidden="true" />
                                        <span className="hidden sm:inline">{t("removeShort")}</span>
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </li>
                ))}
            </ul>
            <Card className="h-fit">
                <CardContent className="flex flex-col gap-4">
                    <h2 className="text-lg font-semibold">{t("summary")}</h2>
                    <p className="flex items-baseline justify-between gap-4">
                        <span>{t("subtotal")}</span>
                        <span className="text-xl font-semibold tabular-nums">
                            {formatPrice(subtotalCents, locale)}
                        </span>
                    </p>
                    <p className="text-sm text-muted-foreground">{t("priceNote")}</p>
                    <Link
                        href="/checkout"
                        className={cn(buttonVariants({ size: "lg" }), TOUCH_TARGET_FOCUS, "w-full")}
                    >
                        {t("checkout")}
                    </Link>
                    <Link
                        href="/"
                        className={cn(
                            buttonVariants({ variant: "ghost" }),
                            TOUCH_TARGET_FOCUS,
                            "w-full",
                        )}
                    >
                        {t("continueShopping")}
                    </Link>
                </CardContent>
            </Card>
        </div>
    );
}
