import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import type { ProductDto } from "@/schemas/catalog";

import { BookCard } from "./book-card";

const GRID_CLASS = "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4";
/** Covers in the first row load eagerly. */
const PRIORITY_COUNT = 4;

export type BookGridProps = {
    books: ReadonlyArray<
        Pick<ProductDto, "id" | "slug" | "title" | "author" | "priceCents" | "coverUrl">
    >;
};

/** The catalog as a list of cards: two columns on phones, up to four on wide screens. */
export function BookGrid({ books }: BookGridProps): ReactNode {
    return (
        <ul className={GRID_CLASS}>
            {books.map((book, index) => (
                <li key={book.id}>
                    <BookCard book={book} isPriority={index < PRIORITY_COUNT} />
                </li>
            ))}
        </ul>
    );
}

/** Placeholder grid with the same footprint, shown while the catalog streams in. */
export function BookGridSkeleton({ count = 8 }: { count?: number }): ReactNode {
    return (
        <div className={GRID_CLASS} aria-hidden="true">
            {Array.from({ length: count }, (_, index) => (
                <div
                    key={index}
                    className="flex flex-col gap-3 rounded-xl border border-border p-3"
                >
                    <Skeleton className="aspect-2/3 w-full" />
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                    <Skeleton className="mt-2 h-4 w-1/3" />
                </div>
            ))}
        </div>
    );
}
