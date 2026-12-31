import "server-only";

import { clientIp } from "@/lib/correlation-id";
import { getEnv } from "@/lib/env";
import { RateLimitError } from "@/lib/errors";
import { createRateLimiter, type RateLimiter } from "@/lib/rate-limit";

/** Endpoints with their own auth rate-limit budget. */
export type AuthRateLimitScope = "register" | "login";

const limiters = new Map<AuthRateLimitScope, RateLimiter>();

function limiterFor(scope: AuthRateLimitScope): RateLimiter {
    let limiter = limiters.get(scope);
    if (!limiter) {
        const { AUTH_RATE_LIMIT_MAX, AUTH_RATE_LIMIT_WINDOW_MS } = getEnv();
        limiter = createRateLimiter({
            max: AUTH_RATE_LIMIT_MAX,
            windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
        });
        limiters.set(scope, limiter);
    }
    return limiter;
}

/**
 * Counts one attempt against `/auth/{scope}` for the client's IP (`AUTH_RATE_LIMIT_MAX` per
 * `AUTH_RATE_LIMIT_WINDOW_MS`). In-memory and per instance: a documented known limitation
 * (MASTERPLAN §10).
 *
 * @throws {RateLimitError} once the budget is spent, with the seconds until the window resets.
 */
export function enforceAuthRateLimit(scope: AuthRateLimitScope, request: Request): void {
    const result = limiterFor(scope).consume(clientIp(request.headers));
    if (!result.allowed) {
        throw new RateLimitError(Math.max(1, Math.ceil(result.retryAfterMs / 1000)));
    }
}

/** Payment attempts each customer may start per window (MASTERPLAN §10). */
export const PAYMENT_RATE_LIMIT_MAX = 10;
export const PAYMENT_RATE_LIMIT_WINDOW_MS = 60_000;

let paymentLimiter: RateLimiter | null = null;

/**
 * Counts one payment creation for `userId` ({@link PAYMENT_RATE_LIMIT_MAX} per minute), keeping a
 * client from hammering the gateway's 120 requests/minute budget. Per user, not per IP, because
 * the route is authenticated. In-memory and per instance, like the auth limits.
 *
 * @throws {RateLimitError} once the budget is spent.
 */
export function enforcePaymentRateLimit(userId: string): void {
    paymentLimiter ??= createRateLimiter({
        max: PAYMENT_RATE_LIMIT_MAX,
        windowMs: PAYMENT_RATE_LIMIT_WINDOW_MS,
    });
    const result = paymentLimiter.consume(userId);
    if (!result.allowed) {
        throw new RateLimitError(Math.max(1, Math.ceil(result.retryAfterMs / 1000)));
    }
}

/** Forgets every counter. Tests only. */
export function resetRateLimits(): void {
    limiters.clear();
    paymentLimiter = null;
}
