import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";

import { routing } from "@/i18n/routing";

const handleI18nRouting = createMiddleware(routing);

/**
 * Locale negotiation and prefixing for UI routes (MASTERPLAN §6.7): `/` and un-prefixed paths
 * redirect to `/<locale>/...` chosen by the `NEXT_LOCALE` cookie, then `Accept-Language`, then
 * English.
 */
export function proxy(request: NextRequest): Response {
    return handleI18nRouting(request);
}

export const config = {
    // Not the API, the probes, Next.js internals, or files with an extension (icons, covers).
    matcher: "/((?!api|health|ready|_next|_vercel|.*\\..*).*)",
};
