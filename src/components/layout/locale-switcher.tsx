"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Link, usePathname } from "@/i18n/navigation";
import { LOCALES } from "@/i18n/routing";
import { cn } from "@/lib/cn";

/** Short label shown for each locale; the full name follows for assistive technology. */
const SHORT_LABEL = { en: "EN", "pt-BR": "PT" } as const;

/**
 * Links to the current page in every locale (MASTERPLAN §6.7). Following one sets the
 * `NEXT_LOCALE` cookie, so `/` remembers the choice.
 */
export function LocaleSwitcher(): ReactNode {
    const t = useTranslations("localeSwitcher");
    const activeLocale = useLocale();
    const pathname = usePathname();

    return (
        <ul aria-label={t("label")} className="flex items-center gap-1">
            {LOCALES.map((locale) => {
                const isActive = locale === activeLocale;
                return (
                    <li key={locale}>
                        <Link
                            href={pathname}
                            locale={locale}
                            hrefLang={locale}
                            lang={locale}
                            aria-current={isActive ? "true" : undefined}
                            className={cn(
                                "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 text-sm font-medium",
                                "hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid",
                                isActive
                                    ? "text-foreground underline underline-offset-4"
                                    : "text-muted-foreground",
                            )}
                        >
                            {SHORT_LABEL[locale]}
                            <span className="sr-only"> — {t(locale)}</span>
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
}
