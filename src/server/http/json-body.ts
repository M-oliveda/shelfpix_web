import "server-only";

import { z } from "zod";

import {
    type FieldErrors,
    MalformedJsonError,
    PayloadTooLargeError,
    UnsupportedMediaTypeError,
    ValidationError,
} from "@/lib/errors";

/** Upper bound for JSON request bodies (MASTERPLAN §10); auth and order payloads are far smaller. */
export const MAX_JSON_BODY_BYTES = 16 * 1024;

/** Key under which issues that do not belong to one field (e.g. "expected object") are reported. */
export const FORM_ERRORS_KEY = "_form";

/**
 * Reads, size-checks, parses and validates a JSON request body. Rejects a non-JSON
 * `Content-Type` (415), a body over {@link MAX_JSON_BODY_BYTES} (413), unparseable JSON (400) and
 * schema failures (400 with field errors). Only the parsed value is returned, never the raw input.
 */
export async function parseJsonBody<TSchema extends z.ZodType>(
    request: Request,
    schema: TSchema,
    maxBytes = MAX_JSON_BODY_BYTES,
): Promise<z.output<TSchema>> {
    const text = await readJsonText(request, maxBytes);

    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        throw new MalformedJsonError();
    }

    const result = schema.safeParse(data);
    if (!result.success) throw new ValidationError(toFieldErrors(result.error));
    return result.data;
}

/**
 * The raw text of a JSON request body, after the `Content-Type` (415) and size (413) checks but
 * before parsing. Webhooks need it as received: their signature covers these exact bytes.
 */
export async function readJsonText(
    request: Request,
    maxBytes = MAX_JSON_BODY_BYTES,
): Promise<string> {
    if (!isJsonContentType(request.headers.get("Content-Type"))) {
        throw new UnsupportedMediaTypeError();
    }
    return readBodyText(request, maxBytes);
}

/** True for `application/json`, with or without parameters such as `charset`. */
export function isJsonContentType(contentType: string | null): boolean {
    const mediaType = contentType?.split(";")[0]?.trim().toLowerCase();
    return mediaType === "application/json";
}

/** Zod issues as `{ field: messages[] }`, plus {@link FORM_ERRORS_KEY} for top-level issues. */
export function toFieldErrors(error: z.ZodError): FieldErrors {
    const { formErrors, fieldErrors } = z.flattenError(error);
    const result: FieldErrors = { ...fieldErrors };
    if (formErrors.length > 0) result[FORM_ERRORS_KEY] = formErrors;
    return result;
}

/**
 * Streams the body and stops as soon as it passes `maxBytes`, so an oversized or lying
 * `Content-Length` never makes the server buffer more than the limit.
 */
async function readBodyText(request: Request, maxBytes: number): Promise<string> {
    const declared = Number(request.headers.get("Content-Length"));
    if (Number.isFinite(declared) && declared > maxBytes) throw new PayloadTooLargeError(maxBytes);
    if (!request.body) return "";

    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
            await reader.cancel();
            throw new PayloadTooLargeError(maxBytes);
        }
        chunks.push(value);
    }

    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return new TextDecoder().decode(bytes);
}
