import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

export type FormAlertProps = {
    message: string;
    /** Shown for unexpected errors so support can find the request in the logs. */
    correlationId?: string;
};

/** Form-level error, announced as soon as it appears. */
export function FormAlert({ message, correlationId }: FormAlertProps): ReactNode {
    const t = useTranslations("common");
    return (
        <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
            <p>{message}</p>
            {correlationId && (
                <p className="mt-1 text-xs">
                    {t("reference")}: <code>{correlationId}</code>
                </p>
            )}
        </div>
    );
}
