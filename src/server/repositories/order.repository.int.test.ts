import { getDb } from "@/server/db";
import {
    createOrder as insertOrder,
    createPayment,
    createProduct,
    createUser,
} from "@/test/factories";

import {
    createOrder,
    findOrderById,
    listOrdersByUser,
    lockOrderForUpdate,
    updateOrderStatus,
} from "./order.repository";
import { createPaymentEvent } from "./payment.repository";

const firstPage = { page: 1, pageSize: 10 };

describe("createOrder / findOrderById", () => {
    it("creates an order with frozen item prices and reads it back with products", async () => {
        const user = await createUser();
        const book = await createProduct({ priceCents: 2990, title: "Frozen" });

        const order = await createOrder(getDb(), {
            userId: user.id,
            totalCents: 2990,
            items: [{ productId: book.id, unitPriceCents: 2990, quantity: 1 }],
        });
        await getDb().product.update({ where: { id: book.id }, data: { priceCents: 9990 } });

        const found = await findOrderById(getDb(), order.id);
        expect(found).toMatchObject({
            userId: user.id,
            status: "PENDING_PAYMENT",
            totalCents: 2990,
            items: [
                {
                    productId: book.id,
                    unitPriceCents: 2990,
                    quantity: 1,
                    product: { title: "Frozen", slug: book.slug },
                },
            ],
            payments: [],
        });
    });

    it("includes payments (newest first) with their events (oldest first)", async () => {
        const user = await createUser();
        const order = await insertOrder(user.id, [await createProduct()]);
        const older = await createPayment(order);
        const newer = await createPayment(order);
        await createPaymentEvent(getDb(), {
            paymentId: newer.id,
            fromStatus: null,
            toStatus: "PENDING",
            source: "GATEWAY",
        });
        await createPaymentEvent(getDb(), {
            paymentId: newer.id,
            fromStatus: "PENDING",
            toStatus: "APPROVED",
            source: "SIMULATION",
        });

        const found = await findOrderById(getDb(), order.id);

        expect(found?.payments.map((payment) => payment.id)).toEqual([newer.id, older.id]);
        expect(found?.payments[0]?.events.map((event) => event.toStatus)).toEqual([
            "PENDING",
            "APPROVED",
        ]);
    });

    it("returns null for an unknown order", async () => {
        await expect(
            findOrderById(getDb(), "00000000-0000-7000-8000-000000000000"),
        ).resolves.toBeNull();
    });

    it("rolls back the whole order when an item is invalid", async () => {
        const user = await createUser();
        const book = await createProduct();

        await expect(
            createOrder(getDb(), {
                userId: user.id,
                totalCents: 100,
                items: [{ productId: book.id, unitPriceCents: 100, quantity: 0 }],
            }),
        ).rejects.toThrow();
        expect(await getDb().order.count()).toBe(0);
    });
});

describe("listOrdersByUser", () => {
    it("lists only the user's orders, newest first, with item counts", async () => {
        const user = await createUser();
        const other = await createUser();
        const book = await createProduct();
        const books = [book, await createProduct()];
        const first = await insertOrder(user.id, books);
        const second = await insertOrder(user.id, [book]);
        await insertOrder(other.id, books);

        const { items, total } = await listOrdersByUser(getDb(), user.id, firstPage);

        expect(total).toBe(2);
        expect(items.map((order) => [order.id, order._count.items])).toEqual([
            [second.id, 1],
            [first.id, 2],
        ]);
    });

    it("filters by status and inclusive date range", async () => {
        const user = await createUser();
        const book = await createProduct();
        const paid = await insertOrder(user.id, [book], "PAID");
        await insertOrder(user.id, [book], "PENDING_PAYMENT");
        await getDb().order.update({
            where: { id: paid.id },
            data: { createdAt: new Date("2026-12-15T12:00:00Z") },
        });

        const byStatus = await listOrdersByUser(getDb(), user.id, { ...firstPage, status: "PAID" });
        const inRange = await listOrdersByUser(getDb(), user.id, {
            ...firstPage,
            from: new Date("2026-12-15T12:00:00Z"),
            to: new Date("2026-12-15T12:00:00Z"),
        });
        const beforeRange = await listOrdersByUser(getDb(), user.id, {
            ...firstPage,
            to: new Date("2026-12-01T00:00:00Z"),
        });

        expect(byStatus.items.map((order) => order.id)).toEqual([paid.id]);
        expect(inRange.items.map((order) => order.id)).toEqual([paid.id]);
        expect(beforeRange.total).toBe(0);
    });
});

describe("updateOrderStatus", () => {
    it("sets the order status", async () => {
        const user = await createUser();
        const order = await insertOrder(user.id, [await createProduct()]);

        await expect(updateOrderStatus(getDb(), order.id, "PAID")).resolves.toEqual({
            id: order.id,
            status: "PAID",
        });
    });
});

describe("lockOrderForUpdate", () => {
    it("returns the order's payment columns inside a transaction", async () => {
        const user = await createUser();
        const order = await insertOrder(user.id, [await createProduct({ priceCents: 3100 })]);

        const locked = await getDb().$transaction((tx) => lockOrderForUpdate(tx, order.id));

        expect(locked).toEqual({
            id: order.id,
            userId: user.id,
            status: "PENDING_PAYMENT",
            totalCents: 3100,
        });
    });

    it("returns null for an unknown order", async () => {
        await expect(
            getDb().$transaction((tx) =>
                lockOrderForUpdate(tx, "00000000-0000-7000-8000-000000000000"),
            ),
        ).resolves.toBeNull();
    });

    it("makes a second transaction wait until the first one ends", async () => {
        const user = await createUser();
        const order = await insertOrder(user.id, [await createProduct()]);
        const steps: string[] = [];
        const held = Promise.withResolvers<void>();
        const firstHasLock = Promise.withResolvers<void>();

        const first = getDb().$transaction(async (tx) => {
            await lockOrderForUpdate(tx, order.id);
            steps.push("first locked");
            firstHasLock.resolve();
            await held.promise;
            steps.push("first done");
        });
        await firstHasLock.promise;
        const second = getDb().$transaction(async (tx) => {
            await lockOrderForUpdate(tx, order.id);
            steps.push("second locked");
        });
        await new Promise((resolve) => setTimeout(resolve, 100));
        held.resolve();
        await Promise.all([first, second]);

        expect(steps).toEqual(["first locked", "first done", "second locked"]);
    });
});
