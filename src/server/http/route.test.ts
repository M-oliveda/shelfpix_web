// @vitest-environment node
import {
    ConflictError,
    ForbiddenError,
    GatewayError,
    GatewayUnavailableError,
    InvalidCredentialsError,
    InvalidTransitionError,
    MalformedJsonError,
    NotFoundError,
    PayloadTooLargeError,
    RateLimitError,
    UnprocessableError,
    UnsupportedMediaTypeError,
    ValidationError,
} from "@/lib/errors";
import { captureLogs } from "@/test/capture-logs";

import { statusForError } from "./error-response";
import { withRoute } from "./route";

vi.mock("@/lib/env", () => ({
    getEnv: () => ({ APP_ENV: "local", LOG_LEVEL: "info" }),
}));

const request = (headers: HeadersInit = {}): Request =>
    new Request("http://localhost:3000/api/v1/test", { headers });

function failingRoute(error: unknown): (request: Request, args: unknown) => Promise<Response> {
    return withRoute(async () => {
        throw error;
    });
}

describe("statusForError", () => {
    it.each([
        [new ValidationError({}), 400],
        [new MalformedJsonError(), 400],
        [new InvalidCredentialsError(), 401],
        [new ForbiddenError(), 403],
        [new NotFoundError(), 404],
        [new ConflictError("EMAIL_TAKEN", "Taken."), 409],
        [new PayloadTooLargeError(10), 413],
        [new UnsupportedMediaTypeError(), 415],
        [new UnprocessableError("ORDER_EMPTY", "Empty."), 422],
        [new RateLimitError(5), 429],
        [new InvalidTransitionError("APPROVED", "DECLINED"), 409],
        [new GatewayError(), 502],
        [new GatewayUnavailableError(), 503],
        [new Error("boom"), 500],
        ["not an error", 500],
    ])("maps %o to %i", (error, status) => {
        expect(statusForError(error)).toBe(status);
    });
});

describe("withRoute", () => {
    it("passes the request, correlation id and logger to the handler and echoes the id", async () => {
        const route = withRoute(async ({ request: received, correlationId, logger }) => {
            expect(received.url).toBe("http://localhost:3000/api/v1/test");
            expect(typeof logger.info).toBe("function");
            return Response.json({ correlationId });
        });

        const response = await route(request({ "X-Correlation-ID": "abc-123" }), undefined);

        expect(response.status).toBe(200);
        expect(response.headers.get("X-Correlation-ID")).toBe("abc-123");
        expect(await response.json()).toEqual({ correlationId: "abc-123" });
    });

    it("forwards the route arguments", async () => {
        const route = withRoute<{ params: Promise<{ id: string }> }>(async (_context, args) =>
            Response.json(await args.params),
        );

        const response = await route(request(), { params: Promise.resolve({ id: "42" }) });

        expect(await response.json()).toEqual({ id: "42" });
    });

    it("turns a validation error into a 400 with field errors", async () => {
        const response = await failingRoute(new ValidationError({ email: ["Invalid."] }))(
            request({ "X-Correlation-ID": "req-1" }),
            undefined,
        );

        expect(response.status).toBe(400);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        expect(await response.json()).toEqual({
            error: {
                code: "VALIDATION_FAILED",
                message: "Validation failed: email",
                details: { fieldErrors: { email: ["Invalid."] } },
                correlationId: "req-1",
            },
        });
    });

    it("adds Retry-After to a 429", async () => {
        const response = await failingRoute(new RateLimitError(30))(request(), undefined);

        expect(response.status).toBe(429);
        expect(response.headers.get("Retry-After")).toBe("30");
        expect((await response.json()).error.code).toBe("RATE_LIMITED");
    });

    it("returns the details of a 422", async () => {
        const error = new UnprocessableError("PRODUCT_UNAVAILABLE", "Unavailable.", {
            productIds: ["p1"],
        });

        const response = await failingRoute(error)(request(), undefined);

        expect(response.status).toBe(422);
        expect((await response.json()).error).toMatchObject({
            code: "PRODUCT_UNAVAILABLE",
            details: { productIds: ["p1"] },
        });
    });

    it("returns both statuses of an invalid payment transition", async () => {
        const response = await failingRoute(new InvalidTransitionError("APPROVED", "DECLINED"))(
            request(),
            {},
        );

        expect(response.status).toBe(409);
        expect((await response.json()).error).toMatchObject({
            code: "PAYMENT_INVALID_TRANSITION",
            message: "Payment cannot transition from APPROVED to DECLINED.",
            details: { from: "APPROVED", to: "DECLINED" },
        });
    });

    it("omits details from a 422 without any", async () => {
        const response = await failingRoute(new UnprocessableError("ORDER_EMPTY", "Empty."))(
            request(),
            undefined,
        );

        expect((await response.json()).error).not.toHaveProperty("details");
    });

    it("keeps the code of other domain errors and logs the rejection", async () => {
        const output = captureLogs();

        const response = await failingRoute(new ConflictError("EMAIL_TAKEN", "Taken."))(
            request(),
            undefined,
        );

        expect(response.status).toBe(409);
        const body = await response.json();
        expect(body.error).toEqual({
            code: "EMAIL_TAKEN",
            message: "Taken.",
            correlationId: expect.any(String),
        });
        expect(response.headers.get("X-Correlation-ID")).toBe(body.error.correlationId);
        expect(output.lines()).toEqual([
            expect.objectContaining({
                message: "request.rejected",
                level: "info",
                status: 409,
                code: "EMAIL_TAKEN",
            }),
        ]);
    });

    it("hides unexpected errors behind an opaque 500 and logs only the error name", async () => {
        const output = captureLogs();

        const response = await failingRoute(new TypeError("secret detail"))(request(), undefined);

        expect(response.status).toBe(500);
        expect((await response.json()).error).toEqual({
            code: "INTERNAL_ERROR",
            message: "An unexpected error occurred.",
            correlationId: expect.any(String),
        });
        expect(output.lines()).toEqual([
            expect.objectContaining({
                message: "request.failed",
                level: "error",
                errorName: "TypeError",
            }),
        ]);
        expect(JSON.stringify(output.lines())).not.toContain("secret detail");
    });

    it("handles thrown values that are not errors", async () => {
        const output = captureLogs();

        const response = await failingRoute("oops")(request(), undefined);

        expect(response.status).toBe(500);
        expect(output.lines()[0]).toMatchObject({ errorName: "string" });
    });
});
