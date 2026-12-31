import { z } from "zod";

/**
 * Body of every `/api/v1` failure (MASTERPLAN §7). `code` is stable and translated by the UI;
 * `message` is English, for direct API consumers; `details` carries field errors or transition
 * data; `correlationId` matches the `X-Correlation-ID` response header.
 */
export const apiErrorSchema = z.object({
    error: z.object({
        code: z.string(),
        message: z.string(),
        details: z.record(z.string(), z.unknown()).optional(),
        correlationId: z.string(),
    }),
});

export type ApiErrorBody = z.infer<typeof apiErrorSchema>;
