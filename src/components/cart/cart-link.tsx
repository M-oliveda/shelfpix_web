"use client";

import { ShoppingCartIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { selectItemCount, useCartHydrated, useCartStore } from "@/stores/cart-store";

import { NAV_LINK_CLASS } from "../layout/nav-link-class";

/**
 * Header link to the cart with the number of copies in it. The count is unknown until the cart
 * is read from localStorage, so the badge keeps its space empty until then (no layout shift).
 */
export function CartLink(): ReactNode {
    const t = useTranslations("header");
    const isHydrated = useCartHydrated();
    const count = useCartStore(selectItemCount);

    // The accessible name is the visible "Cart" plus the count for screen readers ("Cart, 2
    // items"), so it always starts with what sighted users see (WCAG 2.5.3).
    return (
        <Link href="/cart" className={cn(NAV_LINK_CLASS, "gap-2")}>
            <ShoppingCartIcon className="size-5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">{t("cart")}</span>
            {isHydrated && <span className="sr-only">{t("cartItems", { count })}</span>}
            <span
                aria-hidden="true"
                className={cn(
                    "inline-flex min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold",
                    isHydrated && count > 0 && "bg-primary text-primary-foreground",
                )}
            >
                {isHydrated && count > 0 ? count : ""}
            </span>
        </Link>
    );
}
