import { apiErrorMessage } from "@/config/auth";
import { ApiError } from "@/lib/api-client";
import type { FieldErrors } from "@/lib/errors";

/** What a form shows after a failed submission. */
export type FormErrorState = {
    message: string;
    /** Only for unexpected failures, where a support reference helps. */
    correlationId?: string;
    fieldErrors?: FieldErrors;
};

/** Turns a rejected API call into translated, displayable form state. */
export function toFormError(error: unknown): FormErrorState {
    if (!(error instanceof ApiError)) return { message: apiErrorMessage("UNEXPECTED") };

    const isExpected =
        error.status > 0 && error.status < 500 && error.code !== "UNEXPECTED_RESPONSE";
    return {
        message: apiErrorMessage(error.code),
        ...(!isExpected && error.correlationId && { correlationId: error.correlationId }),
        ...(error.fieldErrors && { fieldErrors: error.fieldErrors }),
    };
}
