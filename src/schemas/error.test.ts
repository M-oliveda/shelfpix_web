// @vitest-environment node
import { apiErrorSchema } from "./error";

describe("apiErrorSchema", () => {
    it("accepts an error with details", () => {
        const body = {
            error: {
                code: "PAYMENT_INVALID_TRANSITION",
                message: "Payment cannot transition from APPROVED to DECLINED.",
                details: { from: "APPROVED", to: "DECLINED" },
                correlationId: "4f1c2b8e-1d2c-4a8b-9c3d-2e4f5a6b7c8d",
            },
        };
        expect(apiErrorSchema.parse(body)).toEqual(body);
    });

    it("accepts an error without details", () => {
        const body = { error: { code: "NOT_FOUND", message: "Not found.", correlationId: "c" } };
        expect(apiErrorSchema.safeParse(body).success).toBe(true);
    });

    it.each([
        {},
        { error: { code: "X", message: "m" } },
        { error: { message: "m", correlationId: "c" } },
    ])("rejects %o", (body) => {
        expect(apiErrorSchema.safeParse(body).success).toBe(false);
    });
});
