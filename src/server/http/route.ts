import "server-only";

import { CORRELATION_ID_HEADER, resolveCorrelationId } from "@/lib/correlation-id";
import { getRequestLogger, type Logger } from "@/lib/logger";

import { errorResponse } from "./error-response";

/** Per-request context handed to every `/api/v1` handler. */
export type RouteContext = {
    request: Request;
    correlationId: string;
    logger: Logger;
};

export type RouteHandler<TArgs> = (context: RouteContext, args: TArgs) => Promise<Response>;

/**
 * Wraps a route handler with the cross-cutting concerns of MASTERPLAN §7: a correlation id
 * (accepted or generated, echoed back in `X-Correlation-ID`), a request-scoped logger, and the
 * mapping of thrown errors to the standard error body. Handlers stay thin: parse, authorize,
 * call a service, shape the response.
 */
export function withRoute<TArgs = unknown>(
    handler: RouteHandler<TArgs>,
): (request: Request, args: TArgs) => Promise<Response> {
    return async (request, args) => {
        const correlationId = resolveCorrelationId(request.headers);
        const logger = getRequestLogger(correlationId);

        let response: Response;
        try {
            response = await handler({ request, correlationId, logger }, args);
        } catch (error) {
            response = errorResponse(error, correlationId, logger);
        }

        response.headers.set(CORRELATION_ID_HEADER, correlationId);
        return response;
    };
}
