import { renderHook } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

import { MESSAGES, translator } from "@/test/intl";

import { useApiErrorMessage, useValidationMessage } from "./use-error-messages";

function wrapper({ children }: { children: ReactNode }): ReactNode {
    return (
        <NextIntlClientProvider locale="pt-BR" messages={MESSAGES["pt-BR"]} timeZone="UTC">
            {children}
        </NextIntlClientProvider>
    );
}

const errors = translator("errors", "pt-BR");
const validation = translator("validation", "pt-BR");

describe("useApiErrorMessage", () => {
    it("translates known codes and falls back for unknown ones", () => {
        const { result } = renderHook(() => useApiErrorMessage(), { wrapper });

        expect(result.current("EMAIL_TAKEN")).toBe(errors("EMAIL_TAKEN"));
        expect(result.current("SOMETHING_NEW")).toBe(errors("UNEXPECTED"));
    });
});

describe("useValidationMessage", () => {
    it("translates schema keys with their limits", () => {
        const { result } = renderHook(() => useValidationMessage(), { wrapper });

        expect(result.current("passwordTooShort")).toBe(
            validation("passwordTooShort", { passwordMin: 12 }),
        );
        expect(result.current("passwordTooShort")).toContain("12");
    });

    it("falls back for unknown keys and passes undefined through", () => {
        const { result } = renderHook(() => useValidationMessage(), { wrapper });

        expect(result.current("Some English sentence.")).toBe(validation("invalid"));
        expect(result.current(undefined)).toBeUndefined();
    });
});
