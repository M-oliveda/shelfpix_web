"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { StatusPage } from "@/components/layout/status-page";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/lib/button-variants";

export type ErrorPageProps = {
    /** Whatever was thrown; only Server Component errors are guaranteed to be `Error`s. */
    error: unknown;
    /** Re-fetches and re-renders the segment (Next.js 16; replaces `reset`). */
    retry: () => void;
};

/** Server errors carry a `digest` that matches the server logs; never show their message. */
function digestOf(error: unknown): string | undefined {
    if (!(error instanceof Error)) return undefined;
    const digest: unknown = Reflect.get(error, "digest");
    return typeof digest === "string" ? digest : undefined;
}

/**
 * Error boundary for the page (MASTERPLAN §7). Shows a calm message, a retry and a way home, plus
 * the error digest so a report can be matched to the server logs. The error is not logged here:
 * server errors are already in the server logs and AGENTS §8 forbids stray `console` calls.
 */
export default function ErrorPage({ error, retry }: ErrorPageProps): ReactNode {
    const t = useTranslations("statusPages.error");
    const common = useTranslations("common");
    const digest = digestOf(error);

    return (
        <StatusPage
            content={{ eyebrow: t("eyebrow"), title: t("title"), description: t("description") }}
            actions={
                <>
                    <Button type="button" onClick={retry}>
                        {t("retry")}
                    </Button>
                    {/* Base UI's Button is for actions only; links get the button styles directly. */}
                    <Link href="/" className={buttonVariants({ variant: "outline" })}>
                        {t("home")}
                    </Link>
                </>
            }
            footnote={
                digest ? (
                    <p className="mt-8 text-sm text-muted-foreground">
                        {common("reference")}: <code>{digest}</code>
                    </p>
                ) : null
            }
        />
    );
}
