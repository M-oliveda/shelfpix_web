import type { ReactNode } from "react";

import { Container } from "@/components/layout/container";
import { site } from "@/config/site";

/** Placeholder home page; replaced by the localized catalog in Phase 4 (MASTERPLAN §12). */
export default function HomePage(): ReactNode {
    return (
        // tabIndex lets the skip link move focus here in every browser; no ring on the whole page.
        <main id="main" tabIndex={-1} className="flex flex-1 items-center outline-none">
            <Container className="py-16 sm:py-24">
                <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{site.name}</h1>
                <p className="mt-6 max-w-xl text-base text-muted-foreground sm:text-lg">
                    {site.description}
                </p>
            </Container>
        </main>
    );
}
