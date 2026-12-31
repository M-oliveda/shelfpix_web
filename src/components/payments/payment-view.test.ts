// @vitest-environment node
import { OTHER_PAYMENT_ID, orderDto, paymentDto } from "@/test/payment-dtos";

import { applyPayment, canStartPayment, latestPayment, orderQueryKey } from "./payment-view";

describe("latestPayment", () => {
    it("is null before the first payment and the newest one after", () => {
        expect(latestPayment(orderDto())).toBeNull();
        const newest = paymentDto({ id: OTHER_PAYMENT_ID });
        expect(latestPayment(orderDto([newest, paymentDto({ status: "DECLINED" })]))?.id).toBe(
            OTHER_PAYMENT_ID,
        );
    });
});

describe("canStartPayment", () => {
    it.each([
        ["no payment yet", orderDto(), true],
        ["a failed attempt", orderDto([paymentDto({ status: "DECLINED" })]), true],
        ["a payment in progress", orderDto([paymentDto()]), false],
        ["a paid order", orderDto([paymentDto({ status: "APPROVED" })]), false],
        ["a cancelled order", orderDto([paymentDto({ status: "CANCELLED" })]), false],
        ["a refunded order", orderDto([paymentDto({ status: "REFUNDED" })]), false],
    ])("with %s → %s", (_label, order, expected) => {
        expect(canStartPayment(order)).toBe(expected);
    });
});

describe("applyPayment", () => {
    it("prepends a new payment and takes its order status", () => {
        const failed = paymentDto({ status: "DECLINED" });
        const retry = paymentDto({ id: OTHER_PAYMENT_ID });

        const next = applyPayment(orderDto([failed]), retry);

        expect(next.status).toBe("PENDING_PAYMENT");
        expect(next.payments.map(({ id }) => id)).toEqual([OTHER_PAYMENT_ID, failed.id]);
        expect(next.payments[0]).not.toHaveProperty("orderStatus");
    });

    it("replaces a known payment with a newer copy", () => {
        const next = applyPayment(orderDto([paymentDto()]), paymentDto({ status: "APPROVED" }));

        expect(next.status).toBe("PAID");
        expect(next.payments).toHaveLength(1);
        expect(next.payments[0]?.status).toBe("APPROVED");
    });

    it("ignores a reply older than the copy it holds", () => {
        const order = orderDto([paymentDto({ status: "APPROVED" })]);

        expect(applyPayment(order, paymentDto())).toBe(order);
    });
});

it("keys orders by id", () => {
    expect(orderQueryKey("abc")).toEqual(["order", "abc"]);
});
