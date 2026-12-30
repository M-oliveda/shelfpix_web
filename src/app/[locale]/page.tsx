import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { type ReactNode, Suspense } from "react";

import { BookGridSkeleton } from "@/components/catalog/book-grid";
import { CatalogResults } from "@/components/catalog/catalog-results";
import { Container } from "@/components/layout/container";
import { Skeleton } from "@/components/ui/skeleton";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("catalog");
    return { title: t("metaTitle") };
}

/** Placeholder with the footprint of the search form and the grid. */
function CatalogFallback(): ReactNode {
    const common = useTranslations("common");
    return (
        <div>
            <p role="status" className="sr-only">
                {common("loading")}
            </p>
            <Skeleton className="h-[4.5rem] w-full sm:max-w-xl" aria-hidden="true" />
            <Skeleton className="mt-6 mb-4 h-4 w-24" aria-hidden="true" />
            <BookGridSkeleton />
        </div>
    );
}

/**
 * `/[locale]`: the catalog (MASTERPLAN §6.2). The heading is in the static shell; search,
 * results and pagination depend on the URL and the database, so they stream in.
 */
export default function CatalogPage({ searchParams }: PageProps<"/[locale]">): ReactNode {
    const t = useTranslations("catalog");
    return (
        // tabIndex lets the skip link move focus here in every browser; no ring on the whole page.
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
            <Container className="py-10 sm:py-14">
                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("title")}</h1>
                <p className="mt-3 max-w-2xl text-muted-foreground sm:text-lg">
                    {t("description")}
                </p>
                <div className="mt-8">
                    <Suspense fallback={<CatalogFallback />}>
                        <CatalogResults searchParams={searchParams} />
                    </Suspense>
                </div>
            </Container>
        </main>
    );
}
