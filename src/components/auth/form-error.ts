import { ApiError } from "@/lib/api-client";
import type { FieldErrors } from "@/lib/errors";

/** What a form shows after a failed submission; `code` is translated by the form. */
export type FormErrorState = {
    code: string;
    /** Only for unexpected failures, where a support reference helps. */
    correlationId?: string;
    fieldErrors?: FieldErrors;
};

/** Turns a rejected API call into displayable form state. */
export function toFormError(error: unknown): FormErrorState {
    if (!(error instanceof ApiError)) return { code: "UNEXPECTED" };

    const isExpected =
        error.status > 0 && error.status < 500 && error.code !== "UNEXPECTED_RESPONSE";
    return {
        code: isExpected || error.status === 0 ? error.code : "UNEXPECTED",
        ...(!isExpected && error.correlationId && { correlationId: error.correlationId }),
        ...(error.fieldErrors && { fieldErrors: error.fieldErrors }),
    };
}
