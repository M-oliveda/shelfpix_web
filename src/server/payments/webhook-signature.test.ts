// @vitest-environment node
import { createHmac } from "node:crypto";

import {
    signWebhookPayload,
    verifyWebhookSignature,
    WEBHOOK_TOLERANCE_SECONDS,
} from "./webhook-signature";

const SECRET = "s".repeat(32);
const BODY = '{"eventId":"evt_1","type":"payment.status_changed"}';
const NOW = new Date("2026-12-31T12:00:00Z");
const T = Math.floor(NOW.getTime() / 1000);

const hmac = (secret: string, timestamp: number, body: string): string =>
    createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");

const verify = (header: string | null, body = BODY) =>
    verifyWebhookSignature({ header, body, secret: SECRET, now: NOW });

describe("signWebhookPayload", () => {
    it("signs '<t>.<body>' with HMAC-SHA256", () => {
        expect(signWebhookPayload(SECRET, BODY, T)).toBe(`t=${T},v1=${hmac(SECRET, T, BODY)}`);
    });

    it("defaults the timestamp to now", () => {
        vi.useFakeTimers({ now: NOW });
        try {
            expect(signWebhookPayload(SECRET, BODY)).toMatch(new RegExp(`^t=${T},v1=`));
        } finally {
            vi.useRealTimers();
        }
    });
});

describe("verifyWebhookSignature", () => {
    it("accepts a valid signature and returns its timestamp", () => {
        expect(verify(signWebhookPayload(SECRET, BODY, T))).toEqual({
            isValid: true,
            timestamp: T,
        });
    });

    it("accepts timestamps at the edge of the tolerance window, both ways", () => {
        for (const offset of [-WEBHOOK_TOLERANCE_SECONDS, WEBHOOK_TOLERANCE_SECONDS]) {
            expect(verify(signWebhookPayload(SECRET, BODY, T + offset)).isValid).toBe(true);
        }
    });

    it.each([
        ["an old", -WEBHOOK_TOLERANCE_SECONDS - 1],
        ["a future", WEBHOOK_TOLERANCE_SECONDS + 1],
    ])("rejects %s timestamp as stale", (_label, offset) => {
        expect(verify(signWebhookPayload(SECRET, BODY, T + offset))).toEqual({
            isValid: false,
            reason: "stale",
        });
    });

    it("rejects a changed body", () => {
        expect(verify(signWebhookPayload(SECRET, BODY, T), `${BODY} `)).toEqual({
            isValid: false,
            reason: "mismatch",
        });
    });

    it("rejects a signature made with another secret", () => {
        expect(verify(signWebhookPayload("x".repeat(32), BODY, T))).toEqual({
            isValid: false,
            reason: "mismatch",
        });
    });

    it.each([null, "", "   "])("reports a missing header (%o)", (header) => {
        expect(verify(header)).toEqual({ isValid: false, reason: "missing" });
    });

    it.each([
        "garbage",
        `v1=${hmac(SECRET, T, BODY)}`,
        `t=${T}`,
        `t=abc,v1=${hmac(SECRET, T, BODY)}`,
        `t=${T},t=${T},v1=${hmac(SECRET, T, BODY)}`,
        `t=${T},v1=ABC`,
        `t=${T},v1=${hmac(SECRET, T, BODY).toUpperCase()}`,
        `t=${T},=x,v1=${hmac(SECRET, T, BODY)}`,
    ])("reports a malformed header: %s", (header) => {
        expect(verify(header)).toEqual({ isValid: false, reason: "malformed" });
    });

    it("accepts any matching v1 signature, so the secret can be rotated", () => {
        const header = `t=${T},v1=${hmac("old".repeat(11), T, BODY)},v1=${hmac(SECRET, T, BODY)}`;
        expect(verify(header).isValid).toBe(true);
    });

    it("ignores unknown signature schemes next to v1", () => {
        const header = `t=${T},v2=future,v1=${hmac(SECRET, T, BODY)}`;
        expect(verify(header).isValid).toBe(true);
    });

    it("tolerates spaces around the parts", () => {
        const header = ` t=${T} , v1=${hmac(SECRET, T, BODY)} `;
        expect(verify(header).isValid).toBe(true);
    });
});
