import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { buttonVariants } from "@/lib/button-variants";
import { cn } from "@/lib/cn";

/** First focusable element on the page; visible only while focused (MASTERPLAN §6.6). */
export function SkipLink(): ReactNode {
    const t = useTranslations("common");
    return (
        <a
            href="#main"
            className={cn(
                buttonVariants({ size: "sm" }),
                "sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-3 focus-visible:left-3 focus-visible:z-50",
                // Origin UI's `ring-ring/50` focus ring is too faint on white (WCAG 1.4.11 needs 3:1),
                // so the skip link adds a solid outline in the primary colour.
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid",
            )}
        >
            {t("skipLink")}
        </a>
    );
}
