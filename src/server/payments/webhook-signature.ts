import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

/** Header carrying `t=<unix seconds>,v1=<hex HMAC>` (MASTERPLAN §7, §10). */
export const WEBHOOK_SIGNATURE_HEADER = "X-Webhook-Signature";

/** How far a signature's timestamp may be from the server clock, either way (replay window). */
export const WEBHOOK_TOLERANCE_SECONDS = 300;

const SIGNATURE_VERSION = "v1";
const HEX_SHA256 = /^[0-9a-f]{64}$/;

/** Why a signature was rejected; logged, never returned to the caller. */
export type WebhookSignatureFailure = "missing" | "malformed" | "stale" | "mismatch";

export type WebhookSignatureResult =
    { isValid: true; timestamp: number } | { isValid: false; reason: WebhookSignatureFailure };

export type VerifyWebhookSignatureInput = {
    /** The raw `X-Webhook-Signature` header, null when absent. */
    header: string | null;
    /** The raw request body, exactly as received: re-serialized JSON would not match. */
    body: string;
    secret: string;
    now?: Date;
    toleranceSeconds?: number;
};

/** Hex HMAC-SHA256 of `"<timestamp>.<body>"`. */
function computeSignature(secret: string, timestamp: number, body: string): string {
    return createHmac("sha256", secret).update(`${timestamp}.${body}`, "utf8").digest("hex");
}

/**
 * The `X-Webhook-Signature` value for `body` signed at `timestamp` (unix seconds). Used by the
 * signing script and tests; the gateway would compute the same.
 */
export function signWebhookPayload(
    secret: string,
    body: string,
    timestamp = Math.floor(Date.now() / 1000),
): string {
    return `t=${timestamp},${SIGNATURE_VERSION}=${computeSignature(secret, timestamp, body)}`;
}

/** Splits `t=…,v1=…[,v1=…]` into the timestamp and every `v1` signature. */
function parseHeader(header: string): { timestamp: number; signatures: string[] } | null {
    let timestamp: number | null = null;
    const signatures: string[] = [];

    for (const part of header.split(",")) {
        const separator = part.indexOf("=");
        if (separator <= 0) return null;
        const key = part.slice(0, separator).trim();
        const value = part.slice(separator + 1).trim();

        if (key === "t") {
            if (timestamp !== null || !/^\d{1,12}$/.test(value)) return null;
            timestamp = Number(value);
        } else if (key === SIGNATURE_VERSION) {
            if (!HEX_SHA256.test(value)) return null;
            signatures.push(value);
        }
        // Unknown schemes are ignored so a future `v2` can be sent alongside `v1`.
    }

    return timestamp === null || signatures.length === 0 ? null : { timestamp, signatures };
}

/**
 * Verifies a webhook signature: HMAC-SHA256 over `"<t>.<raw body>"`, compared in constant time,
 * with `t` within {@link WEBHOOK_TOLERANCE_SECONDS} of now. Several `v1` values are accepted so
 * the secret can be rotated without downtime.
 */
export function verifyWebhookSignature({
    header,
    body,
    secret,
    now = new Date(),
    toleranceSeconds = WEBHOOK_TOLERANCE_SECONDS,
}: VerifyWebhookSignatureInput): WebhookSignatureResult {
    if (header === null || header.trim() === "") return { isValid: false, reason: "missing" };

    const parsed = parseHeader(header);
    if (!parsed) return { isValid: false, reason: "malformed" };

    const nowSeconds = Math.floor(now.getTime() / 1000);
    if (Math.abs(nowSeconds - parsed.timestamp) > toleranceSeconds) {
        return { isValid: false, reason: "stale" };
    }

    const expected = Buffer.from(computeSignature(secret, parsed.timestamp, body), "hex");
    const isMatch = parsed.signatures.some((signature) => {
        const candidate = Buffer.from(signature, "hex");
        // Equal lengths are guaranteed by the hex check; kept so timingSafeEqual never throws.
        return candidate.length === expected.length && timingSafeEqual(candidate, expected);
    });

    return isMatch
        ? { isValid: true, timestamp: parsed.timestamp }
        : { isValid: false, reason: "mismatch" };
}
