import { randomUUID } from "node:crypto";

import { GatewayError, GatewayUnavailableError } from "@/lib/errors";
import { getLogger } from "@/lib/logger";
import { getDb } from "@/server/db";
import { FakePaymentGateway } from "@/server/payments/fake-gateway";
import { createOrder, createPayment, createProduct, createUser } from "@/test/factories";

import {
    getPaymentForUser,
    type PaymentServiceDeps,
    refundPayment,
    simulatePayment,
    startPayment,
} from "./payment.service";

let gateway: FakePaymentGateway;
let deps: PaymentServiceDeps;

beforeEach(() => {
    gateway = new FakePaymentGateway();
    deps = { gateway, correlationId: "corr-test", isSimulationEnabled: true, logger: getLogger() };
});

async function customerOrder(priceCents = 4990) {
    const user = await createUser();
    const order = await createOrder(user.id, [await createProduct({ priceCents })]);
    return { user, order };
}

const orderStatus = async (id: string) =>
    (await getDb().order.findUniqueOrThrow({ where: { id } })).status;

describe("startPayment", () => {
    it("creates a PENDING Pix payment for the order total and records the creation event", async () => {
        const { user, order } = await customerOrder(2990);

        const { payment, isReplay } = await startPayment(order.id, user, "key-0001", deps);

        expect(isReplay).toBe(false);
        expect(payment).toMatchObject({
            orderId: order.id,
            status: "PENDING",
            amountCents: 2990,
            providerPaymentId: expect.stringMatching(/^fake_/),
            pixCode: expect.stringMatching(/^SIMULATED_PIX_NOT_PAYABLE_/),
            order: { status: "PENDING_PAYMENT" },
            events: [
                {
                    fromStatus: null,
                    toStatus: "PENDING",
                    source: "GATEWAY",
                    correlationId: "corr-test",
                },
            ],
        });
        expect(gateway.calls).toEqual([
            {
                kind: "create",
                input: { amountCents: 2990, reference: payment.id, correlationId: "corr-test" },
            },
        ]);
    });

    it("returns the same payment when the key is repeated, without calling the gateway again", async () => {
        const { user, order } = await customerOrder();
        const first = await startPayment(order.id, user, "key-repeat", deps);

        const second = await startPayment(order.id, user, "key-repeat", deps);

        expect(second.isReplay).toBe(true);
        expect(second.payment.id).toBe(first.payment.id);
        expect(gateway.calls).toHaveLength(1);
        expect(await getDb().payment.count({ where: { orderId: order.id } })).toBe(1);
    });

    it("creates exactly one payment for concurrent requests with the same key", async () => {
        const { user, order } = await customerOrder();

        const results = await Promise.all(
            Array.from({ length: 3 }, () => startPayment(order.id, user, "key-race", deps)),
        );

        expect(new Set(results.map((result) => result.payment.id)).size).toBe(1);
        expect(results.filter((result) => !result.isReplay)).toHaveLength(1);
        expect(await getDb().payment.count({ where: { orderId: order.id } })).toBe(1);
    });

    it("refuses a key already used for another order of the same customer", async () => {
        const { user, order } = await customerOrder();
        const other = await createOrder(user.id, [await createProduct()]);
        await startPayment(order.id, user, "key-shared", deps);

        await expect(startPayment(other.id, user, "key-shared", deps)).rejects.toMatchObject({
            name: "ConflictError",
            code: "IDEMPOTENCY_KEY_REUSED",
        });
    });

    it("lets two customers use the same key independently", async () => {
        const a = await customerOrder();
        const b = await customerOrder();

        const first = await startPayment(a.order.id, a.user, "key-common", deps);
        const second = await startPayment(b.order.id, b.user, "key-common", deps);

        expect(second.payment.id).not.toBe(first.payment.id);
    });

    it("refuses a second payment while one is in progress", async () => {
        const { user, order } = await customerOrder();
        await startPayment(order.id, user, "key-first", deps);

        await expect(startPayment(order.id, user, "key-second", deps)).rejects.toMatchObject({
            code: "PAYMENT_IN_PROGRESS",
        });
    });

    it.each([
        ["PAID", "ORDER_ALREADY_PAID"],
        ["REFUNDED", "ORDER_ALREADY_PAID"],
        ["CANCELLED", "ORDER_NOT_PAYABLE"],
    ] as const)("refuses a %s order with %s", async (status, code) => {
        const user = await createUser();
        const order = await createOrder(user.id, [await createProduct()], status);

        await expect(startPayment(order.id, user, "key-closed", deps)).rejects.toMatchObject({
            code,
        });
        expect(gateway.calls).toHaveLength(0);
    });

    it("refuses another customer's order, admins included", async () => {
        const { order } = await customerOrder();
        const stranger = await createUser();
        const admin = await createUser({ role: "ADMIN" });

        await expect(startPayment(order.id, stranger, "key-other", deps)).rejects.toMatchObject({
            name: "ForbiddenError",
        });
        await expect(startPayment(order.id, admin, "key-admin", deps)).rejects.toMatchObject({
            name: "ForbiddenError",
        });
    });

    it("reports an unknown order as not found", async () => {
        const user = await createUser();

        await expect(startPayment(randomUUID(), user, "key-none", deps)).rejects.toMatchObject({
            code: "ORDER_NOT_FOUND",
        });
    });

    it.each([
        [new GatewayError({ upstreamStatus: 500 }), "GATEWAY_ERROR"],
        [new GatewayUnavailableError(), "GATEWAY_UNAVAILABLE"],
    ])("marks the payment FAILED and the order PAYMENT_FAILED on %o", async (error, code) => {
        const { user, order } = await customerOrder();
        gateway.failNext(error);

        await expect(startPayment(order.id, user, "key-fail", deps)).rejects.toBe(error);

        const payment = await getDb().payment.findFirstOrThrow({
            where: { orderId: order.id },
            include: { events: { orderBy: { createdAt: "asc" } } },
        });
        expect(payment).toMatchObject({ status: "FAILED", failureReason: code, pixCode: null });
        expect(payment.events.map((event) => [event.fromStatus, event.toStatus])).toEqual([
            [null, "PENDING"],
            ["PENDING", "FAILED"],
        ]);
        expect(await orderStatus(order.id)).toBe("PAYMENT_FAILED");
    });

    it("leaves the payment PENDING when a non-domain error interrupts it", async () => {
        const { user, order } = await customerOrder();
        gateway.failNext(new TypeError("bug"));

        await expect(startPayment(order.id, user, "key-bug", deps)).rejects.toThrow("bug");

        const payment = await getDb().payment.findFirstOrThrow({ where: { orderId: order.id } });
        expect(payment.status).toBe("PENDING");
    });

    it("allows a new attempt with a new key after a failure and reopens the order", async () => {
        const { user, order } = await customerOrder();
        gateway.failNext(new GatewayUnavailableError());
        await expect(startPayment(order.id, user, "key-try-1", deps)).rejects.toThrow();

        const { payment } = await startPayment(order.id, user, "key-try-2", deps);

        expect(payment.status).toBe("PENDING");
        expect(payment.order.status).toBe("PENDING_PAYMENT");
        expect(await getDb().payment.count({ where: { orderId: order.id } })).toBe(2);
    });
});

describe("getPaymentForUser", () => {
    it("returns the payment to its owner and to admins only", async () => {
        const { user, order } = await customerOrder();
        const payment = await createPayment(order);
        const admin = await createUser({ role: "ADMIN" });
        const stranger = await createUser();

        await expect(getPaymentForUser(payment.id, user)).resolves.toMatchObject({
            id: payment.id,
        });
        await expect(getPaymentForUser(payment.id, admin)).resolves.toMatchObject({
            id: payment.id,
        });
        await expect(getPaymentForUser(payment.id, stranger)).rejects.toMatchObject({
            name: "ForbiddenError",
        });
        await expect(getPaymentForUser(randomUUID(), user)).rejects.toMatchObject({
            code: "PAYMENT_NOT_FOUND",
        });
    });
});

describe("simulatePayment", () => {
    async function pendingPayment() {
        const { user, order } = await customerOrder();
        const { payment } = await startPayment(order.id, user, randomUUID(), deps);
        return { user, order, payment };
    }

    it.each([
        ["approve", "APPROVED", "PAID", "approve"],
        ["decline", "DECLINED", "PAYMENT_FAILED", "decline"],
        ["expire", "EXPIRED", "PAYMENT_FAILED", "expire"],
        ["cancel", "CANCELLED", "CANCELLED", "cancel"],
    ] as const)(
        "%s moves the payment to %s and the order to %s",
        async (outcome, paymentStatus, orderState, action) => {
            const { user, order, payment } = await pendingPayment();

            const result = await simulatePayment(payment.id, user, outcome, deps);

            expect(result.status).toBe(paymentStatus);
            expect(result.order.status).toBe(orderState);
            expect(result.events.at(-1)).toMatchObject({
                fromStatus: "PENDING",
                toStatus: paymentStatus,
                source: "SIMULATION",
                correlationId: "corr-test",
            });
            expect(await orderStatus(order.id)).toBe(orderState);
            expect(gateway.calls.at(-1)).toEqual({
                kind: "action",
                providerPaymentId: payment.providerPaymentId,
                action,
            });
        },
    );

    it("refuses a second outcome on a settled payment before calling the gateway", async () => {
        const { user, payment } = await pendingPayment();
        await simulatePayment(payment.id, user, "approve", deps);
        const callsBefore = gateway.calls.length;

        await expect(simulatePayment(payment.id, user, "decline", deps)).rejects.toMatchObject({
            code: "PAYMENT_INVALID_TRANSITION",
            details: { from: "APPROVED", to: "DECLINED" },
        });
        expect(gateway.calls).toHaveLength(callsBefore);
    });

    it("lets exactly one of two concurrent outcomes win", async () => {
        const { user, payment } = await pendingPayment();

        const results = await Promise.allSettled([
            simulatePayment(payment.id, user, "approve", deps),
            simulatePayment(payment.id, user, "decline", deps),
        ]);

        expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
        const events = await getDb().paymentEvent.count({ where: { paymentId: payment.id } });
        expect(events).toBe(2);
    });

    it("keeps the payment PENDING when the gateway action fails", async () => {
        const { user, payment } = await pendingPayment();
        gateway.failNext(new GatewayUnavailableError());

        await expect(simulatePayment(payment.id, user, "approve", deps)).rejects.toMatchObject({
            code: "GATEWAY_UNAVAILABLE",
        });
        expect((await getPaymentForUser(payment.id, user)).status).toBe("PENDING");
    });

    it("refuses a gateway answer that does not match the requested outcome", async () => {
        const { user, payment } = await pendingPayment();
        const lying = new FakePaymentGateway();
        vi.spyOn(lying, "runAction").mockResolvedValue({ status: "declined" });

        await expect(
            simulatePayment(payment.id, user, "approve", { ...deps, gateway: lying }),
        ).rejects.toMatchObject({ code: "PAYMENT_INVALID_TRANSITION" });
        expect((await getPaymentForUser(payment.id, user)).status).toBe("PENDING");
    });

    it("waits for the gateway charge before simulating", async () => {
        const { user, order } = await customerOrder();
        const payment = await createPayment(order);

        await expect(simulatePayment(payment.id, user, "approve", deps)).rejects.toMatchObject({
            code: "PAYMENT_NOT_READY",
        });
    });

    it("is reserved to the payment's owner", async () => {
        const { payment } = await pendingPayment();
        const admin = await createUser({ role: "ADMIN" });

        await expect(simulatePayment(payment.id, admin, "approve", deps)).rejects.toMatchObject({
            name: "ForbiddenError",
        });
        await expect(simulatePayment(randomUUID(), admin, "approve", deps)).rejects.toMatchObject({
            code: "PAYMENT_NOT_FOUND",
        });
    });

    it("is not found while simulation is disabled", async () => {
        const { user, payment } = await pendingPayment();

        await expect(
            simulatePayment(payment.id, user, "approve", { ...deps, isSimulationEnabled: false }),
        ).rejects.toMatchObject({ name: "NotFoundError", code: "SIMULATION_DISABLED" });
    });
});

describe("refundPayment", () => {
    it("refunds an approved payment and the order", async () => {
        const { user, order } = await customerOrder();
        const { payment } = await startPayment(order.id, user, "key-refund", deps);
        await simulatePayment(payment.id, user, "approve", deps);

        const refunded = await refundPayment(payment.id, deps);

        expect(refunded.status).toBe("REFUNDED");
        expect(refunded.order.status).toBe("REFUNDED");
        expect(refunded.events.at(-1)).toMatchObject({
            fromStatus: "APPROVED",
            toStatus: "REFUNDED",
            source: "ADMIN",
        });
    });

    it("refuses to refund a payment that is not approved", async () => {
        const { user, order } = await customerOrder();
        const { payment } = await startPayment(order.id, user, "key-norefund", deps);

        await expect(refundPayment(payment.id, deps)).rejects.toMatchObject({
            code: "PAYMENT_INVALID_TRANSITION",
        });
        await expect(refundPayment(randomUUID(), deps)).rejects.toMatchObject({
            code: "PAYMENT_NOT_FOUND",
        });
    });
});
