import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";

import { SCHEMAS } from "../components";

const TAG = "System";

/** Probes and the OpenAPI document itself. */
export function registerSystemPaths(registry: OpenAPIRegistry): void {
    registry.registerPath({
        method: "get",
        path: "/health",
        operationId: "getHealth",
        tags: [TAG],
        summary: "Liveness probe",
        description: "200 while the process is up. No dependencies are checked.",
        responses: {
            200: {
                description: "Alive.",
                content: {
                    "application/json": { schema: SCHEMAS.HealthStatus, example: { status: "ok" } },
                },
            },
        },
    });

    registry.registerPath({
        method: "get",
        path: "/ready",
        operationId: "getReadiness",
        tags: [TAG],
        summary: "Readiness probe",
        description: "200 while PostgreSQL answers, 503 otherwise.",
        responses: {
            200: {
                description: "Ready to serve traffic.",
                content: {
                    "application/json": { schema: SCHEMAS.HealthStatus, example: { status: "ok" } },
                },
            },
            503: {
                description: "The database is unreachable.",
                content: {
                    "application/json": {
                        schema: SCHEMAS.HealthStatus,
                        example: { status: "unavailable" },
                    },
                },
            },
        },
    });

    registry.registerPath({
        method: "get",
        path: "/api/v1/openapi.json",
        operationId: "getOpenApiDocument",
        tags: [TAG],
        summary: "OpenAPI document",
        description:
            "This OpenAPI 3.1 document, generated from the Zod schemas that validate requests.",
        responses: {
            200: {
                description: "The OpenAPI document.",
                content: { "application/json": { schema: { type: "object" } } },
            },
        },
    });
}
