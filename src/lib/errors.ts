/** Validation messages keyed by field name (e.g. Zod `flatten().fieldErrors`). */
export type FieldErrors = Partial<Record<string, string[]>>;

/** Request input failed schema validation. Carries messages per field, never the input itself. */
export class ValidationError extends Error {
    readonly fieldErrors: FieldErrors;

    constructor(fieldErrors: FieldErrors) {
        super(`Validation failed: ${Object.keys(fieldErrors).join(", ")}`);
        this.name = "ValidationError";
        this.fieldErrors = fieldErrors;
    }
}

/** A client exceeded its request allowance; `retryAfterSeconds` feeds the `Retry-After` header. */
export class RateLimitError extends Error {
    readonly retryAfterSeconds: number;

    constructor(retryAfterSeconds: number) {
        super(`Rate limit exceeded, retry after ${retryAfterSeconds}s`);
        this.name = "RateLimitError";
        this.retryAfterSeconds = retryAfterSeconds;
    }
}
