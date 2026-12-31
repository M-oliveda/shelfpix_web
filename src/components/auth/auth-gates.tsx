import "server-only";

import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { redirect } from "@/i18n/navigation";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { getCurrentUser } from "@/server/auth/guards";

import { AuthCard, AuthSwitchLink } from "./auth-page-shell";
import { SignInForm } from "./sign-in-form";
import { SignUpForm } from "./sign-up-form";

export type AuthGateProps = {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * Validates `?next=` and sends a visitor who is already signed in straight there. Reads the
 * request (search params and cookies), so callers render it behind a Suspense boundary.
 */
async function resolveNext(searchParams: AuthGateProps["searchParams"]): Promise<string> {
    const next = safeRedirectPath((await searchParams).next);
    if (await getCurrentUser()) redirect({ href: next, locale: await getLocale() });
    return next;
}

/** Sign-in card, or a redirect for signed-in visitors. */
export async function SignInGate({ searchParams }: AuthGateProps): Promise<ReactNode> {
    const next = await resolveNext(searchParams);
    const t = await getTranslations("auth.signIn");

    return (
        <AuthCard
            footer={
                <AuthSwitchLink
                    prompt={t("switchPrompt")}
                    label={t("switchLink")}
                    pathname="/sign-up"
                    next={next}
                />
            }
        >
            <SignInForm next={next} />
        </AuthCard>
    );
}

/** Sign-up card, or a redirect for signed-in visitors. */
export async function SignUpGate({ searchParams }: AuthGateProps): Promise<ReactNode> {
    const next = await resolveNext(searchParams);
    const t = await getTranslations("auth.signUp");

    return (
        <AuthCard
            footer={
                <AuthSwitchLink
                    prompt={t("switchPrompt")}
                    label={t("switchLink")}
                    pathname="/sign-in"
                    next={next}
                />
            }
        >
            <SignUpForm next={next} />
        </AuthCard>
    );
}
