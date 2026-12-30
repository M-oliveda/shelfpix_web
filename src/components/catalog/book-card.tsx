import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import { formatPrice } from "@/lib/format";
import type { ProductDto } from "@/schemas/catalog";

import { BookCover } from "./book-cover";

export type BookCardProps = {
    book: Pick<ProductDto, "slug" | "title" | "author" | "priceCents" | "coverUrl">;
    isPriority?: boolean;
};

/**
 * A catalog entry. The title link stretches over the whole card, so the card is one large touch
 * target while screen readers hear a single, descriptive link.
 */
export function BookCard({ book, isPriority }: BookCardProps): ReactNode {
    const t = useTranslations("catalog");
    const locale = useLocale();
    return (
        <article className="group relative flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-3 transition-shadow hover:shadow-md">
            <BookCover src={book.coverUrl} isPriority={isPriority} />
            <div className="flex flex-1 flex-col gap-1">
                <h2 className="text-base leading-snug font-semibold">
                    <Link
                        href={`/books/${book.slug}`}
                        className="rounded-sm after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
                    >
                        {book.title}
                    </Link>
                </h2>
                <p className="text-sm text-muted-foreground">
                    {t("byAuthor", { author: book.author })}
                </p>
                <p className="mt-auto pt-2 font-semibold">{formatPrice(book.priceCents, locale)}</p>
            </div>
        </article>
    );
}
