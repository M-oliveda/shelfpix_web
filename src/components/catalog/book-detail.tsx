import "server-only";

import { ArrowLeftIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { AddToCartButton } from "@/components/cart/add-to-cart-button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { NotFoundError } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { productSlugSchema } from "@/schemas/catalog";
import { getProductBySlug } from "@/server/services/catalog.service";
import type { ProductView } from "@/server/repositories/product.repository";

import { BookCover } from "./book-cover";

/** The active product behind a URL slug, or null when the slug is malformed, unknown or inactive. */
export async function findBookBySlug(slug: string): Promise<ProductView | null> {
    if (!productSlugSchema.safeParse(slug).success) return null;
    try {
        return await getProductBySlug(slug);
    } catch (error) {
        if (error instanceof NotFoundError) return null;
        throw error;
    }
}

/** Link back to the catalog, above the book. */
export function BackToCatalogLink(): ReactNode {
    const t = useTranslations("book");
    return (
        <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
        >
            <ArrowLeftIcon className="size-4" aria-hidden="true" />
            {t("backToCatalog")}
        </Link>
    );
}

/**
 * The e-book page body: cover, the page's `h1`, facts, description and the add-to-cart action.
 * Unknown books render the localized 404 page.
 */
export async function BookDetail({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<ReactNode> {
    const { slug } = await params;
    const [book, t, locale] = await Promise.all([
        findBookBySlug(slug),
        getTranslations("book"),
        getLocale(),
    ]);
    if (!book) notFound();

    return (
        <article className="grid gap-8 md:grid-cols-[minmax(0,18rem)_1fr] lg:gap-12">
            <BookCover src={book.coverUrl} isPriority className="mx-auto max-w-64 md:max-w-none" />
            <div>
                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{book.title}</h1>
                <p className="mt-2 text-lg text-muted-foreground">{book.author}</p>
                <dl className="mt-6 grid grid-cols-3 gap-4 border-y border-border py-4 text-sm">
                    <div>
                        <dt className="text-muted-foreground">{t("price")}</dt>
                        <dd className="mt-1 text-xl font-semibold">
                            {formatPrice(book.priceCents, locale)}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-muted-foreground">{t("length")}</dt>
                        <dd className="mt-1 font-medium">{t("pages", { count: book.pages })}</dd>
                    </div>
                    <div>
                        <dt className="text-muted-foreground">{t("format")}</dt>
                        <dd className="mt-1 font-medium">{t("formatValue")}</dd>
                    </div>
                </dl>
                <p className="mt-6 max-w-prose leading-relaxed whitespace-pre-line">
                    {book.description}
                </p>
                <div className="mt-8">
                    <AddToCartButton
                        product={{
                            productId: book.id,
                            slug: book.slug,
                            title: book.title,
                            author: book.author,
                            coverUrl: book.coverUrl,
                            priceCents: book.priceCents,
                        }}
                    />
                </div>
            </div>
        </article>
    );
}

/** Placeholder with the footprint of {@link BookDetail}. */
export function BookDetailSkeleton({ label }: { label: string }): ReactNode {
    return (
        <div className="grid gap-8 md:grid-cols-[minmax(0,18rem)_1fr] lg:gap-12">
            <p role="status" className="sr-only">
                {label}
            </p>
            <Skeleton
                className="mx-auto aspect-2/3 w-full max-w-64 md:max-w-none"
                aria-hidden="true"
            />
            <div className="flex flex-col gap-3" aria-hidden="true">
                <Skeleton className="h-10 w-3/4" />
                <Skeleton className="h-5 w-1/3" />
                <Skeleton className="mt-6 h-16 w-full" />
                <Skeleton className="mt-6 h-24 w-full" />
            </div>
        </div>
    );
}
