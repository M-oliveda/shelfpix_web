"use client";

import { ShoppingCartIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";
import { ORDER_ITEM_MAX_QUANTITY } from "@/schemas/order";
import {
    type AddToCartResult,
    type CartProduct,
    useCartHydrated,
    useCartStore,
} from "@/stores/cart-store";

export type AddToCartButtonProps = { product: CartProduct };

/**
 * Adds one copy to the cart and confirms it in a live region. Disabled until the saved cart has
 * loaded, so an early click cannot be overwritten by hydration.
 */
export function AddToCartButton({ product }: AddToCartButtonProps): ReactNode {
    const t = useTranslations("book");
    const isHydrated = useCartHydrated();
    const addItem = useCartStore((state) => state.addItem);
    const [result, setResult] = useState<AddToCartResult | null>(null);

    return (
        <div className="flex flex-col gap-3">
            <Button
                type="button"
                size="lg"
                disabled={!isHydrated}
                onClick={() => setResult(addItem(product))}
                className={cn(TOUCH_TARGET_FOCUS, "w-full sm:w-auto")}
            >
                <ShoppingCartIcon aria-hidden="true" />
                {t("addToCart")}
            </Button>
            <p role="status" className="min-h-11 text-sm">
                {result === "added" && (
                    <>
                        {t("added")}{" "}
                        <Link
                            href="/cart"
                            className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
                        >
                            {t("viewCart")}
                        </Link>
                    </>
                )}
                {result === "limit" && t("limitReached", { max: ORDER_ITEM_MAX_QUANTITY })}
            </p>
        </div>
    );
}
