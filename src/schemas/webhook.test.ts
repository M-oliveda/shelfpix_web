// @vitest-environment node
import {
    GATEWAY_PAYMENT_STATUSES,
    gatewayWebhookSchema,
    isGatewayPaymentStatus,
    webhookAckSchema,
} from "./webhook";

const event = {
    eventId: "evt_01JH8Z",
    type: "payment.status_changed",
    data: { paymentId: "payments_abc123", status: "approved" },
    occurredAt: "2026-12-31T12:00:00Z",
};

describe("gatewayWebhookSchema", () => {
    it("accepts a status change and drops unknown fields", () => {
        expect(gatewayWebhookSchema.parse({ ...event, extra: "x" })).toEqual(event);
    });

    it.each(GATEWAY_PAYMENT_STATUSES)("accepts the gateway status %s", (status) => {
        expect(
            gatewayWebhookSchema.safeParse({ ...event, data: { ...event.data, status } }).success,
        ).toBe(true);
    });

    it.each([
        ["an unknown type", { type: "payment.created" }],
        ["an unknown status", { data: { ...event.data, status: "paid" } }],
        ["an uppercase status", { data: { ...event.data, status: "APPROVED" } }],
        ["an empty event id", { eventId: "" }],
        ["an event id with spaces", { eventId: "evt 1" }],
        ["a long event id", { eventId: "e".repeat(129) }],
        ["a missing payment id", { data: { status: "approved" } }],
        ["a date without time", { occurredAt: "2026-12-31" }],
    ])("rejects %s", (_label, patch) => {
        expect(gatewayWebhookSchema.safeParse({ ...event, ...patch }).success).toBe(false);
    });
});

describe("isGatewayPaymentStatus", () => {
    it("recognises listed statuses only", () => {
        expect(isGatewayPaymentStatus("canceled")).toBe(true);
        expect(isGatewayPaymentStatus("Approved")).toBe(false);
        expect(isGatewayPaymentStatus("constructor")).toBe(false);
    });
});

describe("webhookAckSchema", () => {
    it.each(["applied", "duplicate", "ignored"])("accepts the outcome %s", (outcome) => {
        expect(webhookAckSchema.safeParse({ received: true, outcome }).success).toBe(true);
    });

    it("rejects other outcomes", () => {
        expect(webhookAckSchema.safeParse({ received: true, outcome: "failed" }).success).toBe(
            false,
        );
    });
});
