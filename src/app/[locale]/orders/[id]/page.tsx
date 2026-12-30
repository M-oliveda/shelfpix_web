import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { type ReactNode, Suspense } from "react";

import { CartSkeleton } from "@/components/cart/cart-skeleton";
import { Container } from "@/components/layout/container";
import { OrderDetail } from "@/components/orders/order-detail";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("orders");
    // Orders are private: keep them out of search indexes.
    return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

/** `/[locale]/orders/[id]`: one of the customer's orders. Pix payment joins it in Phase 5. */
export default function OrderPage({ params }: PageProps<"/[locale]/orders/[id]">): ReactNode {
    const t = useTranslations("orders");
    const common = useTranslations("common");
    return (
        // tabIndex lets the skip link move focus here in every browser; no ring on the whole page.
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
            <Container className="py-10 sm:py-14">
                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("title")}</h1>
                <div className="mt-8">
                    <Suspense fallback={<CartSkeleton label={common("loading")} />}>
                        <OrderDetail params={params} />
                    </Suspense>
                </div>
            </Container>
        </main>
    );
}
