import {
    EMPTY_TRANSACTION_FILTERS,
    hasTransactionFilters,
    readTransactionFilters,
    transactionSearch,
    transactionsApiPath,
    transactionsQueryKey,
} from "./transaction-query";

const params = (search: string) => new URLSearchParams(search);

describe("readTransactionFilters", () => {
    it("reads every filter and the page from the URL", () => {
        expect(
            readTransactionFilters(
                params("status=APPROVED&from=2026-12-01&to=2026-12-31&email=%20ana%20&page=3"),
            ),
        ).toEqual({
            values: { status: "APPROVED", from: "2026-12-01", to: "2026-12-31", email: "ana" },
            page: 3,
        });
    });

    it("drops hand-edited values one by one and falls back to page 1", () => {
        expect(
            readTransactionFilters(params("status=PAID&from=yesterday&email=bob&page=0")),
        ).toEqual({ values: { ...EMPTY_TRANSACTION_FILTERS, email: "bob" }, page: 1 });
        expect(readTransactionFilters(params("page=abc")).page).toBe(1);
        expect(readTransactionFilters(params("page=1001")).page).toBe(1);
    });

    it("drops the end of a reversed range", () => {
        expect(readTransactionFilters(params("from=2026-12-31&to=2026-12-01")).values).toEqual({
            ...EMPTY_TRANSACTION_FILTERS,
            from: "2026-12-31",
        });
    });
});

describe("transactionSearch", () => {
    it("keeps non-empty, trimmed filters and pages after the first", () => {
        expect(transactionSearch(EMPTY_TRANSACTION_FILTERS, 1)).toEqual({});
        expect(
            transactionSearch({ ...EMPTY_TRANSACTION_FILTERS, email: " ana ", status: "" }, 2),
        ).toEqual({ email: "ana", page: "2" });
    });
});

describe("transactionsApiPath", () => {
    it("builds the API URL with the search as query string", () => {
        expect(transactionsApiPath({})).toBe("/api/v1/admin/transactions");
        expect(transactionsApiPath({ status: "APPROVED", email: "a@b" })).toBe(
            "/api/v1/admin/transactions?status=APPROVED&email=a%40b",
        );
    });
});

describe("transactionsQueryKey", () => {
    it("shares one prefix across searches", () => {
        expect(transactionsQueryKey()).toEqual(["admin-transactions"]);
        expect(transactionsQueryKey({ page: "2" })).toEqual(["admin-transactions", { page: "2" }]);
    });
});

describe("hasTransactionFilters", () => {
    it("is true when any field is set", () => {
        expect(hasTransactionFilters(EMPTY_TRANSACTION_FILTERS)).toBe(false);
        expect(hasTransactionFilters({ ...EMPTY_TRANSACTION_FILTERS, status: "REFUNDED" })).toBe(
            true,
        );
    });
});
