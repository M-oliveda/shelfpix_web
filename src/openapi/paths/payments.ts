import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

import { paymentIdSchema, simulatePaymentSchema } from "@/schemas/payment";

import { SCHEMAS, SESSION_SECURITY } from "../components";
import {
    APPROVED_PAYMENT_RESPONSE_EXAMPLE,
    PAYMENT_RESPONSE_EXAMPLE,
    REFUNDED_PAYMENT_RESPONSE_EXAMPLE,
} from "../examples";
import { errorResponses, jsonBody, jsonResponse } from "../responses";

const TAG = "Payments";

const paymentIdParams = z.object({
    id: paymentIdSchema.meta({
        description: "Payment id (UUID).",
        example: PAYMENT_RESPONSE_EXAMPLE.payment.id,
    }),
});

const GATEWAY_ERRORS = {
    502: ["GATEWAY_ERROR"],
    503: ["GATEWAY_UNAVAILABLE", "GATEWAY_NOT_CONFIGURED"],
} as const;

/** `/api/v1/payments/*`: status polling, sandbox outcomes and admin refunds. */
export function registerPaymentPaths(registry: OpenAPIRegistry): void {
    registry.registerPath({
        method: "get",
        path: "/api/v1/payments/{id}",
        operationId: "getPayment",
        tags: [TAG],
        summary: "Get a payment",
        description:
            "Current status from our database, which is the source of truth (the gateway keeps no state). For the owner or an admin; the order page polls it every 3 s while `PENDING`.",
        security: SESSION_SECURITY,
        request: { params: paymentIdParams },
        responses: {
            200: jsonResponse("The payment.", SCHEMAS.PaymentResponse, PAYMENT_RESPONSE_EXAMPLE),
            ...errorResponses({
                401: ["UNAUTHENTICATED"],
                403: ["FORBIDDEN"],
                404: ["PAYMENT_NOT_FOUND"],
            }),
        },
    });

    registry.registerPath({
        method: "post",
        path: "/api/v1/payments/{id}/simulate",
        operationId: "simulatePayment",
        tags: [TAG],
        summary: "Simulate an outcome (sandbox)",
        description:
            "Sandbox only: drives the owner's `PENDING` payment to `approve`, `decline`, `expire` or `cancel` through the gateway action of the same name. The transition is checked before the gateway is called. 404 `SIMULATION_DISABLED` when `PAYMENTS_SIMULATION_ENABLED` is off.",
        security: SESSION_SECURITY,
        request: {
            params: paymentIdParams,
            body: jsonBody(simulatePaymentSchema, { outcome: "approve" }),
        },
        responses: {
            200: jsonResponse(
                "The payment after the outcome.",
                SCHEMAS.PaymentResponse,
                APPROVED_PAYMENT_RESPONSE_EXAMPLE,
            ),
            ...errorResponses({
                400: ["VALIDATION_FAILED", "INVALID_JSON"],
                401: ["UNAUTHENTICATED"],
                403: ["FORBIDDEN", "ORIGIN_NOT_ALLOWED"],
                404: ["PAYMENT_NOT_FOUND", "SIMULATION_DISABLED"],
                409: ["PAYMENT_INVALID_TRANSITION", "PAYMENT_NOT_READY"],
                413: ["PAYLOAD_TOO_LARGE"],
                415: ["UNSUPPORTED_MEDIA_TYPE"],
                ...GATEWAY_ERRORS,
            }),
        },
    });

    registry.registerPath({
        method: "post",
        path: "/api/v1/payments/{id}/refund",
        operationId: "refundPayment",
        tags: [TAG, "Admin"],
        summary: "Refund a payment (admin)",
        description:
            "Admins only: refunds an `APPROVED` payment through the gateway; its order becomes `REFUNDED`.",
        security: SESSION_SECURITY,
        request: { params: paymentIdParams },
        responses: {
            200: jsonResponse(
                "The refunded payment.",
                SCHEMAS.PaymentResponse,
                REFUNDED_PAYMENT_RESPONSE_EXAMPLE,
            ),
            ...errorResponses({
                401: ["UNAUTHENTICATED"],
                403: ["FORBIDDEN", "ORIGIN_NOT_ALLOWED"],
                404: ["PAYMENT_NOT_FOUND"],
                409: ["PAYMENT_INVALID_TRANSITION", "PAYMENT_NOT_READY"],
                ...GATEWAY_ERRORS,
            }),
        },
    });
}
