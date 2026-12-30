import "server-only";

import type { z } from "zod";

import { NotFoundError, ValidationError } from "@/lib/errors";

import { toFieldErrors } from "./json-body";

/**
 * Validates a request's query string. Each parameter's first value is used; a schema failure is
 * a 400 with field errors. Only the parsed value is returned, never the raw input.
 */
export function parseQuery<TSchema extends z.ZodType>(
    request: Request,
    schema: TSchema,
): z.output<TSchema> {
    const params = new URL(request.url).searchParams;
    const raw: Record<string, string> = {};
    for (const key of new Set(params.keys())) {
        const value = params.get(key);
        if (value !== null) raw[key] = value;
    }
    const result = schema.safeParse(raw);
    if (!result.success) throw new ValidationError(toFieldErrors(result.error));
    return result.data;
}

/**
 * Validates a path parameter. A malformed id can never match a resource, so it is reported as
 * missing (404 with `notFound`'s code) instead of leaking which formats exist.
 */
export function parsePathParam<TSchema extends z.ZodType>(
    value: string,
    schema: TSchema,
    notFound: () => NotFoundError,
): z.output<TSchema> {
    const result = schema.safeParse(value);
    if (!result.success) throw notFound();
    return result.data;
}
