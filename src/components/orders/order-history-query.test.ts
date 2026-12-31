// @vitest-environment node
import { hasOrderFilters, orderHistoryHref, readOrderHistoryQuery } from "./order-history-query";

const EMPTY = { status: "", from: "", to: "" };

describe("readOrderHistoryQuery", () => {
    it("parses the filters and fixes the page size", () => {
        expect(
            readOrderHistoryQuery({
                status: "PAID",
                from: "2026-12-01",
                to: "2026-12-31",
                page: "2",
                pageSize: "50",
            }),
        ).toEqual({
            query: {
                status: "PAID",
                from: new Date("2026-12-01T00:00:00.000Z"),
                to: new Date("2026-12-31T23:59:59.999Z"),
                page: 2,
                pageSize: 10,
            },
            values: { status: "PAID", from: "2026-12-01", to: "2026-12-31" },
            error: null,
        });
    });

    it("treats empty form fields as unset", () => {
        expect(readOrderHistoryQuery({ status: "", from: "", to: "" })).toEqual({
            query: { page: 1, pageSize: 10 },
            values: EMPTY,
            error: null,
        });
    });

    it("drops a reversed range and reports it", () => {
        const result = readOrderHistoryQuery({ from: "2026-12-31", to: "2026-12-01" });

        expect(result.query).toEqual({ page: 1, pageSize: 10 });
        expect(result.values).toEqual({ status: "", from: "2026-12-31", to: "2026-12-01" });
        expect(result.error).toBe("dateRangeInvalid");
    });

    it("drops hand-edited values and reports them", () => {
        const result = readOrderHistoryQuery({ status: "LOST", page: "abc" });

        expect(result.query).toEqual({ page: 1, pageSize: 10 });
        expect(result.error).toBe("filtersInvalid");
    });
});

describe("hasOrderFilters", () => {
    it("is true when any field is set", () => {
        expect(hasOrderFilters(EMPTY)).toBe(false);
        expect(hasOrderFilters({ ...EMPTY, to: "2026-12-31" })).toBe(true);
    });
});

describe("orderHistoryHref", () => {
    it("keeps set filters and omits page 1", () => {
        expect(orderHistoryHref(1, EMPTY)).toEqual({ pathname: "/orders", query: {} });
        expect(orderHistoryHref(3, { ...EMPTY, status: "PAID" })).toEqual({
            pathname: "/orders",
            query: { status: "PAID", page: "3" },
        });
    });
});
