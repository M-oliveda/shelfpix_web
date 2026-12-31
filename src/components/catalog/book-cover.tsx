import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export type BookCoverProps = {
    src: string;
    className?: string;
    /** Above-the-fold covers load eagerly; the rest wait until they are near the viewport. */
    isPriority?: boolean;
};

/**
 * A book cover. Covers are small, static SVGs from `public/covers/`, so a plain `<img>` serves
 * them as-is (the image optimizer does not process SVG). The title is always next to the cover,
 * so the image is decorative.
 */
export function BookCover({ src, className, isPriority = false }: BookCoverProps): ReactNode {
    return (
        // eslint-disable-next-line @next/next/no-img-element -- static SVG, nothing to optimize
        <img
            src={src}
            alt=""
            width={300}
            height={450}
            loading={isPriority ? "eager" : "lazy"}
            decoding="async"
            className={cn(
                "aspect-2/3 h-auto w-full rounded-md border border-border bg-muted object-cover",
                className,
            )}
        />
    );
}
