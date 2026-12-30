import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { type ReactNode, Suspense } from "react";

import { SignInGate } from "@/components/auth/auth-gates";
import { AuthFormFallback, AuthPageShell } from "@/components/auth/auth-page-shell";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("auth.signIn");
    return { title: t("metaTitle") };
}

/** `/[locale]/sign-in`: static shell, with the session-dependent card streamed in. */
export default function SignInPage({ searchParams }: PageProps<"/[locale]/sign-in">): ReactNode {
    const t = useTranslations("auth.signIn");
    const common = useTranslations("common");
    return (
        <AuthPageShell title={t("title")} description={t("description")}>
            <Suspense fallback={<AuthFormFallback label={common("loading")} />}>
                <SignInGate searchParams={searchParams} />
            </Suspense>
        </AuthPageShell>
    );
}
