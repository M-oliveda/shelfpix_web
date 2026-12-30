import "server-only";

import { ValidationError } from "@/lib/errors";
import { IDEMPOTENCY_KEY_HEADER, idempotencyKeySchema } from "@/schemas/payment";

/**
 * The request's `Idempotency-Key` (MASTERPLAN §5.2): required on payment creation, 8–128 URL-safe
 * characters. A missing or malformed key is a 400 on that header; its value is never echoed.
 */
export function requireIdempotencyKey(request: Request): string {
    const result = idempotencyKeySchema.safeParse(request.headers.get(IDEMPOTENCY_KEY_HEADER));
    if (!result.success) {
        throw new ValidationError({
            [IDEMPOTENCY_KEY_HEADER]: [
                "Send an Idempotency-Key header of 8–128 letters, digits, '-' or '_'.",
            ],
        });
    }
    return result.data;
}
