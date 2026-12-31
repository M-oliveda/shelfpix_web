import type { ReactNode } from "react";

import { Container } from "@/components/layout/container";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { DEFAULT_REDIRECT_PATH } from "@/lib/safe-redirect";

export type AuthPageShellProps = {
    title: string;
    description: string;
    children: ReactNode;
};

/** Shared frame of the sign-in and sign-up screens, with the page's only `h1`. */
export function AuthPageShell({ title, description, children }: AuthPageShellProps): ReactNode {
    return (
        // tabIndex lets the skip link move focus here in every browser; no ring on the whole page.
        <main id="main" tabIndex={-1} className="flex flex-1 outline-none">
            <Container className="max-w-md py-12 sm:py-16">
                <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
                <p className="mt-2 text-muted-foreground">{description}</p>
                {children}
            </Container>
        </main>
    );
}

export type AuthCardProps = {
    children: ReactNode;
    /** Line below the card, usually an {@link AuthSwitchLink}. */
    footer: ReactNode;
};

/** The form card and the line below it. */
export function AuthCard({ children, footer }: AuthCardProps): ReactNode {
    return (
        <>
            <Card className="mt-8">
                <CardContent>{children}</CardContent>
            </Card>
            <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>
        </>
    );
}

export type AuthSwitchLinkProps = {
    prompt: string;
    label: string;
    pathname: "/sign-in" | "/sign-up";
    /** Carried over so switching screens keeps the post-sign-in destination. */
    next: string;
};

/** "New here? Create an account" style link to the other auth screen. */
export function AuthSwitchLink({ prompt, label, pathname, next }: AuthSwitchLinkProps): ReactNode {
    const href = next === DEFAULT_REDIRECT_PATH ? pathname : { pathname, query: { next } };
    return (
        <>
            {prompt}{" "}
            <Link
                href={href}
                className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
            >
                {label}
            </Link>
        </>
    );
}

/** Placeholder while the session check streams in. */
export function AuthFormFallback({ label }: { label: string }): ReactNode {
    return (
        <p role="status" className="mt-8 py-8 text-center text-sm text-muted-foreground">
            {label}
        </p>
    );
}
