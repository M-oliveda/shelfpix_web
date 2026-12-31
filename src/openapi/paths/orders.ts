import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

import { createOrderSchema, orderIdSchema, orderListQuerySchema } from "@/schemas/order";
import { IDEMPOTENCY_KEY_HEADER, idempotencyKeySchema } from "@/schemas/payment";

import { SCHEMAS, SESSION_SECURITY } from "../components";
import {
    ORDER_LIST_EXAMPLE,
    ORDER_RESPONSE_EXAMPLE,
    PAYMENT_RESPONSE_EXAMPLE,
    PRODUCT_EXAMPLE,
} from "../examples";
import { errorResponses, jsonBody, jsonResponse } from "../responses";

const TAG = "Orders";

const orderIdParams = z.object({
    id: orderIdSchema.meta({
        description: "Order id (UUID).",
        example: ORDER_RESPONSE_EXAMPLE.order.id,
    }),
});

/** `/api/v1/orders/*`: placing orders, the customer's order history, and starting a payment. */
export function registerOrderPaths(registry: OpenAPIRegistry): void {
    registry.registerPath({
        method: "post",
        path: "/api/v1/orders",
        operationId: "createOrder",
        tags: [TAG],
        summary: "Place an order",
        description:
            "Creates a `PENDING_PAYMENT` order from cart lines. Prices are recalculated on the server; any client total is ignored. 1–5 copies per line, up to 20 lines.",
        security: SESSION_SECURITY,
        request: {
            body: jsonBody(createOrderSchema, {
                items: [{ productId: PRODUCT_EXAMPLE.id, quantity: 1 }],
            }),
        },
        responses: {
            201: jsonResponse("Order created.", SCHEMAS.OrderResponse, ORDER_RESPONSE_EXAMPLE),
            ...errorResponses({
                400: ["VALIDATION_FAILED", "INVALID_JSON"],
                401: ["UNAUTHENTICATED"],
                403: ["ORIGIN_NOT_ALLOWED"],
                413: ["PAYLOAD_TOO_LARGE"],
                415: ["UNSUPPORTED_MEDIA_TYPE"],
                422: ["ORDER_EMPTY", "ORDER_INVALID_QUANTITY", "PRODUCT_UNAVAILABLE"],
            }),
        },
    });

    registry.registerPath({
        method: "get",
        path: "/api/v1/orders",
        operationId: "listMyOrders",
        tags: [TAG],
        summary: "My orders",
        description:
            "The signed-in customer's orders, newest first. `from`/`to` take an ISO date-time or a calendar date (UTC); a calendar-date `to` covers that whole day.",
        security: SESSION_SECURITY,
        request: { query: orderListQuerySchema },
        responses: {
            200: jsonResponse("A page of orders.", SCHEMAS.OrderList, ORDER_LIST_EXAMPLE),
            ...errorResponses({
                400: ["VALIDATION_FAILED"],
                401: ["UNAUTHENTICATED"],
            }),
        },
    });

    registry.registerPath({
        method: "get",
        path: "/api/v1/orders/{id}",
        operationId: "getOrder",
        tags: [TAG],
        summary: "Get an order",
        description: "An order with items, payments and payment events, for its owner or an admin.",
        security: SESSION_SECURITY,
        request: { params: orderIdParams },
        responses: {
            200: jsonResponse("The order.", SCHEMAS.OrderResponse, ORDER_RESPONSE_EXAMPLE),
            ...errorResponses({
                401: ["UNAUTHENTICATED"],
                403: ["FORBIDDEN"],
                404: ["ORDER_NOT_FOUND"],
            }),
        },
    });

    registry.registerPath({
        method: "post",
        path: "/api/v1/orders/{id}/payments",
        operationId: "startPayment",
        tags: [TAG, "Payments"],
        summary: "Start a Pix payment",
        description:
            "Creates a Pix charge in the Juntos Se Faz sandbox for the customer's own order. `Idempotency-Key` is required: repeating a key returns the same payment with 200 instead of charging again. Use a new key for a new attempt after a failed payment. Rate-limited per user.",
        security: SESSION_SECURITY,
        request: {
            params: orderIdParams,
            headers: z.object({
                [IDEMPOTENCY_KEY_HEADER]: idempotencyKeySchema.meta({
                    description:
                        "8–128 letters, digits, `-` or `_`; a UUID works. Same key, same payment.",
                    example: "6f1c2b8e-1d2c-4a8b-9c3d-2e4f5a6b7c8d",
                }),
            }),
        },
        responses: {
            201: jsonResponse(
                "Payment created.",
                SCHEMAS.PaymentResponse,
                PAYMENT_RESPONSE_EXAMPLE,
            ),
            200: jsonResponse(
                "The key was already used for this order: the same payment, not a new charge.",
                SCHEMAS.PaymentResponse,
                PAYMENT_RESPONSE_EXAMPLE,
            ),
            ...errorResponses({
                400: ["VALIDATION_FAILED"],
                401: ["UNAUTHENTICATED"],
                403: ["FORBIDDEN", "ORIGIN_NOT_ALLOWED"],
                404: ["ORDER_NOT_FOUND"],
                409: [
                    "ORDER_ALREADY_PAID",
                    "ORDER_NOT_PAYABLE",
                    "PAYMENT_IN_PROGRESS",
                    "IDEMPOTENCY_KEY_REUSED",
                ],
                429: ["RATE_LIMITED"],
                502: ["GATEWAY_ERROR"],
                503: ["GATEWAY_UNAVAILABLE", "GATEWAY_NOT_CONFIGURED"],
            }),
        },
    });
}
