import { render, type RenderOptions, type RenderResult } from "@testing-library/react";
import { type AbstractIntlMessages, createTranslator, NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

import { type Locale, TIME_ZONE } from "@/i18n/routing";
import en from "../../messages/en.json";
import ptBR from "../../messages/pt-BR.json";

export const MESSAGES: Record<Locale, AbstractIntlMessages> = { en, "pt-BR": ptBR };

export type TestTranslator = (key: string, values?: Record<string, string | number>) => string;

/** A translator over the real message files, for asserting on visible copy. */
export function translator(namespace?: string, locale: Locale = "en"): TestTranslator {
    const t = createTranslator({
        locale,
        messages: MESSAGES[locale],
        namespace,
        timeZone: TIME_ZONE,
    }) as unknown as TestTranslator;
    return (key, values) => t(key, values);
}

type IntlRenderOptions = Omit<RenderOptions, "wrapper"> & { locale?: Locale };

/** `render` inside the next-intl provider, the way every page renders under `[locale]`. */
export function renderWithIntl(
    ui: ReactNode,
    { locale = "en", ...options }: IntlRenderOptions = {},
): RenderResult {
    function Wrapper({ children }: { children: ReactNode }): ReactNode {
        return (
            <NextIntlClientProvider
                locale={locale}
                messages={MESSAGES[locale]}
                timeZone={TIME_ZONE}
            >
                {children}
            </NextIntlClientProvider>
        );
    }
    return render(<>{ui}</>, { wrapper: Wrapper, ...options });
}
