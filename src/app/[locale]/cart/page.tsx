import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { CartView } from "@/components/cart/cart-view";
import { Container } from "@/components/layout/container";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("cart");
    return { title: t("metaTitle") };
}

/** `/[locale]/cart`: the browser-persisted cart (MASTERPLAN §2.1). */
export default function CartPage(): ReactNode {
    const t = useTranslations("cart");
    return (
        // tabIndex lets the skip link move focus here in every browser; no ring on the whole page.
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
            <Container className="py-10 sm:py-14">
                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("title")}</h1>
                <div className="mt-8">
                    <CartView />
                </div>
            </Container>
        </main>
    );
}
