// @vitest-environment node
import {
    TRANSACTION_EMAIL_MAX_LENGTH,
    transactionFilterFormSchema,
    transactionListQuerySchema,
} from "./admin";

describe("transactionListQuerySchema", () => {
    it("parses status, dates, a trimmed email and pagination", () => {
        expect(
            transactionListQuerySchema.parse({
                status: "APPROVED",
                from: "2026-12-01",
                to: "2026-12-31",
                email: "  ana@  ",
                page: "3",
            }),
        ).toEqual({
            status: "APPROVED",
            from: new Date("2026-12-01T00:00:00.000Z"),
            to: new Date("2026-12-31T23:59:59.999Z"),
            email: "ana@",
            page: 3,
            pageSize: 20,
        });
    });

    it("defaults to the first page of everything", () => {
        expect(transactionListQuerySchema.parse({})).toEqual({ page: 1, pageSize: 20 });
    });

    it.each([
        { status: "PAID" },
        { email: "   " },
        { email: "a".repeat(TRANSACTION_EMAIL_MAX_LENGTH + 1) },
        { pageSize: "101" },
        { from: "2026-12-31", to: "2026-12-30" },
    ])("rejects %o", (query) => {
        expect(transactionListQuerySchema.safeParse(query).success).toBe(false);
    });
});

describe("transactionFilterFormSchema", () => {
    const empty = { status: "", from: "", to: "", email: "" };

    it("accepts an empty form and trims the email", () => {
        expect(transactionFilterFormSchema.parse(empty)).toEqual(empty);
        expect(transactionFilterFormSchema.parse({ ...empty, email: " ana " }).email).toBe("ana");
    });

    it("compares calendar dates and reports a reversed range on `to`", () => {
        expect(
            transactionFilterFormSchema.safeParse({
                ...empty,
                from: "2026-12-31",
                to: "2026-12-31",
            }).success,
        ).toBe(true);
        const reversed = transactionFilterFormSchema.safeParse({
            ...empty,
            from: "2026-12-31",
            to: "2026-12-30",
        });
        expect(reversed.error?.issues[0]).toMatchObject({
            path: ["to"],
            message: "dateRangeInvalid",
        });
    });

    it("rejects an unknown status and an overlong email", () => {
        expect(transactionFilterFormSchema.safeParse({ ...empty, status: "PAID" }).success).toBe(
            false,
        );
        const long = transactionFilterFormSchema.safeParse({
            ...empty,
            email: "a".repeat(TRANSACTION_EMAIL_MAX_LENGTH + 1),
        });
        expect(long.error?.issues[0]?.message).toBe("emailTooLong");
    });
});
