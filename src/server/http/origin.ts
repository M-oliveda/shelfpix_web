import "server-only";

import { getEnv } from "@/lib/env";
import { ForbiddenError } from "@/lib/errors";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** `Sec-Fetch-Site` values a browser sends for requests that did not come from another site. */
const SAME_SITE_FETCH = new Set(["same-origin", "none"]);

/**
 * CSRF defence for state-changing requests, on top of `SameSite=Lax` cookies (MASTERPLAN §10).
 *
 * - `Origin` present: it must equal the site origin (`NEXT_PUBLIC_SITE_URL`), so `null` and
 *   other sites are rejected.
 * - `Origin` absent: browsers always send it on cross-origin `POST`s, so fall back to
 *   `Sec-Fetch-Site` and reject anything cross-site.
 * - Both absent: not a browser (cURL, server-to-server). Such a client holds no victim's cookie,
 *   so it is allowed; this keeps the README's cURL examples working.
 *
 * @throws {ForbiddenError} `ORIGIN_NOT_ALLOWED` when the request comes from another site.
 */
export function assertSameOrigin(
    request: Request,
    siteOrigin = new URL(getEnv().NEXT_PUBLIC_SITE_URL).origin,
): void {
    if (SAFE_METHODS.has(request.method.toUpperCase())) return;

    const origin = request.headers.get("Origin");
    const fetchSite = request.headers.get("Sec-Fetch-Site");

    const isAllowed =
        origin !== null
            ? origin === siteOrigin
            : fetchSite === null || SAME_SITE_FETCH.has(fetchSite);

    if (!isAllowed) {
        throw new ForbiddenError("ORIGIN_NOT_ALLOWED", "Request origin is not allowed.");
    }
}
