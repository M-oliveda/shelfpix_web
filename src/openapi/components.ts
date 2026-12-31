import { z } from "zod";

import { transactionListResponseSchema, transactionSchema } from "@/schemas/admin";
import { publicUserSchema, userResponseSchema } from "@/schemas/auth";
import { productListResponseSchema, productResponseSchema, productSchema } from "@/schemas/catalog";
import { apiErrorSchema } from "@/schemas/error";
import {
    orderItemSchema,
    orderListResponseSchema,
    orderPaymentSchema,
    orderResponseSchema,
    orderSchema,
    orderSummarySchema,
    paymentEventSchema,
} from "@/schemas/order";
import { pageInfoSchema } from "@/schemas/pagination";
import { paymentResponseSchema, paymentSchema } from "@/schemas/payment";

/**
 * Shared schemas as named OpenAPI components. Zod's own `.meta({ id })` turns each into a
 * `$ref` under `components/schemas`, so `src/schemas` stays free of OpenAPI-specific calls.
 * `.meta` returns a copy: validation keeps using the originals.
 */
export const SCHEMAS = {
    ApiError: apiErrorSchema.meta({
        id: "ApiError",
        description:
            "Error body of every failure. `code` is stable; `message` is English and meant for API consumers; `correlationId` matches the `X-Correlation-ID` header.",
    }),
    PageInfo: pageInfoSchema.meta({ id: "PageInfo", description: "Pagination of a list." }),
    User: publicUserSchema.meta({ id: "User", description: "A user. Never the password hash." }),
    UserResponse: userResponseSchema.meta({ id: "UserResponse" }),
    Product: productSchema.meta({
        id: "Product",
        description: "An active e-book. Prices are integer cents (BRL).",
    }),
    ProductResponse: productResponseSchema.meta({ id: "ProductResponse" }),
    ProductList: productListResponseSchema.meta({ id: "ProductList" }),
    OrderItem: orderItemSchema.meta({
        id: "OrderItem",
        description: "An order line; the unit price is frozen at checkout.",
    }),
    PaymentEvent: paymentEventSchema.meta({
        id: "PaymentEvent",
        description: "One status change of a payment (audit trail).",
    }),
    OrderPayment: orderPaymentSchema.meta({
        id: "OrderPayment",
        description: "A payment attempt of an order, with its events.",
    }),
    Order: orderSchema.meta({ id: "Order", description: "An order with items and payments." }),
    OrderResponse: orderResponseSchema.meta({ id: "OrderResponse" }),
    OrderSummary: orderSummarySchema.meta({
        id: "OrderSummary",
        description: "A row of My orders.",
    }),
    OrderList: orderListResponseSchema.meta({ id: "OrderList" }),
    Payment: paymentSchema.meta({
        id: "Payment",
        description:
            "A Pix payment with its order's id and status, so a polling client can follow both.",
    }),
    PaymentResponse: paymentResponseSchema.meta({ id: "PaymentResponse" }),
    Transaction: transactionSchema.meta({
        id: "Transaction",
        description: "A payment attempt across all customers (admin view). Never the Pix code.",
    }),
    TransactionList: transactionListResponseSchema.meta({ id: "TransactionList" }),
    HealthStatus: z
        .object({ status: z.enum(["ok", "unavailable"]) })
        .meta({ id: "HealthStatus", description: "Probe result." }),
} as const;

/** Security scheme names used in `security` requirements. */
export const SESSION_COOKIE_SCHEME = "sessionCookie";
export const WEBHOOK_SIGNATURE_SCHEME = "webhookSignature";

/** `security` requirement of every route that needs a signed-in user. */
export const SESSION_SECURITY = [{ [SESSION_COOKIE_SCHEME]: [] }];

/** Reusable response header components. */
export const CORRELATION_ID_HEADER_COMPONENT = "CorrelationId";
export const RETRY_AFTER_HEADER_COMPONENT = "RetryAfter";
