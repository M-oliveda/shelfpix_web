import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { SITE_NAME, SOURCE_URL } from "@/config/site";
import { Link } from "@/i18n/navigation";

import { Container } from "./container";

const FOOTER_LINK_CLASS =
    "inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid";

/** Site footer: tagline, API docs and source links, and license (the repository is public, D8 and D13). */
export function SiteFooter(): ReactNode {
    const t = useTranslations("footer");
    return (
        <footer className="mt-auto border-t border-border bg-background">
            <Container className="flex flex-col gap-2 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                <p>
                    <span className="font-semibold text-foreground">{SITE_NAME}</span> —{" "}
                    {t("tagline")}
                </p>
                <p className="flex flex-wrap items-center gap-x-4">
                    <Link href="/api-docs" className={FOOTER_LINK_CLASS}>
                        {t("apiDocs")}
                    </Link>
                    <a href={SOURCE_URL} className={FOOTER_LINK_CLASS}>
                        {t("source")}
                    </a>
                    <span>{t("license")}</span>
                </p>
            </Container>
        </footer>
    );
}
