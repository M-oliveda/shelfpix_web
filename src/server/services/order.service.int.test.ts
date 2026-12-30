import { randomUUID } from "node:crypto";

import { ForbiddenError, UnprocessableError } from "@/lib/errors";
import { getDb } from "@/server/db";
import { createOrder, createProduct, createUser } from "@/test/factories";

import { getOrderForUser, listMyOrders, placeOrder } from "./order.service";

describe("placeOrder", () => {
    it("prices every line from the database and stores a PENDING_PAYMENT order", async () => {
        const user = await createUser();
        const book = await createProduct({ priceCents: 4990 });
        const guide = await createProduct({ priceCents: 1990 });

        const order = await placeOrder(user.id, [
            { productId: book.id, quantity: 2 },
            { productId: guide.id, quantity: 1 },
        ]);

        expect(order).toMatchObject({
            userId: user.id,
            status: "PENDING_PAYMENT",
            totalCents: 11970,
        });
        expect(order.items).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ productId: book.id, unitPriceCents: 4990, quantity: 2 }),
                expect.objectContaining({ productId: guide.id, unitPriceCents: 1990, quantity: 1 }),
            ]),
        );
        expect(order.payments).toEqual([]);
    });

    it("merges duplicate lines", async () => {
        const user = await createUser();
        const book = await createProduct({ priceCents: 1000 });

        const order = await placeOrder(user.id, [
            { productId: book.id, quantity: 1 },
            { productId: book.id, quantity: 2 },
        ]);

        expect(order.items).toHaveLength(1);
        expect(order.items[0]?.quantity).toBe(3);
        expect(order.totalCents).toBe(3000);
    });

    it("rejects an empty order", async () => {
        const user = await createUser();

        await expect(placeOrder(user.id, [])).rejects.toMatchObject({ code: "ORDER_EMPTY" });
    });

    it.each([0, 6, -1])("rejects quantity %i", async (quantity) => {
        const user = await createUser();
        const book = await createProduct();

        const error = await placeOrder(user.id, [{ productId: book.id, quantity }]).catch(
            (caught: unknown) => caught,
        );

        expect(error).toBeInstanceOf(UnprocessableError);
        expect(error).toMatchObject({
            code: "ORDER_INVALID_QUANTITY",
            details: { productIds: [book.id] },
        });
    });

    it("rejects a merged quantity above the limit", async () => {
        const user = await createUser();
        const book = await createProduct();

        await expect(
            placeOrder(user.id, [
                { productId: book.id, quantity: 3 },
                { productId: book.id, quantity: 3 },
            ]),
        ).rejects.toMatchObject({ code: "ORDER_INVALID_QUANTITY" });
    });

    it("names unknown and inactive products and writes nothing", async () => {
        const user = await createUser();
        const active = await createProduct();
        const inactive = await createProduct({ isActive: false });
        const unknown = randomUUID();

        await expect(
            placeOrder(user.id, [
                { productId: active.id, quantity: 1 },
                { productId: inactive.id, quantity: 1 },
                { productId: unknown, quantity: 1 },
            ]),
        ).rejects.toMatchObject({
            code: "PRODUCT_UNAVAILABLE",
            details: { productIds: [inactive.id, unknown] },
        });
        await expect(getDb().order.count()).resolves.toBe(0);
    });
});

describe("listMyOrders", () => {
    it("returns only the customer's orders with page info", async () => {
        const user = await createUser();
        const other = await createUser();
        const book = await createProduct();
        await createOrder(user.id, [book]);
        await createOrder(user.id, [book], "PAID");
        await createOrder(other.id, [book]);

        const page = await listMyOrders(user.id, { status: "PAID", page: 1, pageSize: 10 });

        expect(page.items).toHaveLength(1);
        expect(page.items[0]?.status).toBe("PAID");
        expect(page.pageInfo).toEqual({ page: 1, pageSize: 10, total: 1, totalPages: 1 });
    });
});

describe("getOrderForUser", () => {
    it("returns the order to its owner and to an admin", async () => {
        const owner = await createUser();
        const admin = await createUser({ role: "ADMIN" });
        const order = await createOrder(owner.id, [await createProduct()]);

        await expect(getOrderForUser(order.id, owner)).resolves.toMatchObject({ id: order.id });
        await expect(getOrderForUser(order.id, admin)).resolves.toMatchObject({ id: order.id });
    });

    it("forbids other customers", async () => {
        const order = await createOrder((await createUser()).id, [await createProduct()]);
        const stranger = await createUser();

        await expect(getOrderForUser(order.id, stranger)).rejects.toBeInstanceOf(ForbiddenError);
    });

    it("reports a missing order", async () => {
        const user = await createUser();

        await expect(getOrderForUser(randomUUID(), user)).rejects.toMatchObject({
            code: "ORDER_NOT_FOUND",
        });
    });
});
