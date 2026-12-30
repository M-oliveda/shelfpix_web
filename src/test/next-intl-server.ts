import { type AbstractIntlMessages, createTranslator } from "next-intl";

import { TIME_ZONE } from "@/i18n/routing";

import en from "../../messages/en.json";

/**
 * Stand-in for `next-intl/server` in unit tests (installed in vitest.setup.ts). The real module
 * reads the request config through Next.js' `react-server` build, which jsdom cannot load; this one
 * serves the English messages, the reference locale.
 */
const MESSAGES: AbstractIntlMessages = en;

export async function getTranslations(options?: string | { namespace?: string; locale?: string }) {
    const namespace = typeof options === "string" ? options : options?.namespace;
    return createTranslator({ locale: "en", messages: MESSAGES, namespace, timeZone: TIME_ZONE });
}

export async function getLocale(): Promise<string> {
    return "en";
}

export async function getMessages(): Promise<typeof en> {
    return en;
}

export async function getTimeZone(): Promise<string> {
    return TIME_ZONE;
}
