import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { notFound } from "next/navigation";
import * as rootParams from "next/root-params";

import { routing, TIME_ZONE } from "./routing";

/**
 * Per-request next-intl configuration. The locale is the root `[locale]` segment, read through
 * `next/root-params`, so pages need no `setRequestLocale` and stay statically renderable. Unknown
 * locales render the 404 page.
 */
export default getRequestConfig(async () => {
    const locale = await rootParams.locale();
    if (!hasLocale(routing.locales, locale)) notFound();

    return {
        locale,
        timeZone: TIME_ZONE,
        messages: (await import(`../../messages/${locale}.json`)).default,
    };
});
