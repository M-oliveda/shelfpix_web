import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { type ReactNode, Suspense } from "react";

import { CartSkeleton } from "@/components/cart/cart-skeleton";
import { Container } from "@/components/layout/container";
import { OrderHistory } from "@/components/orders/order-history";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("orderHistory");
    // Orders are private: keep them out of search indexes.
    return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

/** `/[locale]/orders`: the signed-in customer's orders, filtered by status and date range. */
export default function OrderHistoryPage({
    searchParams,
}: PageProps<"/[locale]/orders">): ReactNode {
    const t = useTranslations("orderHistory");
    const common = useTranslations("common");
    return (
        // tabIndex lets the skip link move focus here in every browser; no ring on the whole page.
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
            <Container className="py-10 sm:py-14">
                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("title")}</h1>
                <p className="mt-3 text-muted-foreground">{t("description")}</p>
                <div className="mt-8">
                    <Suspense fallback={<CartSkeleton label={common("loading")} />}>
                        <OrderHistory searchParams={searchParams} />
                    </Suspense>
                </div>
            </Container>
        </main>
    );
}
