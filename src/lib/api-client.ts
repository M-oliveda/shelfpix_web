import type { FieldErrors } from "@/lib/errors";

/** A failed `/api/v1` call, carrying the error body's stable `code` (MASTERPLAN §7). */
export class ApiError extends Error {
    override name = "ApiError";
    readonly status: number;
    readonly code: string;
    readonly correlationId: string | undefined;
    readonly fieldErrors: FieldErrors | undefined;
    /** The error body's `details`, e.g. `productIds` of a `PRODUCT_UNAVAILABLE` 422. */
    readonly details: Record<string, unknown> | undefined;

    constructor(
        status: number,
        code: string,
        options: {
            correlationId?: string;
            fieldErrors?: FieldErrors;
            details?: Record<string, unknown>;
        } = {},
    ) {
        super(`API request failed with ${status} ${code}`);
        this.status = status;
        this.code = code;
        this.correlationId = options.correlationId;
        this.fieldErrors = options.fieldErrors;
        this.details = options.details;
    }
}

export type ApiRequestOptions = {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    /** Sent as JSON. */
    body?: unknown;
    headers?: Record<string, string>;
};

type ErrorPayload = {
    error?: {
        code?: unknown;
        correlationId?: unknown;
        details?: { fieldErrors?: FieldErrors } & Record<string, unknown>;
    };
};

/**
 * Same-origin JSON call to the API from Client Components. Resolves with the parsed body (or
 * `undefined` for 204) and rejects with {@link ApiError}: the server's code for API failures,
 * `NETWORK_ERROR` when the request never got an answer, `UNEXPECTED_RESPONSE` for anything else.
 */
export async function apiFetch<T = undefined>(
    path: string,
    { method = "GET", body, headers = {} }: ApiRequestOptions = {},
): Promise<T> {
    let response: Response;
    try {
        response = await fetch(path, {
            method,
            credentials: "same-origin",
            headers: {
                Accept: "application/json",
                ...(body !== undefined && { "Content-Type": "application/json" }),
                ...headers,
            },
            ...(body !== undefined && { body: JSON.stringify(body) }),
        });
    } catch {
        throw new ApiError(0, "NETWORK_ERROR");
    }

    if (response.status === 204) return undefined as T;

    const payload: unknown = await response.json().catch(() => undefined);

    if (response.ok) return payload as T;

    const error = (payload as ErrorPayload | undefined)?.error;
    throw new ApiError(
        response.status,
        typeof error?.code === "string" ? error.code : "UNEXPECTED_RESPONSE",
        {
            correlationId:
                typeof error?.correlationId === "string" ? error.correlationId : undefined,
            fieldErrors: error?.details?.fieldErrors,
            details: error?.details,
        },
    );
}
