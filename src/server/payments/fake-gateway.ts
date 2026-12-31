import "server-only";

import { randomUUID } from "node:crypto";

import type {
    CreatePixChargeInput,
    GatewayAction,
    GatewayActionResult,
    GatewayCharge,
    IPaymentGateway,
} from "./gateway";

/** Gateway status each action yields, matching the real sandbox's answers. */
const STATUS_BY_ACTION: Readonly<Record<GatewayAction, string>> = {
    approve: "approved",
    decline: "declined",
    expire: "expired",
    cancel: "cancelled",
    refund: "refunded",
};

/** One recorded gateway call, for assertions in tests. */
export type FakeGatewayCall =
    | { kind: "create"; input: CreatePixChargeInput }
    | { kind: "action"; providerPaymentId: string; action: GatewayAction };

/**
 * In-memory stand-in for the Juntos Se Faz sandbox (`PAYMENT_GATEWAY=fake`): used by every
 * default automated test and by e2e runs, so they never reach the real gateway (AGENTS.md §5).
 * Like the real sandbox it is stateless and never refuses an action.
 */
export class FakePaymentGateway implements IPaymentGateway {
    readonly calls: FakeGatewayCall[] = [];

    readonly #failures: unknown[] = [];

    /** Makes the next gateway call throw `error`; queue several for consecutive calls. */
    failNext(error: unknown): void {
        this.#failures.push(error);
    }

    async createPixCharge(input: CreatePixChargeInput): Promise<GatewayCharge> {
        this.calls.push({ kind: "create", input });
        this.#throwQueuedFailure();
        const id = randomUUID();
        return {
            providerPaymentId: `fake_${id}`,
            status: "pending",
            pixCode: `SIMULATED_PIX_NOT_PAYABLE_FAKE_${id.replaceAll("-", "").toUpperCase()}`,
        };
    }

    async runAction(
        providerPaymentId: string,
        action: GatewayAction,
    ): Promise<GatewayActionResult> {
        this.calls.push({ kind: "action", providerPaymentId, action });
        this.#throwQueuedFailure();
        return { status: STATUS_BY_ACTION[action] };
    }

    #throwQueuedFailure(): void {
        if (this.#failures.length > 0) throw this.#failures.shift();
    }
}
