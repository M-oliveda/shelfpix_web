import type { Metadata } from "next";
import { type ReactNode, Suspense } from "react";

import { SignInGate } from "@/components/auth/auth-gates";
import { AuthFormFallback, AuthPageShell } from "@/components/auth/auth-page-shell";
import { authCopy } from "@/config/auth";

const copy = authCopy.signIn;

export const metadata: Metadata = { title: copy.metaTitle };

/** `/sign-in`: static shell, with the session-dependent card streamed in. */
export default function SignInPage({ searchParams }: PageProps<"/sign-in">): ReactNode {
    return (
        <AuthPageShell title={copy.title} description={copy.description}>
            <Suspense fallback={<AuthFormFallback label={authCopy.loading} />}>
                <SignInGate searchParams={searchParams} />
            </Suspense>
        </AuthPageShell>
    );
}
