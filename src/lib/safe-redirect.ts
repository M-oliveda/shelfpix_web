/** Where sign-in and sign-up land when no (valid) `next` is given. */
export const DEFAULT_REDIRECT_PATH = "/";

// Any origin works: it only lets `URL` resolve the path, and must never match a real host.
const PROBE_ORIGIN = "http://redirect.invalid";

/**
 * A post-sign-in destination that can only point inside this site. Accepts an absolute path
 * (`/orders?status=PAID`); rejects protocol-relative (`//evil.example`), backslash, and
 * absolute URLs, control characters, and anything that is not a single string. Prevents open
 * redirects through `?next=`.
 */
export function safeRedirectPath(value: unknown): string {
    if (typeof value !== "string") return DEFAULT_REDIRECT_PATH;
    if (!value.startsWith("/") || value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) {
        return DEFAULT_REDIRECT_PATH;
    }

    const url = new URL(value, PROBE_ORIGIN);
    if (url.origin !== PROBE_ORIGIN) return DEFAULT_REDIRECT_PATH;
    return `${url.pathname}${url.search}${url.hash}`;
}
