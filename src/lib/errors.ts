/** Validation messages keyed by field name (e.g. Zod `flatten().fieldErrors`). */
export type FieldErrors = Partial<Record<string, string[]>>;

/**
 * Base class of every expected, client-facing failure. `code` is the stable identifier the API
 * returns and the UI translates; the HTTP status is chosen in one place only, `server/http`
 * (MASTERPLAN §7). `message` is English and meant for direct API consumers.
 */
export abstract class DomainError extends Error {
    // Each subclass sets `name` explicitly: minifiers rename classes, so `constructor.name` is unreliable.
    readonly code: string;

    protected constructor(code: string, message: string) {
        super(message);
        this.code = code;
    }
}

/** Request input failed schema validation. Carries messages per field, never the input itself. */
export class ValidationError extends DomainError {
    override name: string = "ValidationError";

    readonly fieldErrors: FieldErrors;

    constructor(fieldErrors: FieldErrors) {
        super("VALIDATION_FAILED", `Validation failed: ${Object.keys(fieldErrors).join(", ")}`);
        this.fieldErrors = fieldErrors;
    }
}

/** The request body is not parseable JSON. */
export class MalformedJsonError extends DomainError {
    override name: string = "MalformedJsonError";

    constructor() {
        super("INVALID_JSON", "Request body is not valid JSON.");
    }
}

/** The request body exceeds the accepted size. */
export class PayloadTooLargeError extends DomainError {
    override name: string = "PayloadTooLargeError";

    readonly limitBytes: number;

    constructor(limitBytes: number) {
        super("PAYLOAD_TOO_LARGE", `Request body exceeds ${limitBytes} bytes.`);
        this.limitBytes = limitBytes;
    }
}

/** The request `Content-Type` is not one the endpoint accepts. */
export class UnsupportedMediaTypeError extends DomainError {
    override name: string = "UnsupportedMediaTypeError";

    constructor() {
        super("UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json.");
    }
}

/** No valid session (or other credentials) accompanies the request. */
export class UnauthorizedError extends DomainError {
    override name: string = "UnauthorizedError";

    constructor(code = "UNAUTHENTICATED", message = "Authentication is required.") {
        super(code, message);
    }
}

/** Sign-in failed. Deliberately says nothing about which of email or password was wrong. */
export class InvalidCredentialsError extends UnauthorizedError {
    override name: string = "InvalidCredentialsError";

    constructor() {
        super("INVALID_CREDENTIALS", "Email or password is incorrect.");
    }
}

/** Authenticated, but not allowed: wrong role, not the owner, or a disallowed `Origin`. */
export class ForbiddenError extends DomainError {
    override name: string = "ForbiddenError";

    constructor(code = "FORBIDDEN", message = "You are not allowed to perform this action.") {
        super(code, message);
    }
}

/** The resource does not exist, or must look as if it does not. */
export class NotFoundError extends DomainError {
    override name: string = "NotFoundError";

    constructor(code = "NOT_FOUND", message = "Resource not found.") {
        super(code, message);
    }
}

/** The request conflicts with current state (e.g. email already registered). */
export class ConflictError extends DomainError {
    override name: string = "ConflictError";

    constructor(code: string, message: string) {
        super(code, message);
    }
}

/**
 * The request is well formed but breaks a business rule (MASTERPLAN §7, 422): an empty order, a
 * quantity out of range, or a product that cannot be sold. `details` carries ids only.
 */
export class UnprocessableError extends DomainError {
    override name: string = "UnprocessableError";

    readonly details: Record<string, unknown> | undefined;

    constructor(code: string, message: string, details?: Record<string, unknown>) {
        super(code, message);
        this.details = details;
    }
}

/** A client exceeded its request allowance; `retryAfterSeconds` feeds the `Retry-After` header. */
export class RateLimitError extends DomainError {
    override name: string = "RateLimitError";

    readonly retryAfterSeconds: number;

    constructor(retryAfterSeconds: number) {
        super("RATE_LIMITED", `Rate limit exceeded, retry after ${retryAfterSeconds}s`);
        this.retryAfterSeconds = retryAfterSeconds;
    }
}
