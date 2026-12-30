import type { ReactNode } from "react";

import type { StatusPageContent } from "@/config/site";

import { Container } from "./container";

export type StatusPageProps = {
    content: Pick<StatusPageContent, "eyebrow" | "title" | "description">;
    /** Calls to action under the description. */
    actions: ReactNode;
    /** Optional small print under the actions (e.g. an error reference). */
    footnote?: ReactNode;
};

/**
 * Shared layout of the 404 page and the error boundary. It has its own `main#main`, so the skip
 * link still works.
 */
export function StatusPage({ content, actions, footnote }: StatusPageProps): ReactNode {
    return (
        // tabIndex lets the skip link move focus here in every browser; no ring on the whole page.
        <main id="main" tabIndex={-1} className="flex flex-1 items-center outline-none">
            <Container className="flex flex-col items-start py-16 sm:py-24">
                <p className="text-sm font-medium tracking-wider text-muted-foreground uppercase">
                    {content.eyebrow}
                </p>
                <h1 className="mt-4 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
                    {content.title}
                </h1>
                <p className="mt-6 max-w-xl text-base text-muted-foreground sm:text-lg">
                    {content.description}
                </p>
                <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                    {actions}
                </div>
                {footnote}
            </Container>
        </main>
    );
}
