import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { StatusPage } from "@/components/layout/status-page";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/lib/button-variants";

// Next.js also adds `<meta name="robots" content="noindex">` and the 404 status.
export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("statusPages.notFound");
    return { title: t("title") };
}

/** 404 page for unknown routes under a locale (MASTERPLAN §7). */
export default function NotFound(): ReactNode {
    const t = useTranslations("statusPages.notFound");
    return (
        <StatusPage
            content={{ eyebrow: t("eyebrow"), title: t("title"), description: t("description") }}
            actions={
                <Link href="/" className={buttonVariants()}>
                    {t("home")}
                </Link>
            }
        />
    );
}
