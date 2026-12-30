import { FlaskConicalIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Container } from "./container";

/** Always-visible notice that payments run against the test gateway (MASTERPLAN §12, Phase 4). */
export function SandboxBanner(): ReactNode {
    const t = useTranslations("sandboxBanner");
    return (
        <div className="border-b border-warning/40 bg-warning/15 text-foreground">
            <Container className="flex items-start gap-2 py-2 text-sm sm:items-center">
                <FlaskConicalIcon className="mt-0.5 size-4 shrink-0 sm:mt-0" aria-hidden="true" />
                <p>
                    <strong className="font-semibold">{t("label")}:</strong> {t("message")}
                </p>
            </Container>
        </div>
    );
}
