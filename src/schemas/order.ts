import { z } from "zod";

import { pageInfoSchema, pageQuerySchema } from "./pagination";

/** Copies of one e-book per order line (gift copies); enforced as a 422 business rule. */
export const ORDER_ITEM_MIN_QUANTITY = 1;
export const ORDER_ITEM_MAX_QUANTITY = 5;
/** Distinct lines per order; a larger payload is rejected as malformed (400). */
export const ORDER_MAX_LINES = 20;
export const ORDERS_PAGE_SIZE = 10;
export const ORDERS_MAX_PAGE_SIZE = 50;

export const ORDER_STATUSES = [
    "PENDING_PAYMENT",
    "PAID",
    "PAYMENT_FAILED",
    "CANCELLED",
    "REFUNDED",
] as const;

export type OrderStatusValue = (typeof ORDER_STATUSES)[number];

/** Payment statuses (MASTERPLAN §6.4); defined here so order payloads can type them too. */
export const PAYMENT_STATUSES = [
    "PENDING",
    "APPROVED",
    "DECLINED",
    "FAILED",
    "CANCELLED",
    "EXPIRED",
    "REFUNDED",
] as const;

export type PaymentStatusValue = (typeof PAYMENT_STATUSES)[number];

/** What caused a payment event: our gateway calls, the sandbox panel, a webhook or an admin. */
export const PAYMENT_EVENT_SOURCES = ["GATEWAY", "SIMULATION", "WEBHOOK", "ADMIN"] as const;

export type PaymentEventSourceValue = (typeof PAYMENT_EVENT_SOURCES)[number];

/**
 * Body of `POST /api/v1/orders`. Only the shape is checked here: an empty list or a quantity out
 * of range is a business-rule failure (422) decided by the order service. Prices are never
 * accepted from the client.
 */
export const createOrderSchema = z.object({
    items: z
        .array(
            z.object({
                productId: z.uuid(),
                quantity: z.number().int(),
            }),
        )
        .max(ORDER_MAX_LINES),
});

export type CreateOrderData = z.output<typeof createOrderSchema>;

/** An instant in the URL: a full ISO date-time or a calendar date (start of that day, UTC). */
const instantSchema = z
    .union([z.iso.datetime({ offset: true }), z.iso.date()])
    .transform((value) => new Date(value));

/** Query of `GET /api/v1/orders`. */
export const orderListQuerySchema = z
    .object({
        status: z.enum(ORDER_STATUSES).optional(),
        from: instantSchema.optional(),
        to: instantSchema.optional(),
    })
    .extend(pageQuerySchema(ORDERS_PAGE_SIZE, ORDERS_MAX_PAGE_SIZE).shape)
    .refine(({ from, to }) => !from || !to || from <= to, {
        path: ["to"],
        message: "dateRangeInvalid",
    });

export type OrderListQuery = z.output<typeof orderListQuerySchema>;

/** The `{id}` path parameter of order routes. */
export const orderIdSchema = z.uuid();

export const orderItemSchema = z.object({
    id: z.uuid(),
    productId: z.uuid(),
    slug: z.string(),
    title: z.string(),
    author: z.string(),
    coverUrl: z.string(),
    unitPriceCents: z.number().int().positive(),
    quantity: z.number().int().positive(),
    lineTotalCents: z.number().int().positive(),
});

export const paymentEventSchema = z.object({
    id: z.uuid(),
    fromStatus: z.enum(PAYMENT_STATUSES).nullable(),
    toStatus: z.enum(PAYMENT_STATUSES),
    source: z.enum(PAYMENT_EVENT_SOURCES),
    createdAt: z.iso.datetime(),
});

export const orderPaymentSchema = z.object({
    id: z.uuid(),
    status: z.enum(PAYMENT_STATUSES),
    method: z.string(),
    amountCents: z.number().int().positive(),
    pixCode: z.string().nullable(),
    failureReason: z.string().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    events: z.array(paymentEventSchema),
});

/** An order with items and payments, as `POST /orders` and `GET /orders/{id}` return it. */
export const orderSchema = z.object({
    id: z.uuid(),
    status: z.enum(ORDER_STATUSES),
    totalCents: z.number().int().positive(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    items: z.array(orderItemSchema),
    payments: z.array(orderPaymentSchema),
});

export type OrderDto = z.infer<typeof orderSchema>;

export const orderResponseSchema = z.object({ order: orderSchema });

export type OrderResponse = z.infer<typeof orderResponseSchema>;

/** One row of `GET /api/v1/orders`. */
export const orderSummarySchema = z.object({
    id: z.uuid(),
    status: z.enum(ORDER_STATUSES),
    totalCents: z.number().int().positive(),
    itemCount: z.number().int().nonnegative(),
    createdAt: z.iso.datetime(),
});

export type OrderSummaryDto = z.infer<typeof orderSummarySchema>;

export const orderListResponseSchema = z.object({
    items: z.array(orderSummarySchema),
    pageInfo: pageInfoSchema,
});

export type OrderListResponse = z.infer<typeof orderListResponseSchema>;
