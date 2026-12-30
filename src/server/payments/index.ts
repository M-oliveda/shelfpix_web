import "server-only";

import { getEnv } from "@/lib/env";
import { getLogger } from "@/lib/logger";

import { FakePaymentGateway } from "./fake-gateway";
import type { IPaymentGateway } from "./gateway";
import { JuntosSeFazClient } from "./juntos-se-faz.client";

let gateway: IPaymentGateway | null = null;

/**
 * The process-wide payment gateway chosen by `PAYMENT_GATEWAY`: the Juntos Se Faz sandbox, or the
 * in-memory fake for e2e and offline runs (refused in production by the env schema).
 */
export function getPaymentGateway(): IPaymentGateway {
    if (gateway === null) {
        const env = getEnv();
        gateway =
            env.PAYMENT_GATEWAY === "fake"
                ? new FakePaymentGateway()
                : new JuntosSeFazClient({
                      baseUrl: env.JSF_API_BASE_URL,
                      token: env.JSF_API_TOKEN,
                      timeoutMs: env.JSF_TIMEOUT_MS,
                      logger: getLogger(),
                  });
    }
    return gateway;
}

/** Replaces the process-wide gateway; `null` restores the env-selected one. Tests only. */
export function setPaymentGateway(next: IPaymentGateway | null): void {
    gateway = next;
}
