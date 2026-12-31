// Prints a signed cURL command for the payment webhook (MASTERPLAN §7), since Swagger UI cannot
// compute HMAC signatures. Run it where the app's environment is set, e.g. inside the container:
//   docker compose exec web npm run webhook:sign -- <gateway payment id> <status> [event id]
// <gateway payment id> is the payment's `provider_payment_id` (`payments_…`), not Shelfpix's id.
// The secret itself is never printed; the signature expires after 5 minutes.
import { randomUUID } from "node:crypto";

import { getEnv } from "@/lib/env";
import { gatewayWebhookSchema } from "@/schemas/webhook";
import { signWebhookPayload, WEBHOOK_SIGNATURE_HEADER } from "@/server/payments/webhook-signature";

const USAGE = "Usage: npm run webhook:sign -- <gateway payment id> <status> [event id]\n";

function fail(message: string): never {
    process.stderr.write(`${message}\n${USAGE}`);
    process.exit(1);
}

/** Wraps a value in single quotes for POSIX shells. */
function shellQuote(value: string): string {
    return `'${value.replaceAll("'", `'"'"'`)}'`;
}

const [paymentId, status, eventId = `evt_${randomUUID()}`] = process.argv.slice(2);
if (!paymentId || !status) fail("Missing arguments.");

const env = getEnv();
if (env.WEBHOOK_SECRET === null) fail("WEBHOOK_SECRET is not set.");

const parsed = gatewayWebhookSchema.safeParse({
    eventId,
    type: "payment.status_changed",
    data: { paymentId, status },
    occurredAt: new Date().toISOString(),
});
if (!parsed.success) {
    fail(`Invalid event: ${parsed.error.issues.map((issue) => issue.path.join(".")).join(", ")}`);
}

const body = JSON.stringify(parsed.data);
const signature = signWebhookPayload(env.WEBHOOK_SECRET, body);
const url = new URL("/api/v1/webhooks/juntos-se-faz", env.NEXT_PUBLIC_SITE_URL).toString();

process.stdout.write(
    [
        `curl -i -X POST ${shellQuote(url)} \\`,
        `  -H 'Content-Type: application/json' \\`,
        `  -H ${shellQuote(`${WEBHOOK_SIGNATURE_HEADER}: ${signature}`)} \\`,
        `  --data-raw ${shellQuote(body)}`,
        "",
    ].join("\n"),
);
