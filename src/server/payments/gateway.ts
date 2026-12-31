import "server-only";

/**
 * Status-changing actions the Juntos Se Faz API offers on a payment (MASTERPLAN §5.1). Shelfpix
 * uses `approve`, `decline`, `expire` and `cancel` from the sandbox panel and `refund` for admins.
 */
export type GatewayAction = "approve" | "decline" | "expire" | "cancel" | "refund";

/** A Pix charge to create. Amounts stay in integer cents until the adapter converts them. */
export type CreatePixChargeInput = {
    amountCents: number;
    /** Our payment id, so a gateway record can be traced back to us. */
    reference: string;
    correlationId?: string;
};

/** What the gateway returns for a created charge. `status` is the gateway's own string. */
export type GatewayCharge = {
    providerPaymentId: string;
    status: string;
    pixCode: string;
};

/** What the gateway returns after an action. */
export type GatewayActionResult = {
    status: string;
};

/**
 * Port to the payment provider (MASTERPLAN §6.1). The payment service depends on this
 * interface only: `JuntosSeFazClient` talks to the real sandbox and `FakePaymentGateway` serves
 * tests and offline runs. Implementations throw `GatewayError` (502) or `GatewayUnavailableError`
 * (503); they never decide payment status, which is the database's job (D10).
 */
export interface IPaymentGateway {
    createPixCharge(input: CreatePixChargeInput): Promise<GatewayCharge>;
    runAction(
        providerPaymentId: string,
        action: GatewayAction,
        options?: { correlationId?: string },
    ): Promise<GatewayActionResult>;
}
