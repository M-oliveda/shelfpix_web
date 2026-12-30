import "server-only";

import {
    ConflictError,
    DomainError,
    ForbiddenError,
    GatewayError,
    GatewayUnavailableError,
    InvalidTransitionError,
    MalformedJsonError,
    NotFoundError,
    PayloadTooLargeError,
    RateLimitError,
    UnauthorizedError,
    UnprocessableError,
    UnsupportedMediaTypeError,
    ValidationError,
} from "@/lib/errors";
import type { Logger } from "@/lib/logger";

/** Error body of every `/api/v1` failure (MASTERPLAN §7). */
export type ApiErrorBody = {
    error: {
        code: string;
        message: string;
        details?: Record<string, unknown>;
        correlationId: string;
    };
};

type ErrorClass = abstract new (...args: never[]) => DomainError;

/** Domain error → HTTP status. Checked in order, so subclasses resolve through their parent. */
const STATUS_BY_ERROR: ReadonlyArray<readonly [ErrorClass, number]> = [
    [ValidationError, 400],
    [MalformedJsonError, 400],
    [UnauthorizedError, 401],
    [ForbiddenError, 403],
    [NotFoundError, 404],
    [ConflictError, 409],
    [PayloadTooLargeError, 413],
    [UnsupportedMediaTypeError, 415],
    [UnprocessableError, 422],
    [RateLimitError, 429],
    [GatewayError, 502],
    [GatewayUnavailableError, 503],
];

/** HTTP status for a domain error; 500 for anything unmapped. */
export function statusForError(error: unknown): number {
    for (const [ErrorType, status] of STATUS_BY_ERROR) {
        if (error instanceof ErrorType) return status;
    }
    return 500;
}

/**
 * The single place where errors become HTTP responses. Domain errors keep their code and English
 * message; anything else becomes an opaque 500 whose details stay in the log (by error name only,
 * so no request data can leak through an exception message).
 */
export function errorResponse(error: unknown, correlationId: string, logger: Logger): Response {
    const status = statusForError(error);

    if (!(error instanceof DomainError) || status === 500) {
        logger.error("request.failed", {
            status: 500,
            errorName: error instanceof Error ? error.name : typeof error,
        });
        return buildErrorResponse(500, {
            code: "INTERNAL_ERROR",
            message: "An unexpected error occurred.",
            correlationId,
        });
    }

    logger.info("request.rejected", { status, code: error.code });

    const headers = new Headers();
    let details: Record<string, unknown> | undefined;

    if (error instanceof ValidationError) {
        details = { fieldErrors: error.fieldErrors };
    } else if (error instanceof UnprocessableError || error instanceof InvalidTransitionError) {
        details = error.details;
    } else if (error instanceof RateLimitError) {
        headers.set("Retry-After", String(error.retryAfterSeconds));
    }

    return buildErrorResponse(
        status,
        { code: error.code, message: error.message, ...(details && { details }), correlationId },
        headers,
    );
}

function buildErrorResponse(
    status: number,
    body: ApiErrorBody["error"],
    headers: Headers = new Headers(),
): Response {
    headers.set("Cache-Control", "no-store");
    return Response.json({ error: body } satisfies ApiErrorBody, { status, headers });
}
