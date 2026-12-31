import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { type ReactNode, Suspense } from "react";

import {
    BackToCatalogLink,
    BookDetail,
    BookDetailSkeleton,
    findBookBySlug,
} from "@/components/catalog/book-detail";
import { Container } from "@/components/layout/container";

export async function generateMetadata({
    params,
}: PageProps<"/[locale]/books/[slug]">): Promise<Metadata> {
    const { slug } = await params;
    const [book, t] = await Promise.all([findBookBySlug(slug), getTranslations("book")]);
    if (!book) return { title: t("notFoundTitle") };
    return { title: book.title, description: book.description.slice(0, 160) };
}

/** `/[locale]/books/[slug]`: one e-book. The book streams in behind its skeleton. */
export default function BookPage({ params }: PageProps<"/[locale]/books/[slug]">): ReactNode {
    const common = useTranslations("common");
    return (
        // tabIndex lets the skip link move focus here in every browser; no ring on the whole page.
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
            <Container className="py-8 sm:py-12">
                <BackToCatalogLink />
                <div className="mt-6">
                    <Suspense fallback={<BookDetailSkeleton label={common("loading")} />}>
                        <BookDetail params={params} />
                    </Suspense>
                </div>
            </Container>
        </main>
    );
}
