import { useTranslations } from "next-intl";
import { useCallback } from "react";

import { VALIDATION_VALUES } from "@/schemas/auth";

/**
 * Translates an API error `code` (MASTERPLAN §6.6: the UI never shows the API's English `message`).
 * Unknown codes fall back to the generic `UNEXPECTED` message.
 */
export function useApiErrorMessage(): (code: string) => string {
    const t = useTranslations("errors");
    return useCallback((code: string) => (t.has(code) ? t(code) : t("UNEXPECTED")), [t]);
}

/**
 * Translates a validation key from the shared Zod schemas (or the API's `details.fieldErrors`).
 * Unknown keys fall back to a generic "check this field" message.
 */
export function useValidationMessage(): (key: string | undefined) => string | undefined {
    const t = useTranslations("validation");
    return useCallback(
        (key: string | undefined) => {
            if (key === undefined) return undefined;
            return t.has(key) ? t(key, VALIDATION_VALUES) : t("invalid");
        },
        [t],
    );
}
