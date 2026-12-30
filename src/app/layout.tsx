import type { Metadata, Viewport } from "next";
import { Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";

import { SiteHeader } from "@/components/layout/site-header";
import { SkipLink } from "@/components/layout/skip-link";
import { MotionProvider } from "@/components/motion/motion-provider";
import { site } from "@/config/site";
import { getEnv } from "@/lib/env";

import "./globals.css";

// Origin UI typeface (design-spec.md): exposed as `--font-sans`, used by `font-sans` and headings.
const spaceGrotesk = Space_Grotesk({
    subsets: ["latin"],
    display: "swap",
    variable: "--font-sans",
});

export const metadata: Metadata = {
    // Resolves relative canonical and Open Graph URLs against the environment's origin.
    metadataBase: new URL(getEnv().NEXT_PUBLIC_SITE_URL),
    title: site.title,
    description: site.description,
    alternates: { canonical: "/" },
    openGraph: {
        type: "website",
        url: "/",
        siteName: site.name,
        title: site.title,
        description: site.description,
        locale: "en_US",
    },
    twitter: {
        card: "summary",
        title: site.title,
        description: site.description,
    },
};

export const viewport: Viewport = {
    themeColor: site.themeColor,
};

type RootLayoutProps = Readonly<{ children: ReactNode }>;

export default function RootLayout({ children }: RootLayoutProps): ReactNode {
    return (
        <html lang="en" className={`${spaceGrotesk.variable} h-full antialiased`}>
            <body className="flex min-h-full flex-col">
                <SkipLink />
                <SiteHeader />
                <MotionProvider>{children}</MotionProvider>
            </body>
        </html>
    );
}
