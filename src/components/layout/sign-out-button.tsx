"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { ApiError, apiFetch } from "@/lib/api-client";

/**
 * Ends the session through `POST /api/v1/auth/logout`, then returns to the home page. A 401 means
 * the session was already gone, which counts as signed out.
 */
export function SignOutButton(): ReactNode {
    const t = useTranslations("auth.userMenu");
    const router = useRouter();
    const [isPending, setIsPending] = useState(false);
    const [hasFailed, setHasFailed] = useState(false);

    async function signOut(): Promise<void> {
        setIsPending(true);
        setHasFailed(false);
        try {
            await apiFetch("/api/v1/auth/logout", { method: "POST" });
        } catch (error) {
            if (!(error instanceof ApiError && error.status === 401)) {
                setHasFailed(true);
                setIsPending(false);
                return;
            }
        }
        router.replace("/");
        router.refresh();
    }

    return (
        <>
            <Button
                variant="outline"
                onClick={signOut}
                disabled={isPending}
                className="min-h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
            >
                {isPending ? t("signingOut") : t("signOut")}
            </Button>
            {hasFailed && (
                <p role="alert" className="text-sm text-destructive">
                    {t("signOutFailed")}
                </p>
            )}
        </>
    );
}
