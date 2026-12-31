"use client";

import "swagger-ui-dist/swagger-ui.css";

import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { FormAlert } from "@/components/auth/form-alert";
import { CartSkeleton } from "@/components/cart/cart-skeleton";
import { CORRELATION_ID_HEADER } from "@/lib/correlation-id";

export type SwaggerUiProps = {
    /** Same-origin URL of the OpenAPI document. */
    specUrl: string;
};

type ViewerState =
    { status: "loading" } | { status: "ready" } | { status: "error"; correlationId: string | null };

/**
 * Swagger UI for the API, served from our own origin (`swagger-ui-dist`, loaded only on this
 * page). The document is fetched here first so a failure shows our own error state; "Try it out"
 * requests go to the same origin and carry the session cookie.
 */
export function SwaggerUi({ specUrl }: SwaggerUiProps): ReactNode {
    const t = useTranslations("apiDocs");
    const containerRef = useRef<HTMLDivElement>(null);
    const [state, setState] = useState<ViewerState>({ status: "loading" });

    useEffect(() => {
        let isCancelled = false;

        async function load(): Promise<void> {
            let correlationId: string | null = null;
            try {
                const response = await fetch(specUrl, { headers: { Accept: "application/json" } });
                correlationId = response.headers.get(CORRELATION_ID_HEADER);
                if (!response.ok) throw new Error(`OpenAPI document: HTTP ${response.status}`);
                const spec = (await response.json()) as Record<string, unknown>;
                const { default: SwaggerUIBundle } =
                    await import("swagger-ui-dist/swagger-ui-es-bundle.js");
                if (isCancelled || !containerRef.current) return;

                SwaggerUIBundle({
                    domNode: containerRef.current,
                    spec,
                    deepLinking: true,
                    tryItOutEnabled: true,
                    validatorUrl: null,
                    displayRequestDuration: true,
                    defaultModelsExpandDepth: 0,
                    docExpansion: "list",
                });
                setState({ status: "ready" });
            } catch {
                if (!isCancelled) setState({ status: "error", correlationId });
            }
        }

        void load();
        return () => {
            isCancelled = true;
        };
    }, [specUrl]);

    return (
        <div>
            {state.status === "loading" && <CartSkeleton label={t("loading")} />}
            {state.status === "error" && (
                <FormAlert
                    message={t("error")}
                    {...(state.correlationId && { correlationId: state.correlationId })}
                />
            )}
            <div
                ref={containerRef}
                id="swagger-ui"
                aria-label={t("viewerLabel")}
                role="region"
                hidden={state.status !== "ready"}
                className="swagger-ui-host -mx-4 overflow-x-auto sm:mx-0"
            />
        </div>
    );
}
