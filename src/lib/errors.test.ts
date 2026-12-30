// @vitest-environment node
import {
    ConflictError,
    DomainError,
    ForbiddenError,
    InvalidCredentialsError,
    MalformedJsonError,
    NotFoundError,
    PayloadTooLargeError,
    RateLimitError,
    UnauthorizedError,
    UnprocessableError,
    UnsupportedMediaTypeError,
    ValidationError,
} from "./errors";

describe("ValidationError", () => {
    it("carries field errors and names the fields, not their values", () => {
        const error = new ValidationError({ email: ["Enter a valid email address."] });

        expect(error).toBeInstanceOf(DomainError);
        expect(error).toBeInstanceOf(Error);
        expect(error.name).toBe("ValidationError");
        expect(error.code).toBe("VALIDATION_FAILED");
        expect(error.fieldErrors.email).toEqual(["Enter a valid email address."]);
        expect(error.message).toBe("Validation failed: email");
    });
});

describe("RateLimitError", () => {
    it("carries the retry delay in seconds", () => {
        const error = new RateLimitError(42);

        expect(error).toBeInstanceOf(Error);
        expect(error.name).toBe("RateLimitError");
        expect(error.code).toBe("RATE_LIMITED");
        expect(error.retryAfterSeconds).toBe(42);
    });
});

describe("request errors", () => {
    it("give each failure a stable code and name", () => {
        expect(new MalformedJsonError()).toMatchObject({
            name: "MalformedJsonError",
            code: "INVALID_JSON",
        });
        expect(new PayloadTooLargeError(1024)).toMatchObject({
            name: "PayloadTooLargeError",
            code: "PAYLOAD_TOO_LARGE",
            limitBytes: 1024,
        });
        expect(new UnsupportedMediaTypeError()).toMatchObject({
            name: "UnsupportedMediaTypeError",
            code: "UNSUPPORTED_MEDIA_TYPE",
        });
    });
});

describe("access errors", () => {
    it("default to generic codes", () => {
        expect(new UnauthorizedError()).toMatchObject({ code: "UNAUTHENTICATED" });
        expect(new ForbiddenError()).toMatchObject({ name: "ForbiddenError", code: "FORBIDDEN" });
        expect(new NotFoundError()).toMatchObject({ name: "NotFoundError", code: "NOT_FOUND" });
    });

    it("accept specific codes and messages", () => {
        expect(new ForbiddenError("ORIGIN_NOT_ALLOWED", "Nope.")).toMatchObject({
            code: "ORIGIN_NOT_ALLOWED",
            message: "Nope.",
        });
        expect(new ConflictError("EMAIL_TAKEN", "Taken.")).toMatchObject({
            name: "ConflictError",
            code: "EMAIL_TAKEN",
        });
    });

    it("treat invalid credentials as an unauthorized error that names neither field", () => {
        const error = new InvalidCredentialsError();

        expect(error).toBeInstanceOf(UnauthorizedError);
        expect(error.name).toBe("InvalidCredentialsError");
        expect(error.code).toBe("INVALID_CREDENTIALS");
        expect(error.message).toBe("Email or password is incorrect.");
    });
});

describe("UnprocessableError", () => {
    it("carries a business-rule code and optional details", () => {
        expect(new UnprocessableError("ORDER_EMPTY", "Empty.")).toMatchObject({
            name: "UnprocessableError",
            code: "ORDER_EMPTY",
            details: undefined,
        });
        expect(
            new UnprocessableError("PRODUCT_UNAVAILABLE", "Gone.", { productIds: ["p1"] }),
        ).toMatchObject({ details: { productIds: ["p1"] } });
    });
});
