// @vitest-environment node
import { z } from "zod";

import {
    DATE_RANGE_INVALID,
    DATE_RANGE_ISSUE,
    dateRangeShape,
    isDateRangeOrdered,
    rangeEndSchema,
    rangeStartSchema,
} from "./date-range";

describe("rangeStartSchema", () => {
    it("reads a calendar date as the start of that day (UTC)", () => {
        expect(rangeStartSchema.parse("2026-12-31")).toEqual(new Date("2026-12-31T00:00:00.000Z"));
    });

    it("keeps a full date-time as given", () => {
        expect(rangeStartSchema.parse("2026-12-31T10:00:00-03:00")).toEqual(
            new Date("2026-12-31T13:00:00.000Z"),
        );
    });

    it.each(["yesterday", "2026-13-01", "31/12/2026"])("rejects %s", (value) => {
        expect(rangeStartSchema.safeParse(value).success).toBe(false);
    });
});

describe("rangeEndSchema", () => {
    it("reads a calendar date as the last millisecond of that day (UTC)", () => {
        expect(rangeEndSchema.parse("2026-12-31")).toEqual(new Date("2026-12-31T23:59:59.999Z"));
    });

    it("keeps a full date-time as given", () => {
        expect(rangeEndSchema.parse("2026-12-31T12:00:00.000Z")).toEqual(
            new Date("2026-12-31T12:00:00.000Z"),
        );
    });
});

describe("isDateRangeOrdered", () => {
    const day = new Date("2026-12-30T00:00:00.000Z");
    const later = new Date("2026-12-31T00:00:00.000Z");

    it("accepts missing bounds, equal bounds and an ordered range", () => {
        expect(isDateRangeOrdered({})).toBe(true);
        expect(isDateRangeOrdered({ from: day })).toBe(true);
        expect(isDateRangeOrdered({ to: day })).toBe(true);
        expect(isDateRangeOrdered({ from: day, to: day })).toBe(true);
        expect(isDateRangeOrdered({ from: day, to: later })).toBe(true);
    });

    it("rejects a reversed range", () => {
        expect(isDateRangeOrdered({ from: later, to: day })).toBe(false);
    });
});

describe("dateRangeShape", () => {
    const schema = z.object(dateRangeShape).refine(isDateRangeOrdered, DATE_RANGE_ISSUE);

    it("accepts the same calendar day as both bounds", () => {
        expect(schema.parse({ from: "2026-12-31", to: "2026-12-31" })).toEqual({
            from: new Date("2026-12-31T00:00:00.000Z"),
            to: new Date("2026-12-31T23:59:59.999Z"),
        });
    });

    it("reports a reversed range on `to`", () => {
        const result = schema.safeParse({ from: "2026-12-31", to: "2026-12-30" });
        expect(result.error?.issues[0]).toMatchObject({
            path: ["to"],
            message: DATE_RANGE_INVALID,
        });
    });
});
