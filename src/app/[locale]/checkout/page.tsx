import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { type ReactNode, Suspense } from "react";

import { CartSkeleton } from "@/components/cart/cart-skeleton";
import { CheckoutGate } from "@/components/checkout/checkout-gate";
import { Container } from "@/components/layout/container";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("checkout");
    return { title: t("metaTitle") };
}

/** `/[locale]/checkout`: order review for signed-in customers; others go to sign-in first. */
export default function CheckoutPage(): ReactNode {
    const t = useTranslations("checkout");
    const common = useTranslations("common");
    return (
        // tabIndex lets the skip link move focus here in every browser; no ring on the whole page.
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
            <Container className="py-10 sm:py-14">
                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("title")}</h1>
                <p className="mt-3 text-muted-foreground">{t("description")}</p>
                <div className="mt-8">
                    <Suspense fallback={<CartSkeleton label={common("loading")} />}>
                        <CheckoutGate />
                    </Suspense>
                </div>
            </Container>
        </main>
    );
}
