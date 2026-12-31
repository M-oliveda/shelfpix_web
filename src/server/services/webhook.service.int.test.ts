import { randomUUID } from "node:crypto";

import { getLogger } from "@/lib/logger";
import type { GatewayPaymentStatus, GatewayWebhookEvent } from "@/schemas/webhook";
import { getDb } from "@/server/db";
import { findWebhookEvent } from "@/server/repositories/webhook-event.repository";
import { captureLogs } from "@/test/capture-logs";
import { createOrder, createPayment, createProduct, createUser } from "@/test/factories";

import { handleGatewayWebhook, type WebhookServiceDeps } from "./webhook.service";

// Lets one test make the order update fail inside the transaction, to prove nothing is kept.
const failure = vi.hoisted(() => ({ isOrderUpdateFailing: false }));
vi.mock("@/server/repositories/order.repository", async (importOriginal) => {
    const original =
        await importOriginal<typeof import("@/server/repositories/order.repository")>();
    return {
        ...original,
        updateOrderStatus: (...args: Parameters<typeof original.updateOrderStatus>) => {
            if (failure.isOrderUpdateFailing) throw new Error("order update failed");
            return original.updateOrderStatus(...args);
        },
    };
});

const deps: WebhookServiceDeps = { correlationId: "corr-webhook", logger: getLogger() };

afterEach(() => {
    failure.isOrderUpdateFailing = false;
});

async function gatewayPayment(status: "PENDING" | "APPROVED" = "PENDING") {
    const user = await createUser();
    const order = await createOrder(user.id, [await createProduct({ priceCents: 4990 })]);
    if (status === "APPROVED") {
        await getDb().order.update({ where: { id: order.id }, data: { status: "PAID" } });
    }
    const providerPaymentId = `payments_${randomUUID()}`;
    const payment = await createPayment(order, { providerPaymentId, status });
    return { order, payment, providerPaymentId };
}

function webhookEvent(
    providerPaymentId: string,
    status: GatewayPaymentStatus,
    eventId = `evt_${randomUUID()}`,
): GatewayWebhookEvent {
    return {
        eventId,
        type: "payment.status_changed",
        data: { paymentId: providerPaymentId, status },
        occurredAt: "2026-12-31T12:00:00Z",
    };
}

const loadState = async (paymentId: string, orderId: string) => ({
    payment: await getDb().payment.findUniqueOrThrow({ where: { id: paymentId } }),
    order: await getDb().order.findUniqueOrThrow({ where: { id: orderId } }),
    events: await getDb().paymentEvent.findMany({ where: { paymentId } }),
});

describe("handleGatewayWebhook", () => {
    it("applies a status change to payment, order and audit trail, and records the event", async () => {
        const { order, payment, providerPaymentId } = await gatewayPayment();
        const logs = captureLogs();
        const event = webhookEvent(providerPaymentId, "approved");

        expect(await handleGatewayWebhook(event, deps)).toBe("applied");

        const state = await loadState(payment.id, order.id);
        expect(state.payment.status).toBe("APPROVED");
        expect(state.order.status).toBe("PAID");
        expect(state.events).toEqual([
            expect.objectContaining({
                fromStatus: "PENDING",
                toStatus: "APPROVED",
                source: "WEBHOOK",
                correlationId: "corr-webhook",
            }),
        ]);
        expect((await findWebhookEvent(getDb(), event.eventId))?.payload).toEqual(event);
        expect(logs.lines()).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ message: "webhook.received", outcome: "applied" }),
                expect.objectContaining({
                    message: "payment.status_changed",
                    from: "PENDING",
                    to: "APPROVED",
                    source: "WEBHOOK",
                }),
            ]),
        );
    });

    it("maps gateway statuses like 'canceled' to the local state", async () => {
        const { order, payment, providerPaymentId } = await gatewayPayment();

        await handleGatewayWebhook(webhookEvent(providerPaymentId, "canceled"), deps);

        const state = await loadState(payment.id, order.id);
        expect(state.payment.status).toBe("CANCELLED");
        expect(state.order.status).toBe("CANCELLED");
    });

    it("applies an event once: a redelivery is a duplicate and writes nothing", async () => {
        const { order, payment, providerPaymentId } = await gatewayPayment();
        const event = webhookEvent(providerPaymentId, "approved");

        expect(await handleGatewayWebhook(event, deps)).toBe("applied");
        expect(await handleGatewayWebhook(event, deps)).toBe("duplicate");

        expect((await loadState(payment.id, order.id)).events).toHaveLength(1);
    });

    it("applies concurrent deliveries of one event exactly once", async () => {
        const { order, payment, providerPaymentId } = await gatewayPayment();
        const event = webhookEvent(providerPaymentId, "approved");

        const outcomes = await Promise.all([
            handleGatewayWebhook(event, deps),
            handleGatewayWebhook(event, deps),
        ]);

        expect(outcomes.sort()).toEqual(["applied", "duplicate"]);
        expect((await loadState(payment.id, order.id)).events).toHaveLength(1);
    });

    it("ignores an unknown gateway payment without recording the event", async () => {
        const logs = captureLogs();
        const event = webhookEvent("payments_unknown", "approved");

        expect(await handleGatewayWebhook(event, deps)).toBe("ignored");

        expect(await findWebhookEvent(getDb(), event.eventId)).toBeNull();
        expect(logs.lines()).toContainEqual(
            expect.objectContaining({
                level: "warn",
                message: "webhook.received",
                outcome: "ignored",
                reason: "payment_unknown",
            }),
        );
    });

    it("ignores a status the payment already has, at info level", async () => {
        const { order, payment, providerPaymentId } = await gatewayPayment("APPROVED");
        const logs = captureLogs();
        const event = webhookEvent(providerPaymentId, "confirmed");

        expect(await handleGatewayWebhook(event, deps)).toBe("ignored");

        expect((await loadState(payment.id, order.id)).events).toHaveLength(0);
        expect(await findWebhookEvent(getDb(), event.eventId)).not.toBeNull();
        expect(logs.lines()).toContainEqual(
            expect.objectContaining({ level: "info", reason: "status_unchanged" }),
        );
    });

    it("ignores a change the state machine forbids", async () => {
        const { order, payment, providerPaymentId } = await gatewayPayment("APPROVED");
        const logs = captureLogs();

        expect(await handleGatewayWebhook(webhookEvent(providerPaymentId, "declined"), deps)).toBe(
            "ignored",
        );

        const state = await loadState(payment.id, order.id);
        expect(state.payment.status).toBe("APPROVED");
        expect(state.order.status).toBe("PAID");
        expect(logs.lines()).toContainEqual(
            expect.objectContaining({
                level: "warn",
                reason: "transition_not_allowed",
                to: "DECLINED",
            }),
        );
    });

    it("rolls back the event record when the change cannot be written", async () => {
        const { order, payment, providerPaymentId } = await gatewayPayment();
        const event = webhookEvent(providerPaymentId, "approved");
        failure.isOrderUpdateFailing = true;

        await expect(handleGatewayWebhook(event, deps)).rejects.toThrow("order update failed");

        expect(await findWebhookEvent(getDb(), event.eventId)).toBeNull();
        expect((await loadState(payment.id, order.id)).payment.status).toBe("PENDING");

        failure.isOrderUpdateFailing = false;
        expect(await handleGatewayWebhook(event, deps)).toBe("applied");
    });

    it("uses the default database and logger", async () => {
        const { providerPaymentId } = await gatewayPayment();
        expect(await handleGatewayWebhook(webhookEvent(providerPaymentId, "expired"))).toBe(
            "applied",
        );
    });
});
