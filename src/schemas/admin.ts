import { z } from "zod";

import { DATE_RANGE_ISSUE, dateRangeShape, isDateRangeOrdered } from "./date-range";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "./order";
import { pageInfoSchema, pageQuerySchema } from "./pagination";

export const TRANSACTIONS_PAGE_SIZE = 20;
export const TRANSACTIONS_MAX_PAGE_SIZE = 100;
/** Longest email search term (RFC 5321 caps a whole address at 254 characters). */
export const TRANSACTION_EMAIL_MAX_LENGTH = 254;

/**
 * Query of `GET /api/v1/admin/transactions`: payment status, creation date range (a calendar-date
 * `to` covers that whole day, UTC), a case-insensitive part of the customer's email, and paging.
 */
export const transactionListQuerySchema = z
    .object({
        status: z.enum(PAYMENT_STATUSES).optional(),
        ...dateRangeShape,
        email: z.string().trim().min(1).max(TRANSACTION_EMAIL_MAX_LENGTH).optional(),
    })
    .extend(pageQuerySchema(TRANSACTIONS_PAGE_SIZE, TRANSACTIONS_MAX_PAGE_SIZE).shape)
    .refine(isDateRangeOrdered, DATE_RANGE_ISSUE);

export type TransactionListQuery = z.output<typeof transactionListQuerySchema>;

/** One payment attempt across all customers, as admins see it. The Pix code is never listed. */
export const transactionSchema = z.object({
    id: z.uuid(),
    status: z.enum(PAYMENT_STATUSES),
    method: z.string(),
    amountCents: z.number().int().positive(),
    failureReason: z.string().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    order: z.object({ id: z.uuid(), status: z.enum(ORDER_STATUSES) }),
    customer: z.object({ id: z.uuid(), name: z.string(), email: z.email() }),
});

export type TransactionDto = z.infer<typeof transactionSchema>;

export const transactionListResponseSchema = z.object({
    items: z.array(transactionSchema),
    pageInfo: pageInfoSchema,
});

export type TransactionListResponse = z.infer<typeof transactionListResponseSchema>;

/**
 * The admin filter form: the same rules as {@link transactionListQuerySchema}, but every field is
 * a string the form can hold, where `""` means "not filtered".
 */
export const transactionFilterFormSchema = z
    .object({
        status: z.union([z.enum(PAYMENT_STATUSES), z.literal("")]),
        from: z.union([z.iso.date(), z.literal("")]),
        to: z.union([z.iso.date(), z.literal("")]),
        email: z.string().trim().max(TRANSACTION_EMAIL_MAX_LENGTH, "emailTooLong"),
    })
    .refine(({ from, to }) => from === "" || to === "" || from <= to, DATE_RANGE_ISSUE);

export type TransactionFilterValues = z.output<typeof transactionFilterFormSchema>;
