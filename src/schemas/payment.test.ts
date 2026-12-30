// @vitest-environment node
import { idempotencyKeySchema, paymentIdSchema, simulatePaymentSchema } from "./payment";

describe("simulatePaymentSchema", () => {
    it.each(["approve", "decline", "expire", "cancel"])("accepts %s", (outcome) => {
        expect(simulatePaymentSchema.parse({ outcome, extra: 1 })).toEqual({ outcome });
    });

    it.each(["refund", "APPROVE", "", null])("rejects %o", (outcome) => {
        expect(simulatePaymentSchema.safeParse({ outcome }).success).toBe(false);
    });

    it("requires an outcome", () => {
        expect(simulatePaymentSchema.safeParse({}).success).toBe(false);
    });
});

describe("idempotencyKeySchema", () => {
    it.each(["6f1c2b8e-1d2c-4a8b-9c3d-2e4f5a6b7c8d", "abc_DEF-12", "x".repeat(128)])(
        "accepts %s",
        (key) => {
            expect(idempotencyKeySchema.safeParse(key).success).toBe(true);
        },
    );

    it.each(["short", "x".repeat(129), "has spaces in it", "semi;colon;key"])(
        "rejects %s",
        (key) => {
            expect(idempotencyKeySchema.safeParse(key).success).toBe(false);
        },
    );
});

describe("paymentIdSchema", () => {
    it("requires a UUID", () => {
        expect(paymentIdSchema.safeParse("6f1c2b8e-1d2c-4a8b-9c3d-2e4f5a6b7c8d").success).toBe(
            true,
        );
        expect(paymentIdSchema.safeParse("pay_1").success).toBe(false);
    });
});
