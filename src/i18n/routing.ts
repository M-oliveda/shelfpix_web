import { defineRouting } from "next-intl/routing";

/** UI locales (MASTERPLAN §6.7): English is the default and the reference for every key. */
export const LOCALES = ["en", "pt-BR"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

/** Dates are shown in Brazil's time zone, where Pix payments happen. */
export const TIME_ZONE = "America/Sao_Paulo";

/**
 * Every UI path carries its locale (`/en/...`, `/pt-BR/...`); route folders stay in English in
 * both locales. The proxy redirects `/` by the locale cookie first, then `Accept-Language`.
 */
export const routing = defineRouting({
    locales: LOCALES,
    defaultLocale: DEFAULT_LOCALE,
    localePrefix: "always",
});
