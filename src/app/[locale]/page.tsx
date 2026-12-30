import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Container } from "@/components/layout/container";
import { SITE_NAME } from "@/config/site";

/** Placeholder home page; replaced by the catalog later in Phase 4 (MASTERPLAN §12). */
export default function HomePage(): ReactNode {
    const t = useTranslations("metadata");
    return (
        // tabIndex lets the skip link move focus here in every browser; no ring on the whole page.
        <main id="main" tabIndex={-1} className="flex flex-1 items-center outline-none">
            <Container className="py-16 sm:py-24">
                <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{SITE_NAME}</h1>
                <p className="mt-6 max-w-xl text-base text-muted-foreground sm:text-lg">
                    {t("description")}
                </p>
            </Container>
        </main>
    );
}
