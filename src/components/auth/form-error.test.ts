// @vitest-environment node
import { ApiError } from "@/lib/api-client";

import { toFormError } from "./form-error";

describe("toFormError", () => {
    it("keeps the code of expected API errors, without a reference", () => {
        expect(
            toFormError(new ApiError(401, "INVALID_CREDENTIALS", { correlationId: "c-1" })),
        ).toEqual({ code: "INVALID_CREDENTIALS" });
    });

    it("passes field errors through", () => {
        expect(
            toFormError(
                new ApiError(400, "VALIDATION_FAILED", {
                    fieldErrors: { email: ["emailInvalid"] },
                }),
            ),
        ).toEqual({ code: "VALIDATION_FAILED", fieldErrors: { email: ["emailInvalid"] } });
    });

    it("reports server failures as unexpected, with the reference", () => {
        expect(toFormError(new ApiError(500, "INTERNAL_ERROR", { correlationId: "c-2" }))).toEqual({
            code: "UNEXPECTED",
            correlationId: "c-2",
        });
    });

    it("treats an unreadable response as unexpected", () => {
        expect(toFormError(new ApiError(404, "UNEXPECTED_RESPONSE"))).toEqual({
            code: "UNEXPECTED",
        });
    });

    it("explains network failures", () => {
        expect(toFormError(new ApiError(0, "NETWORK_ERROR"))).toEqual({ code: "NETWORK_ERROR" });
    });

    it("falls back for anything that is not an ApiError", () => {
        expect(toFormError(new Error("boom"))).toEqual({ code: "UNEXPECTED" });
    });
});
