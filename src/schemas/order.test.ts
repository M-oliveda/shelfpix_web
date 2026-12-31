// @vitest-environment node
import {
    createOrderSchema,
    ORDER_MAX_LINES,
    orderIdSchema,
    orderListQuerySchema,
    paymentEventSchema,
} from "./order";

const PRODUCT_ID = "6f1c2b8e-1d2c-4a8b-9c3d-2e4f5a6b7c8d";

describe("createOrderSchema", () => {
    it("accepts product ids with integer quantities and drops unknown fields", () => {
        const parsed = createOrderSchema.parse({
            items: [{ productId: PRODUCT_ID, quantity: 2, priceCents: 1 }],
            totalCents: 1,
        });
        expect(parsed).toEqual({ items: [{ productId: PRODUCT_ID, quantity: 2 }] });
    });

    it("leaves business rules (empty list, quantity range) to the service", () => {
        expect(createOrderSchema.safeParse({ items: [] }).success).toBe(true);
        expect(
            createOrderSchema.safeParse({ items: [{ productId: PRODUCT_ID, quantity: 99 }] })
                .success,
        ).toBe(true);
    });

    it.each([
        {},
        { items: "nope" },
        { items: [{ productId: "nope", quantity: 1 }] },
        { items: [{ productId: PRODUCT_ID, quantity: 1.5 }] },
        { items: [{ productId: PRODUCT_ID, quantity: "1" }] },
        {
            items: Array.from({ length: ORDER_MAX_LINES + 1 }, () => ({
                productId: PRODUCT_ID,
                quantity: 1,
            })),
        },
    ])("rejects malformed body %#", (body) => {
        expect(createOrderSchema.safeParse(body).success).toBe(false);
    });
});

describe("orderListQuerySchema", () => {
    it("parses status, dates and pagination", () => {
        expect(
            orderListQuerySchema.parse({
                status: "PAID",
                from: "2026-12-01",
                to: "2026-12-30T23:59:59.000Z",
                page: "2",
            }),
        ).toEqual({
            status: "PAID",
            from: new Date("2026-12-01T00:00:00.000Z"),
            to: new Date("2026-12-30T23:59:59.000Z"),
            page: 2,
            pageSize: 10,
        });
    });

    it("rejects an unknown status, a bad date and a reversed range", () => {
        expect(orderListQuerySchema.safeParse({ status: "LOST" }).success).toBe(false);
        expect(orderListQuerySchema.safeParse({ from: "yesterday" }).success).toBe(false);
        const reversed = orderListQuerySchema.safeParse({ from: "2026-12-30", to: "2026-12-01" });
        expect(reversed.error?.issues[0]).toMatchObject({
            path: ["to"],
            message: "dateRangeInvalid",
        });
    });
});

describe("orderIdSchema", () => {
    it("accepts a UUID only", () => {
        expect(orderIdSchema.safeParse(PRODUCT_ID).success).toBe(true);
        expect(orderIdSchema.safeParse("123").success).toBe(false);
    });
});

describe("paymentEventSchema", () => {
    const event = {
        id: PRODUCT_ID,
        fromStatus: "PENDING",
        toStatus: "APPROVED",
        source: "SIMULATION",
        createdAt: "2026-12-30T15:04:00.000Z",
    };

    it("accepts a known status change and a creation event", () => {
        expect(paymentEventSchema.safeParse(event).success).toBe(true);
        expect(paymentEventSchema.safeParse({ ...event, fromStatus: null }).success).toBe(true);
    });

    it.each([
        ["status", { toStatus: "PAID" }],
        ["source", { source: "BROWSER" }],
    ])("rejects an unknown %s", (_label, override) => {
        expect(paymentEventSchema.safeParse({ ...event, ...override }).success).toBe(false);
    });
});
