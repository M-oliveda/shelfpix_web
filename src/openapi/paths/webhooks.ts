import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";

import { gatewayWebhookSchema, webhookAckSchema } from "@/schemas/webhook";

import { WEBHOOK_SIGNATURE_SCHEME } from "../components";
import { errorResponses, jsonBody, jsonResponse } from "../responses";

/** `/api/v1/webhooks/*`: signed events from the payment gateway. */
export function registerWebhookPaths(registry: OpenAPIRegistry): void {
    registry.registerPath({
        method: "post",
        path: "/api/v1/webhooks/juntos-se-faz",
        operationId: "receiveGatewayWebhook",
        tags: ["Webhooks"],
        summary: "Receive a gateway event",
        description: `Payment status changes pushed by the gateway. The Juntos Se Faz sandbox sends no webhooks today, so this receiver implements Shelfpix's own contract and is ready for when it does.

**Signature.** \`X-Webhook-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>" keyed with WEBHOOK_SECRET>\`. \`t\` must be within 300 s of the server clock; several \`v1\` values are accepted during a secret rotation. Swagger UI cannot compute it: run \`docker compose exec web npm run webhook:sign -- <gateway payment id> <status>\`, then paste the printed signature under **Authorize → webhookSignature** and the printed body, unchanged, as the request body (or run the printed cURL command). The signature is valid for 5 minutes.

**Processing.** One transaction records \`eventId\` (deduplication) and moves the payment, its order and its audit trail (source \`WEBHOOK\`). Outcomes, all answered with 200: \`applied\`; \`duplicate\` (event already processed); \`ignored\` (unknown gateway payment, status already current, or a change the state machine forbids). A 409 means the payment changed concurrently: retry.`,
        security: [{ [WEBHOOK_SIGNATURE_SCHEME]: [] }],
        request: {
            body: jsonBody(gatewayWebhookSchema, {
                eventId: "evt_01JH8Z3K4M5N6P7Q8R9S",
                type: "payment.status_changed",
                data: { paymentId: "payments_8f2c1d", status: "approved" },
                occurredAt: "2026-12-31T12:01:30Z",
            }),
        },
        responses: {
            200: jsonResponse(
                "Event acknowledged; `outcome` says what was done.",
                webhookAckSchema.meta({ id: "WebhookAck" }),
                { received: true, outcome: "applied" },
            ),
            ...errorResponses({
                400: ["INVALID_JSON", "VALIDATION_FAILED"],
                401: ["WEBHOOK_SIGNATURE_INVALID"],
                409: ["PAYMENT_INVALID_TRANSITION"],
                413: ["PAYLOAD_TOO_LARGE"],
                415: ["UNSUPPORTED_MEDIA_TYPE"],
                503: ["WEBHOOK_NOT_CONFIGURED"],
            }),
        },
    });
}
