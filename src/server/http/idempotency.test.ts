// @vitest-environment node
import { ValidationError } from "@/lib/errors";

import { requireIdempotencyKey } from "./idempotency";

/** A payment request carrying `key`, or no Idempotency-Key header at all for null. */
const withKey = (key: string | null): Request =>
    new Request("http://localhost:3000/api/v1/orders/x/payments", {
        method: "POST",
        headers: key === null ? {} : { "Idempotency-Key": key },
    });

describe("requireIdempotencyKey", () => {
    it("returns a valid key", () => {
        expect(requireIdempotencyKey(withKey("6f1c2b8e-1d2c-4a8b-9c3d-2e4f5a6b7c8d"))).toBe(
            "6f1c2b8e-1d2c-4a8b-9c3d-2e4f5a6b7c8d",
        );
    });

    it.each([null, "", "short", "bad key with spaces"])("rejects %o", (key) => {
        try {
            requireIdempotencyKey(withKey(key));
            expect.unreachable();
        } catch (error) {
            expect(error).toBeInstanceOf(ValidationError);
            expect((error as ValidationError).fieldErrors).toHaveProperty(["Idempotency-Key"]);
        }
    });
});
