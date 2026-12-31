import type { Metadata, Viewport } from "next";
import { Space_Grotesk } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { SkipLink } from "@/components/layout/skip-link";
import { MotionProvider } from "@/components/motion/motion-provider";
import { AppProviders } from "@/components/providers/app-providers";
import { SITE_NAME, THEME_COLOR } from "@/config/site";
import { LOCALES } from "@/i18n/routing";
import { getEnv } from "@/lib/env";

import "../globals.css";

// Origin UI typeface (design-spec.md): exposed as `--font-sans`, used by `font-sans` and headings.
const spaceGrotesk = Space_Grotesk({
    subsets: ["latin"],
    display: "swap",
    variable: "--font-sans",
});

/** Both locales are prerendered; Cache Components needs at least one value per root param. */
export function generateStaticParams(): { locale: string }[] {
    return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
    const [locale, t] = await Promise.all([getLocale(), getTranslations("metadata")]);
    const title = t("title");
    const description = t("description");

    return {
        // Resolves relative canonical and Open Graph URLs against the environment's origin.
        metadataBase: new URL(getEnv().NEXT_PUBLIC_SITE_URL),
        title: { default: title, template: t("titleTemplate") },
        description,
        alternates: {
            canonical: `/${locale}`,
            languages: Object.fromEntries(LOCALES.map((code) => [code, `/${code}`])),
        },
        openGraph: {
            type: "website",
            url: `/${locale}`,
            siteName: SITE_NAME,
            title,
            description,
            locale: t("ogLocale"),
        },
        twitter: { card: "summary", title, description },
    };
}

export const viewport: Viewport = {
    themeColor: THEME_COLOR,
};

/** Root layout: one per locale, so `<html lang>` always matches the active locale. */
export default async function LocaleLayout({
    children,
}: LayoutProps<"/[locale]">): Promise<ReactNode> {
    const locale = await getLocale();

    return (
        <html lang={locale} className={`${spaceGrotesk.variable} h-full antialiased`}>
            <body className="flex min-h-full flex-col">
                <NextIntlClientProvider>
                    <AppProviders>
                        <SkipLink />
                        <SiteHeader />
                        <MotionProvider>{children}</MotionProvider>
                        <SiteFooter />
                    </AppProviders>
                </NextIntlClientProvider>
            </body>
        </html>
    );
}
