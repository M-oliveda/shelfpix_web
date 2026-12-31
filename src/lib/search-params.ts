/**
 * URL search params as Next.js passes them to pages. `undefined` is part of Next's own
 * `searchParams` type (a missing key), so it appears here only to match that contract.
 */
export type RawSearchParams = Record<string, string | string[] | undefined>;

/**
 * The first non-empty, trimmed value of each `key`, dropping the rest. Empty form fields
 * (`?status=&from=`) and repeated keys therefore never reach a Zod schema.
 */
export function pickSearchParams<const TKey extends string>(
    params: RawSearchParams,
    keys: readonly TKey[],
): Partial<Record<TKey, string>> {
    const picked: Partial<Record<TKey, string>> = {};
    for (const key of keys) {
        const raw = params[key];
        const value = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
        if (value !== "") picked[key] = value;
    }
    return picked;
}

/** The non-empty, trimmed string entries of a submitted form, keyed by field name. */
export function formDataToParams(form: HTMLFormElement): Record<string, string> {
    const params: Record<string, string> = {};
    for (const [key, value] of new FormData(form)) {
        if (typeof value === "string" && value.trim() !== "") params[key] = value.trim();
    }
    return params;
}
