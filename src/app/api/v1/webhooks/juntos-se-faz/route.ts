import { NextResponse } from "next/server";

import { getEnv } from "@/lib/env";
import {
    GatewayUnavailableError,
    MalformedJsonError,
    UnauthorizedError,
    ValidationError,
} from "@/lib/errors";
import { gatewayWebhookSchema, type WebhookAck } from "@/schemas/webhook";
import { readJsonText, toFieldErrors } from "@/server/http/json-body";
import { withRoute } from "@/server/http/route";
import {
    verifyWebhookSignature,
    WEBHOOK_SIGNATURE_HEADER,
} from "@/server/payments/webhook-signature";
import { handleGatewayWebhook } from "@/server/services/webhook.service";

/**
 * `POST /api/v1/webhooks/juntos-se-faz`: signed payment events from the gateway (MASTERPLAN §7,
 * §10). The signature is checked over the raw body before anything is parsed, so an unsigned
 * caller learns nothing about the payload format. Server-to-server and cookie-less, hence no
 * `Origin` check. Every handled event is acknowledged with 200 and its outcome.
 */
export const POST = withRoute(async ({ request, correlationId, logger }) => {
    const secret = getEnv().WEBHOOK_SECRET;
    if (secret === null) {
        throw new GatewayUnavailableError({
            code: "WEBHOOK_NOT_CONFIGURED",
            message: "The webhook receiver is not configured.",
        });
    }

    const body = await readJsonText(request);

    const signature = verifyWebhookSignature({
        header: request.headers.get(WEBHOOK_SIGNATURE_HEADER),
        body,
        secret,
    });
    if (!signature.isValid) {
        logger.warn("webhook.signature_rejected", { reason: signature.reason });
        throw new UnauthorizedError(
            "WEBHOOK_SIGNATURE_INVALID",
            "The webhook signature is missing, invalid or expired.",
        );
    }

    let data: unknown;
    try {
        data = JSON.parse(body);
    } catch {
        throw new MalformedJsonError();
    }
    const parsed = gatewayWebhookSchema.safeParse(data);
    if (!parsed.success) throw new ValidationError(toFieldErrors(parsed.error));

    const outcome = await handleGatewayWebhook(parsed.data, { correlationId, logger });

    return NextResponse.json({ received: true, outcome } satisfies WebhookAck, {
        headers: { "Cache-Control": "no-store" },
    });
});
