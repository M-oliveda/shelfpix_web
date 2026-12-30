import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { type ReactNode, Suspense } from "react";

import { SignUpGate } from "@/components/auth/auth-gates";
import { AuthFormFallback, AuthPageShell } from "@/components/auth/auth-page-shell";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("auth.signUp");
    return { title: t("metaTitle") };
}

/** `/[locale]/sign-up`: static shell, with the session-dependent card streamed in. */
export default function SignUpPage({ searchParams }: PageProps<"/[locale]/sign-up">): ReactNode {
    const t = useTranslations("auth.signUp");
    const common = useTranslations("common");
    return (
        <AuthPageShell title={t("title")} description={t("description")}>
            <Suspense fallback={<AuthFormFallback label={common("loading")} />}>
                <SignUpGate searchParams={searchParams} />
            </Suspense>
        </AuthPageShell>
    );
}
