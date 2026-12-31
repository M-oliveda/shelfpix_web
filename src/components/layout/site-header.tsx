import { useTranslations } from "next-intl";
import { type ReactNode, Suspense } from "react";

import { CartLink } from "@/components/cart/cart-link";
import { SITE_NAME } from "@/config/site";
import { Link } from "@/i18n/navigation";

import { Container } from "./container";
import { LocaleSwitcher } from "./locale-switcher";
import { NAV_LINK_CLASS } from "./nav-link-class";
import { SandboxBanner } from "./sandbox-banner";
import { UserMenu } from "./user-menu";

/**
 * Site header: sandbox notice, brand link, primary navigation (catalog, cart), locale switcher and account area.
 * The brand and nav are part of the static shell; the switcher (current path) and the account
 * area (session cookie) stream in behind their own Suspense boundaries.
 */
export function SiteHeader(): ReactNode {
    const t = useTranslations("header");
    return (
        <header className="border-b border-border bg-background">
            <SandboxBanner />
            <Container className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
                <div className="flex flex-wrap items-center gap-x-4">
                    <Link
                        href="/"
                        className="inline-flex min-h-11 items-center text-lg font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
                    >
                        {SITE_NAME}
                    </Link>
                    <nav aria-label={t("primaryNav")}>
                        <ul className="flex items-center gap-1">
                            <li>
                                <Link href="/" className={NAV_LINK_CLASS}>
                                    {t("catalog")}
                                </Link>
                            </li>
                            <li>
                                <CartLink />
                            </li>
                        </ul>
                    </nav>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-x-2">
                    <Suspense fallback={<div className="h-11 w-24" aria-hidden="true" />}>
                        <LocaleSwitcher />
                    </Suspense>
                    <nav aria-label={t("account")}>
                        {/* Same height as the menu, so streaming it in does not shift the layout. */}
                        <Suspense fallback={<div className="h-11 w-32" aria-hidden="true" />}>
                            <UserMenu />
                        </Suspense>
                    </nav>
                </div>
            </Container>
        </header>
    );
}
