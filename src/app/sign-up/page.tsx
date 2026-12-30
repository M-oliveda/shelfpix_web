import type { Metadata } from "next";
import { type ReactNode, Suspense } from "react";

import { SignUpGate } from "@/components/auth/auth-gates";
import { AuthFormFallback, AuthPageShell } from "@/components/auth/auth-page-shell";
import { authCopy } from "@/config/auth";

const copy = authCopy.signUp;

export const metadata: Metadata = { title: copy.metaTitle };

/** `/sign-up`: static shell, with the session-dependent card streamed in. */
export default function SignUpPage({ searchParams }: PageProps<"/sign-up">): ReactNode {
    return (
        <AuthPageShell title={copy.title} description={copy.description}>
            <Suspense fallback={<AuthFormFallback label={authCopy.loading} />}>
                <SignUpGate searchParams={searchParams} />
            </Suspense>
        </AuthPageShell>
    );
}
