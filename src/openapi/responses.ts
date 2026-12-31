import type { ResponseConfig } from "@asteasolutions/zod-to-openapi";
import type { ZodType } from "zod";

import type { ApiErrorBody } from "@/schemas/error";

import {
    CORRELATION_ID_HEADER_COMPONENT,
    RETRY_AFTER_HEADER_COMPONENT,
    SCHEMAS,
} from "./components";

/** Error statuses the API returns (MASTERPLAN §7). */
export type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 413 | 415 | 422 | 429 | 502 | 503;

/** When each error status is returned, as MASTERPLAN §7 words it. */
const ERROR_DESCRIPTIONS: Readonly<Record<ErrorStatus, string>> = {
    400: "Invalid JSON, or the request failed validation (`details.fieldErrors`).",
    401: "No valid session, wrong credentials, or an invalid webhook signature.",
    403: "Signed in, but not the resource owner or not an admin; or a cross-site `Origin`.",
    404: "The resource does not exist or is not visible to the caller.",
    409: "Conflict with the current state: email taken, invalid status transition, order already paid.",
    413: "The request body exceeds 16 KiB.",
    415: "`Content-Type` is not `application/json`.",
    422: "Business rule violation: empty order, inactive product, invalid quantity.",
    429: "Too many requests; retry after `Retry-After` seconds.",
    502: "The payment gateway returned an unexpected error.",
    503: "The payment gateway is unavailable, rate-limited, or not configured.",
};

const EXAMPLE_CORRELATION_ID = "4f1c2b8e-1d2c-4a8b-9c3d-2e4f5a6b7c8d";

/** The `X-Correlation-ID` header every response carries. */
const CORRELATION_HEADERS = {
    "X-Correlation-ID": { $ref: `#/components/headers/${CORRELATION_ID_HEADER_COMPONENT}` },
};

/** Codes listed per status of one operation; the first one is shown as the example. */
export type ErrorCodes = Partial<Record<ErrorStatus, readonly [string, ...string[]]>>;

/**
 * Error responses of one operation, each with the standard {@link SCHEMAS.ApiError} body, the
 * codes this operation can return, and an example built from the first code.
 */
export function errorResponses(codes: ErrorCodes): Record<string, ResponseConfig> {
    const responses: Record<string, ResponseConfig> = {};

    for (const [statusText, statusCodes] of Object.entries(codes)) {
        if (!statusCodes) continue;
        const status = Number(statusText) as ErrorStatus;
        const [firstCode] = statusCodes;
        const example: ApiErrorBody = {
            error: {
                code: firstCode,
                message: "See `code` for the reason.",
                correlationId: EXAMPLE_CORRELATION_ID,
            },
        };

        responses[statusText] = {
            description: `${ERROR_DESCRIPTIONS[status]} Codes: ${statusCodes.map((code) => `\`${code}\``).join(", ")}.`,
            headers: {
                ...CORRELATION_HEADERS,
                ...(status === 429 && {
                    "Retry-After": { $ref: `#/components/headers/${RETRY_AFTER_HEADER_COMPONENT}` },
                }),
            },
            content: { "application/json": { schema: SCHEMAS.ApiError, example } },
        };
    }

    return responses;
}

/** A JSON success response with the correlation header and an example. */
export function jsonResponse(
    description: string,
    schema: ZodType,
    example: unknown,
): ResponseConfig {
    return {
        description,
        headers: CORRELATION_HEADERS,
        content: { "application/json": { schema, example } },
    };
}

/** A success response without a body (e.g. 204). */
export function emptyResponse(description: string): ResponseConfig {
    return { description, headers: CORRELATION_HEADERS };
}

/** Body of a JSON request, required. */
export function jsonBody(schema: ZodType, example: unknown) {
    return { required: true, content: { "application/json": { schema, example } } };
}
