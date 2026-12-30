// @vitest-environment node
import { API_ERROR_MESSAGES, apiErrorMessage, UNEXPECTED_ERROR_MESSAGE } from "@/config/auth";
import { ApiError } from "@/lib/api-client";

import { toFormError } from "./form-error";

describe("apiErrorMessage", () => {
    it("translates known codes and falls back for unknown ones", () => {
        expect(apiErrorMessage("EMAIL_TAKEN")).toBe(API_ERROR_MESSAGES.EMAIL_TAKEN);
        expect(apiErrorMessage("SOMETHING_NEW")).toBe(UNEXPECTED_ERROR_MESSAGE);
    });
});

describe("toFormError", () => {
    it("shows the translated message for expected API errors, without a reference", () => {
        expect(
            toFormError(new ApiError(401, "INVALID_CREDENTIALS", { correlationId: "c-1" })),
        ).toEqual({ message: API_ERROR_MESSAGES.INVALID_CREDENTIALS });
    });

    it("passes field errors through", () => {
        expect(
            toFormError(
                new ApiError(400, "VALIDATION_FAILED", { fieldErrors: { email: ["Bad."] } }),
            ),
        ).toEqual({
            message: API_ERROR_MESSAGES.VALIDATION_FAILED,
            fieldErrors: { email: ["Bad."] },
        });
    });

    it("adds the reference for server failures", () => {
        expect(toFormError(new ApiError(500, "INTERNAL_ERROR", { correlationId: "c-2" }))).toEqual({
            message: UNEXPECTED_ERROR_MESSAGE,
            correlationId: "c-2",
        });
    });

    it("explains network failures", () => {
        expect(toFormError(new ApiError(0, "NETWORK_ERROR"))).toEqual({
            message: API_ERROR_MESSAGES.NETWORK_ERROR,
        });
    });

    it("falls back for anything that is not an ApiError", () => {
        expect(toFormError(new Error("boom"))).toEqual({ message: UNEXPECTED_ERROR_MESSAGE });
    });
});
