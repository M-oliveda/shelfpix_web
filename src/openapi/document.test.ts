// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import SwaggerParser from "@apidevtools/swagger-parser";
import type { RouteConfig } from "@asteasolutions/zod-to-openapi";
import type { OpenAPIV3_1 } from "openapi-types";
import { ZodType } from "zod";

import { SESSION_COOKIE_SCHEME, WEBHOOK_SIGNATURE_SCHEME } from "./components";
import { buildRegistry, generateOpenApiDocument, getOpenApiDocument } from "./document";

const APP_DIR = join(process.cwd(), "src", "app");
const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
const WEBHOOK_OPERATION = "post /api/v1/webhooks/juntos-se-faz";
/** Routes without a session: everything else must declare the session cookie. */
const PUBLIC_OPERATIONS = new Set([
    WEBHOOK_OPERATION,
    "post /api/v1/auth/register",
    "post /api/v1/auth/login",
    "get /api/v1/products",
    "get /api/v1/products/{slug}",
    "get /api/v1/openapi.json",
    "get /health",
    "get /ready",
]);

/** `route.ts` files below `dir`, recursively. */
function findRouteFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return findRouteFiles(path);
        return entry.name === "route.ts" ? [path] : [];
    });
}

/** `"<method> <path>"` for every HTTP method each route file exports, in OpenAPI path syntax. */
function implementedOperations(): string[] {
    return findRouteFiles(APP_DIR)
        .filter((file) => !file.includes(`${sep}[locale]${sep}`))
        .flatMap((file) => {
            const routePath =
                `/${relative(APP_DIR, file).split(sep).slice(0, -1).join("/")}`.replace(
                    /\[([^\]]+)\]/g,
                    "{$1}",
                );
            const source = readFileSync(file, "utf8");
            return HTTP_METHODS.filter((method) =>
                new RegExp(`export (const|async function|function) ${method}\\b`).test(source),
            ).map((method) => `${method.toLowerCase()} ${routePath}`);
        });
}

type Operation = OpenAPIV3_1.OperationObject;

function documentedOperations(): Array<[string, Operation]> {
    const document = generateOpenApiDocument() as OpenAPIV3_1.Document;
    return Object.entries(document.paths ?? {}).flatMap(([path, item]) =>
        Object.entries(item ?? {})
            .filter(([method]) => HTTP_METHODS.some((known) => known.toLowerCase() === method))
            .map(([method, operation]): [string, Operation] => [
                `${method} ${path}`,
                operation as Operation,
            ]),
    );
}

function registeredRoutes(): RouteConfig[] {
    return buildRegistry().definitions.flatMap((definition) =>
        definition.type === "route" ? [definition.route] : [],
    );
}

describe("OpenAPI document", () => {
    it("is a valid OpenAPI 3.1 document", async () => {
        const document = structuredClone(generateOpenApiDocument()) as OpenAPIV3_1.Document;
        await expect(SwaggerParser.validate(document)).resolves.toBeDefined();
    });

    it("would be rejected by the validator if it were broken", async () => {
        const document = structuredClone(generateOpenApiDocument()) as OpenAPIV3_1.Document;
        const broken = { ...document, info: { title: "Shelfpix API" } };
        await expect(SwaggerParser.validate(broken as OpenAPIV3_1.Document)).rejects.toThrow();
    });

    it("documents exactly the operations the route handlers implement", () => {
        const documented = documentedOperations().map(([key]) => key);
        expect(documented.sort()).toEqual(implementedOperations().sort());
    });

    it("gives every operation a unique id, a summary, a tag and an English description", () => {
        const operations = documentedOperations().map(([, operation]) => operation);
        const ids = operations.map((operation) => operation.operationId);

        expect(new Set(ids).size).toBe(operations.length);
        for (const operation of operations) {
            expect(operation.operationId).toMatch(/^[a-z][A-Za-z]+$/);
            expect(operation.summary).toBeTruthy();
            expect(operation.description).toBeTruthy();
            expect(operation.tags?.length).toBeGreaterThan(0);
        }
    });

    it("requires the session cookie on every non-public operation, and only there", () => {
        for (const [key, operation] of documentedOperations()) {
            const isProtected = operation.security?.some((item) => SESSION_COOKIE_SCHEME in item);
            expect({ key, isProtected: Boolean(isProtected) }).toEqual({
                key,
                isProtected: !PUBLIC_OPERATIONS.has(key),
            });
        }
    });

    it("lists 401 on every protected operation and a success response on all", () => {
        for (const [key, operation] of documentedOperations()) {
            const statuses = Object.keys(operation.responses ?? {});
            expect(statuses.some((status) => status.startsWith("2"))).toBe(true);
            if (!PUBLIC_OPERATIONS.has(key))
                expect({ key, statuses }).toMatchObject({
                    statuses: expect.arrayContaining(["401"]),
                });
        }
    });

    it("requires the Idempotency-Key header to start a payment", () => {
        const [, operation] = documentedOperations().find(
            ([key]) => key === "post /api/v1/orders/{id}/payments",
        ) ?? ["", {}];
        const parameters = (operation.parameters ?? []) as OpenAPIV3_1.ParameterObject[];

        expect(parameters).toContainEqual(
            expect.objectContaining({ name: "Idempotency-Key", in: "header", required: true }),
        );
        expect(Object.keys(operation.responses ?? {})).toEqual(
            expect.arrayContaining(["200", "201", "409"]),
        );
    });

    it("declares the cookie and webhook signature security schemes", () => {
        const document = generateOpenApiDocument() as OpenAPIV3_1.Document;
        expect(document.components?.securitySchemes?.[SESSION_COOKIE_SCHEME]).toEqual(
            expect.objectContaining({ type: "apiKey", in: "cookie", name: "session" }),
        );
        expect(document.components?.securitySchemes?.[WEBHOOK_SIGNATURE_SCHEME]).toEqual(
            expect.objectContaining({ type: "apiKey", in: "header", name: "X-Webhook-Signature" }),
        );
    });

    it("requires a signature, not a session, on the webhook", () => {
        const [, operation] = documentedOperations().find(([key]) => key === WEBHOOK_OPERATION) ?? [
            "",
            {},
        ];
        expect(operation.security).toEqual([{ [WEBHOOK_SIGNATURE_SCHEME]: [] }]);
        expect(Object.keys(operation.responses ?? {})).toEqual(
            expect.arrayContaining(["200", "400", "401"]),
        );
    });

    it("shows examples that pass their own schemas", () => {
        let checked = 0;
        for (const route of registeredRoutes()) {
            const contents = [
                route.request?.body?.content,
                ...Object.values(route.responses).map((response) =>
                    "content" in response ? response.content : null,
                ),
            ];
            for (const content of contents) {
                const media = content?.["application/json"];
                if (!media || !("schema" in media) || !(media.schema instanceof ZodType)) continue;
                if (media.example === null || media.example === undefined) continue;
                const result = media.schema.safeParse(media.example);
                expect({ path: route.path, ok: result.success }).toEqual({
                    path: route.path,
                    ok: true,
                });
                checked += 1;
            }
        }
        expect(checked).toBeGreaterThan(20);
    });

    it("is generated once and reused", () => {
        expect(getOpenApiDocument()).toBe(getOpenApiDocument());
    });
});
