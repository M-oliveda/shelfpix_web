import "server-only";

import { z } from "zod";

import { GatewayError, GatewayUnavailableError } from "@/lib/errors";
import type { Logger } from "@/lib/logger";

import type {
    CreatePixChargeInput,
    GatewayAction,
    GatewayActionResult,
    GatewayCharge,
    IPaymentGateway,
} from "./gateway";

/** Gateway ids may come back as numbers; we store them as text. */
const gatewayIdSchema = z.union([z.string().min(1), z.number()]).transform(String);

/** `POST /payments` → 201 (MASTERPLAN §5.1). Unknown fields are ignored. */
const createdChargeSchema = z.object({
    id: gatewayIdSchema,
    status: z.string().min(1),
    pix_code: z.string().min(1),
});

/** `POST /payments/:id/:action` → 200. */
const actionResultSchema = z.object({
    status: z.string().min(1),
});

/** Statuses worth one retry: the gateway is overloaded or briefly failing (MASTERPLAN §5.2). */
const isRetryableStatus = (status: number): boolean => status === 429 || status >= 500;

export type JuntosSeFazClientOptions = {
    baseUrl: string;
    /** Bearer token. Without one (null) every call fails with 503 `GATEWAY_NOT_CONFIGURED`. */
    token: string | null;
    timeoutMs: number;
    /** Base delay before the single retry; jitter of up to 50% is added. Defaults to 300 ms. */
    retryDelayMs?: number;
    logger: Pick<Logger, "warn" | "error">;
    /** Injectable for tests; defaults to the global `fetch`. */
    fetch?: typeof fetch;
    /** Injectable for tests; defaults to a `setTimeout` delay. */
    sleep?: (ms: number) => Promise<void>;
};

type Attempt =
    | { ok: true; body: unknown }
    | { ok: false; error: GatewayError | GatewayUnavailableError; isRetryable: boolean };

const DEFAULT_RETRY_DELAY_MS = 300;

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * HTTP adapter for the Juntos Se Faz sandbox (MASTERPLAN §5). Each call has a timeout
 * (`AbortSignal.timeout`) and at most one retry, with backoff, after a network failure, a timeout,
 * a 429 or a 5xx. Amounts are converted from integer cents to reais here and nowhere else.
 *
 * Failures map to domain errors: 429, 503, timeouts, unreachable gateway and a rejected token →
 * {@link GatewayUnavailableError} (503); anything else, including a 2xx body we cannot read →
 * {@link GatewayError} (502). Logs carry the operation and statuses only, never the token, the
 * request body or the Pix code.
 */
export class JuntosSeFazClient implements IPaymentGateway {
    readonly #baseUrl: string;
    readonly #token: string | null;
    readonly #timeoutMs: number;
    readonly #retryDelayMs: number;
    readonly #logger: Pick<Logger, "warn" | "error">;
    readonly #fetch: typeof fetch;
    readonly #sleep: (ms: number) => Promise<void>;

    constructor(options: JuntosSeFazClientOptions) {
        this.#baseUrl = options.baseUrl.replace(/\/+$/, "");
        this.#token = options.token;
        this.#timeoutMs = options.timeoutMs;
        this.#retryDelayMs = options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
        this.#logger = options.logger;
        this.#fetch = options.fetch ?? globalThis.fetch.bind(globalThis);
        this.#sleep = options.sleep ?? delay;
    }

    async createPixCharge({
        amountCents,
        reference,
    }: CreatePixChargeInput): Promise<GatewayCharge> {
        const body = await this.#request("POST /payments", "/payments", {
            amount: toReais(amountCents),
            currency: "BRL",
            reference,
            method: "pix",
        });
        const charge = parseBody(createdChargeSchema, body);
        return { providerPaymentId: charge.id, status: charge.status, pixCode: charge.pix_code };
    }

    async runAction(
        providerPaymentId: string,
        action: GatewayAction,
    ): Promise<GatewayActionResult> {
        const body = await this.#request(
            `POST /payments/:id/${action}`,
            `/payments/${encodeURIComponent(providerPaymentId)}/${action}`,
            {},
        );
        return parseBody(actionResultSchema, body);
    }

    /** Sends one request, retrying once when the failure is transient. */
    async #request(operation: string, path: string, payload: unknown): Promise<unknown> {
        const token = this.#token;
        if (token === null) {
            throw new GatewayUnavailableError({
                code: "GATEWAY_NOT_CONFIGURED",
                message: "The payment gateway is not configured.",
            });
        }

        let attempt = await this.#attempt(operation, path, payload, token, 1);
        if (!attempt.ok && attempt.isRetryable) {
            await this.#sleep(this.#retryDelayMs * (1 + Math.random() * 0.5));
            attempt = await this.#attempt(operation, path, payload, token, 2);
        }
        if (!attempt.ok) throw attempt.error;
        return attempt.body;
    }

    async #attempt(
        operation: string,
        path: string,
        payload: unknown,
        token: string,
        attempt: number,
    ): Promise<Attempt> {
        const logger = this.#logger;

        let response: Response;
        try {
            response = await this.#fetch(`${this.#baseUrl}${path}`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    Accept: "application/json",
                },
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(this.#timeoutMs),
            });
        } catch (error) {
            const isTimeout = error instanceof Error && error.name === "TimeoutError";
            logger.warn("gateway.request_failed", {
                operation,
                attempt,
                reason: isTimeout ? "timeout" : "network",
            });
            return { ok: false, error: new GatewayUnavailableError(), isRetryable: true };
        }

        if (response.ok) {
            // An unreadable body becomes null, which the response schema then rejects (502).
            const body: unknown = await response.json().catch(() => null);
            return { ok: true, body };
        }

        const { status } = response;
        // Drain the body so the connection can be reused; its content is never logged.
        await response.body?.cancel().catch(() => null);

        if (status === 401 || status === 403) {
            logger.error("gateway.unauthorized", { operation, gatewayStatus: status });
            return {
                ok: false,
                error: new GatewayUnavailableError({ upstreamStatus: status }),
                isRetryable: false,
            };
        }

        logger.warn("gateway.request_failed", { operation, attempt, gatewayStatus: status });
        const error =
            status === 429 || status === 503
                ? new GatewayUnavailableError({ upstreamStatus: status })
                : new GatewayError({ upstreamStatus: status });
        return { ok: false, error, isRetryable: isRetryableStatus(status) };
    }
}

/** Integer cents → reais with two decimals, as the gateway's `amount` expects (2990 → 29.9). */
export function toReais(amountCents: number): number {
    return Math.round(amountCents) / 100;
}

function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
    const result = schema.safeParse(body);
    if (!result.success) {
        throw new GatewayError({
            message: "The payment gateway returned a response we could not read.",
        });
    }
    return result.data;
}
