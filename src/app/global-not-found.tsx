import type { Metadata } from "next";
import { Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";

import { StatusPage } from "@/components/layout/status-page";
import { SITE_NAME } from "@/config/site";
import { DEFAULT_LOCALE } from "@/i18n/routing";
import { buttonVariants } from "@/lib/button-variants";

import en from "../../messages/en.json";

import "./globals.css";

const spaceGrotesk = Space_Grotesk({
    subsets: ["latin"],
    display: "swap",
    variable: "--font-sans",
});

const copy = en.statusPages.notFound;

export const metadata: Metadata = { title: `${copy.title} — ${SITE_NAME}` };

/**
 * 404 for URLs no route matches, outside any locale (e.g. `/missing.txt`). It renders without the
 * `[locale]` layout, so it is English (the default locale) and links to the English home page.
 */
export default function GlobalNotFound(): ReactNode {
    return (
        <html lang={DEFAULT_LOCALE} className={`${spaceGrotesk.variable} h-full antialiased`}>
            <body className="flex min-h-full flex-col">
                <StatusPage
                    content={copy}
                    actions={
                        // A full page load: this page renders outside the app's client router.
                        <a href={`/${DEFAULT_LOCALE}`} className={buttonVariants()}>
                            {copy.home}
                        </a>
                    }
                />
            </body>
        </html>
    );
}
