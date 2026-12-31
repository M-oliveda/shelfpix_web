import { OpenAPIRegistry, OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";

import packageJson from "../../package.json";

import {
    CORRELATION_ID_HEADER_COMPONENT,
    RETRY_AFTER_HEADER_COMPONENT,
    SESSION_COOKIE_SCHEME,
    WEBHOOK_SIGNATURE_SCHEME,
} from "./components";
import { registerAdminPaths } from "./paths/admin";
import { registerAuthPaths } from "./paths/auth";
import { registerCatalogPaths } from "./paths/catalog";
import { registerOrderPaths } from "./paths/orders";
import { registerPaymentPaths } from "./paths/payments";
import { registerSystemPaths } from "./paths/system";
import { registerWebhookPaths } from "./paths/webhooks";

/** The generated document's type, as the generator returns it. */
export type OpenApiDocument = ReturnType<OpenApiGeneratorV31["generateDocument"]>;

const API_DESCRIPTION = `REST API of **Shelfpix**, an e-book storefront with Pix payments through the Juntos Se Faz **sandbox** gateway. No real money moves; Pix codes are not payable.

**Signing in.** Call \`POST /api/v1/auth/login\` (or \`/auth/register\`) with **Try it out**. The response sets the \`session\` cookie and the browser sends it with every later request, so protected operations work without filling in the lock icon.

**Conventions.** JSON everywhere. Money is integer cents (BRL). Errors share one body (\`ApiError\`) with a stable \`code\`. Every response carries \`X-Correlation-ID\`; send your own to correlate logs. State-changing requests from browsers must come from this site's origin.`;

/** Registers every component and path of the API. */
export function buildRegistry(): OpenAPIRegistry {
    const registry = new OpenAPIRegistry();

    registry.registerComponent("securitySchemes", SESSION_COOKIE_SCHEME, {
        type: "apiKey",
        in: "cookie",
        name: "session",
        description:
            "Session cookie set by `POST /auth/login` and `POST /auth/register` (HttpOnly: scripts cannot read it).",
    });
    registry.registerComponent("securitySchemes", WEBHOOK_SIGNATURE_SCHEME, {
        type: "apiKey",
        in: "header",
        name: "X-Webhook-Signature",
        description:
            '`t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>" keyed with WEBHOOK_SECRET>`.',
    });
    registry.registerComponent("headers", CORRELATION_ID_HEADER_COMPONENT, {
        description: "Request correlation id: the one sent by the client, or a generated UUID.",
        schema: { type: "string" },
    });
    registry.registerComponent("headers", RETRY_AFTER_HEADER_COMPONENT, {
        description: "Seconds to wait before retrying.",
        schema: { type: "integer", minimum: 1 },
    });

    registerAuthPaths(registry);
    registerCatalogPaths(registry);
    registerOrderPaths(registry);
    registerPaymentPaths(registry);
    registerAdminPaths(registry);
    registerWebhookPaths(registry);
    registerSystemPaths(registry);

    return registry;
}

/** Generates the OpenAPI 3.1 document of the API from the registry. */
export function generateOpenApiDocument(): OpenApiDocument {
    const generator = new OpenApiGeneratorV31(buildRegistry().definitions);
    return generator.generateDocument({
        openapi: "3.1.0",
        info: {
            title: "Shelfpix API",
            version: packageJson.version,
            description: API_DESCRIPTION,
            license: { name: "AGPL-3.0-only", identifier: "AGPL-3.0-only" },
        },
        servers: [{ url: "/", description: "This server" }],
        tags: [
            { name: "Auth", description: "Accounts and sessions." },
            { name: "Catalog", description: "The public e-book catalog." },
            { name: "Orders", description: "Orders of the signed-in customer." },
            { name: "Payments", description: "Pix payments (sandbox) and their status." },
            { name: "Admin", description: "Back-office operations, admins only." },
            { name: "Webhooks", description: "Signed events from the payment gateway." },
            { name: "System", description: "Probes and this document." },
        ],
    });
}

let cached: OpenApiDocument | null = null;

/** The OpenAPI document, generated once per process (it only changes with the code). */
export function getOpenApiDocument(): OpenApiDocument {
    cached ??= generateOpenApiDocument();
    return cached;
}
