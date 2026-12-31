import { LOCALES } from "@/i18n/routing";

/** Where sign-in and sign-up land when no (valid) `next` is given. */
export const DEFAULT_REDIRECT_PATH = "/";

// Any origin works: it only lets `URL` resolve the path, and must never match a real host.
const PROBE_ORIGIN = "http://redirect.invalid";

/**
 * A post-sign-in destination that can only point inside this site. Accepts an absolute path
 * (`/orders?status=PAID`); rejects protocol-relative (`//evil.example`), backslash, and
 * absolute URLs, control characters, and anything that is not a single string. Prevents open
 * redirects through `?next=`. The result is locale-less (`/en/orders` becomes `/orders`): the
 * locale-aware router adds the active locale back.
 */
export function safeRedirectPath(value: unknown): string {
    if (typeof value !== "string") return DEFAULT_REDIRECT_PATH;
    if (!value.startsWith("/") || value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) {
        return DEFAULT_REDIRECT_PATH;
    }

    const url = new URL(value, PROBE_ORIGIN);
    if (url.origin !== PROBE_ORIGIN) return DEFAULT_REDIRECT_PATH;
    return `${stripLocale(url.pathname)}${url.search}${url.hash}`;
}

function stripLocale(pathname: string): string {
    for (const locale of LOCALES) {
        if (pathname === `/${locale}`) return "/";
        if (pathname.startsWith(`/${locale}/`)) return pathname.slice(locale.length + 1);
    }
    return pathname;
}
