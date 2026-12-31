import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { SwaggerUi } from "@/components/api-docs/swagger-ui";
import { Container } from "@/components/layout/container";

/** Where the OpenAPI document is served; outside the locale routes, so not a next-intl link. */
const OPENAPI_URL = "/api/v1/openapi.json";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("apiDocs");
    return { title: t("metaTitle"), description: t("description") };
}

/**
 * `/[locale]/api-docs`: Swagger UI over the OpenAPI document. The page copy is translated; the
 * reference itself is English, like the API (D7).
 */
export default function ApiDocsPage(): ReactNode {
    const t = useTranslations("apiDocs");
    return (
        // tabIndex lets the skip link move focus here in every browser; no ring on the whole page.
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
            <Container className="py-10 sm:py-14">
                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("title")}</h1>
                <div className="mt-3 flex max-w-3xl flex-col gap-2 text-muted-foreground">
                    <p>{t("description")}</p>
                    <p>{t("signInHint")}</p>
                    <p>{t("sandboxNote")}</p>
                </div>
                <p className="mt-4">
                    <a
                        href={OPENAPI_URL}
                        className="inline-flex min-h-11 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
                    >
                        {t("rawSpec")}
                    </a>
                </p>
                <div className="mt-8">
                    <SwaggerUi specUrl={OPENAPI_URL} />
                </div>
            </Container>
        </main>
    );
}
