import { getDb } from "@/server/db";
import {
    createOrder,
    createPayment as insertPayment,
    createProduct,
    createUser,
} from "@/test/factories";

import {
    attachGatewayCharge,
    createPayment,
    createPaymentEvent,
    findPaymentById,
    findPaymentByIdempotencyKey,
    findPaymentByProviderId,
    findPendingPaymentForOrder,
    listTransactions,
    transitionPaymentStatus,
} from "./payment.repository";

const firstPage = { page: 1, pageSize: 10 };

async function pendingOrder(email?: string) {
    const user = await createUser(email ? { email } : {});
    const order = await createOrder(user.id, [await createProduct({ priceCents: 4990 })]);
    return { user, order };
}

describe("createPayment / idempotency", () => {
    it("creates a PENDING Pix payment for the order amount", async () => {
        const { user, order } = await pendingOrder();

        const payment = await createPayment(getDb(), {
            orderId: order.id,
            userId: user.id,
            amountCents: order.totalCents,
            idempotencyKey: "key-1",
        });

        expect(payment).toMatchObject({
            status: "PENDING",
            method: "PIX",
            provider: "JUNTOS_SE_FAZ",
            amountCents: 4990,
            providerPaymentId: null,
            pixCode: null,
        });
    });

    it("rejects a reused key for the same user but allows it for another user", async () => {
        const a = await pendingOrder();
        const b = await pendingOrder();
        const data = {
            orderId: a.order.id,
            userId: a.user.id,
            amountCents: 4990,
            idempotencyKey: "same",
        };
        await createPayment(getDb(), data);

        await expect(createPayment(getDb(), data)).rejects.toMatchObject({ code: "P2002" });
        await expect(
            createPayment(getDb(), { ...data, orderId: b.order.id, userId: b.user.id }),
        ).resolves.toMatchObject({ userId: b.user.id });
    });

    it("finds a payment by user and key", async () => {
        const { user, order } = await pendingOrder();
        const payment = await insertPayment(order, { idempotencyKey: "find-me" });

        await expect(
            findPaymentByIdempotencyKey(getDb(), user.id, "find-me"),
        ).resolves.toMatchObject({ id: payment.id });
        await expect(findPaymentByIdempotencyKey(getDb(), user.id, "other")).resolves.toBeNull();
    });
});

describe("findPaymentById / attachGatewayCharge", () => {
    it("stores the gateway charge and returns the payment with its timeline", async () => {
        const { order } = await pendingOrder();
        const payment = await insertPayment(order);
        await createPaymentEvent(getDb(), {
            paymentId: payment.id,
            fromStatus: null,
            toStatus: "PENDING",
            source: "GATEWAY",
            correlationId: "corr-1",
        });

        await attachGatewayCharge(getDb(), payment.id, {
            providerPaymentId: "jsf_1",
            pixCode: "000201...",
        });

        await expect(findPaymentById(getDb(), payment.id)).resolves.toMatchObject({
            providerPaymentId: "jsf_1",
            pixCode: "000201...",
            status: "PENDING",
            order: { status: "PENDING_PAYMENT" },
            events: [
                {
                    fromStatus: null,
                    toStatus: "PENDING",
                    source: "GATEWAY",
                    correlationId: "corr-1",
                },
            ],
        });
        await expect(
            findPaymentById(getDb(), "00000000-0000-7000-8000-000000000000"),
        ).resolves.toBeNull();
    });
});

describe("findPendingPaymentForOrder", () => {
    it("finds the order's open payment and ignores settled ones", async () => {
        const { order } = await pendingOrder();
        await insertPayment(order, { status: "DECLINED" });

        await expect(findPendingPaymentForOrder(getDb(), order.id)).resolves.toBeNull();

        const pending = await insertPayment(order);
        await expect(findPendingPaymentForOrder(getDb(), order.id)).resolves.toMatchObject({
            id: pending.id,
            status: "PENDING",
        });
    });
});

describe("transitionPaymentStatus", () => {
    it("changes status only while the payment is still in the expected state", async () => {
        const { order } = await pendingOrder();
        const payment = await insertPayment(order);

        const approved = await transitionPaymentStatus(getDb(), {
            id: payment.id,
            from: "PENDING",
            to: "APPROVED",
        });
        const stale = await transitionPaymentStatus(getDb(), {
            id: payment.id,
            from: "PENDING",
            to: "DECLINED",
        });

        expect(approved?.status).toBe("APPROVED");
        expect(stale).toBeNull();
        expect((await findPaymentById(getDb(), payment.id))?.status).toBe("APPROVED");
    });

    it("records a failure reason when given and keeps it otherwise", async () => {
        const { order } = await pendingOrder();
        const payment = await insertPayment(order);

        const failed = await transitionPaymentStatus(getDb(), {
            id: payment.id,
            from: "PENDING",
            to: "FAILED",
            failureReason: "GATEWAY_TIMEOUT",
        });

        expect(failed).toMatchObject({ status: "FAILED", failureReason: "GATEWAY_TIMEOUT" });
    });
});

describe("findPaymentByProviderId", () => {
    it("finds a payment by the gateway's id, or null", async () => {
        const { order } = await pendingOrder();
        const payment = await insertPayment(order, { providerPaymentId: "payments_abc" });

        expect(await findPaymentByProviderId(getDb(), "payments_abc")).toMatchObject({
            id: payment.id,
            orderId: order.id,
            status: "PENDING",
        });
        expect(await findPaymentByProviderId(getDb(), "payments_missing")).toBeNull();
    });
});

describe("listTransactions", () => {
    it("lists payments newest first with order and customer, filtered by status, dates and email", async () => {
        const alice = await pendingOrder("alice@shop.test");
        const bob = await pendingOrder("bob@shop.test");
        const old = await insertPayment(alice.order, { status: "APPROVED" });
        await getDb().payment.update({
            where: { id: old.id },
            data: { createdAt: new Date("2026-12-01T10:00:00Z") },
        });
        const recent = await insertPayment(bob.order);

        const all = await listTransactions(getDb(), firstPage);
        const approved = await listTransactions(getDb(), { ...firstPage, status: "APPROVED" });
        const byEmail = await listTransactions(getDb(), { ...firstPage, email: " BOB@ " });
        const byDate = await listTransactions(getDb(), {
            ...firstPage,
            from: new Date("2026-11-30T00:00:00Z"),
            to: new Date("2026-12-02T00:00:00Z"),
        });
        const blankEmail = await listTransactions(getDb(), { ...firstPage, email: "  " });

        expect(all.items.map((item) => item.id)).toEqual([recent.id, old.id]);
        expect(all.items[0]).toMatchObject({
            order: { id: bob.order.id, status: "PENDING_PAYMENT" },
            user: { email: "bob@shop.test" },
        });
        expect(approved.items.map((item) => item.id)).toEqual([old.id]);
        expect(byEmail.items.map((item) => item.id)).toEqual([recent.id]);
        expect(byDate.items.map((item) => item.id)).toEqual([old.id]);
        expect(blankEmail.total).toBe(2);
    });
});
