import { z } from "zod";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Issue message (an i18n key) when `to` comes before `from`. */
export const DATE_RANGE_INVALID = "dateRangeInvalid";

const dateTimeSchema = z.iso.datetime({ offset: true }).transform((value) => new Date(value));

/** Start of a range: a full ISO date-time, or a calendar date meaning 00:00 of that day (UTC). */
export const rangeStartSchema = z.union([
    dateTimeSchema,
    z.iso.date().transform((value) => new Date(value)),
]);

/**
 * End of a range: a full ISO date-time, or a calendar date meaning the last millisecond of that
 * day (UTC), so `to=2026-12-31` still includes everything created on the 31st.
 */
export const rangeEndSchema = z.union([
    dateTimeSchema,
    z.iso.date().transform((value) => new Date(Date.parse(value) + DAY_MS - 1)),
]);

/** Optional `from`/`to` query fields shared by every list filtered by creation date. */
export const dateRangeShape = {
    from: rangeStartSchema.optional(),
    to: rangeEndSchema.optional(),
};

/** True unless both bounds are set and `to` comes before `from`. */
export function isDateRangeOrdered({ from, to }: { from?: Date; to?: Date }): boolean {
    return !from || !to || from <= to;
}

/** `refine` options that report a reversed range on the `to` field. */
export const DATE_RANGE_ISSUE = { path: ["to"], message: DATE_RANGE_INVALID };
