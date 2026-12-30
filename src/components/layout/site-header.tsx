import Link from "next/link";
import { type ReactNode, Suspense } from "react";

import { authCopy } from "@/config/auth";
import { site } from "@/config/site";

import { Container } from "./container";
import { UserMenu } from "./user-menu";

/**
 * Site header: brand link and account area. The brand is part of the static shell; the account
 * area depends on the session cookie and streams in behind its own Suspense boundary. Phase 4
 * adds navigation, cart and locale switcher here.
 */
export function SiteHeader(): ReactNode {
    return (
        <header className="border-b border-border bg-background">
            <Container className="flex min-h-16 items-center justify-between gap-4 py-2">
                <Link
                    href="/"
                    className="inline-flex min-h-11 items-center text-lg font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
                >
                    {site.name}
                </Link>
                <nav aria-label={authCopy.userMenu.label}>
                    {/* Same height as the menu, so streaming it in does not shift the layout. */}
                    <Suspense fallback={<div className="h-11 w-32" aria-hidden="true" />}>
                        <UserMenu />
                    </Suspense>
                </nav>
            </Container>
        </header>
    );
}
