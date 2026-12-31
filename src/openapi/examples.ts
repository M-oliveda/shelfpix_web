import type { TransactionListResponse } from "@/schemas/admin";
import type { PublicUserDto, UserResponse } from "@/schemas/auth";
import type { ProductDto, ProductListResponse, ProductResponse } from "@/schemas/catalog";
import type { OrderDto, OrderListResponse, OrderResponse } from "@/schemas/order";
import type { PaymentDto, PaymentResponse } from "@/schemas/payment";

type OrderPaymentDto = OrderDto["payments"][number];

/**
 * Example payloads shown in Swagger UI. Typed against the DTOs so they cannot drift from the
 * schemas; `document.test.ts` also parses each one with its Zod schema.
 */
const USER_ID = "0194f1c2-7a3b-7c4d-8e5f-6a7b8c9d0e1f";
const PRODUCT_ID = "0194f1c2-7a3b-7c4d-8e5f-1a2b3c4d5e6f";
const ORDER_ID = "0194f1c3-1b2c-7d3e-9f4a-5b6c7d8e9f0a";
const PAYMENT_ID = "0194f1c3-2c3d-7e4f-8a5b-6c7d8e9f0a1b";
const CREATED_AT = "2026-12-31T12:00:00.000Z";
const PAID_AT = "2026-12-31T12:01:30.000Z";
const REFUNDED_AT = "2026-12-31T15:00:00.000Z";

export const USER_EXAMPLE = {
    id: USER_ID,
    name: "Ada Lovelace",
    email: "ada@example.com",
    role: "CUSTOMER",
    createdAt: CREATED_AT,
} satisfies PublicUserDto;

export const USER_RESPONSE_EXAMPLE = { user: USER_EXAMPLE } satisfies UserResponse;

export const PRODUCT_EXAMPLE = {
    id: PRODUCT_ID,
    slug: "practical-typescript",
    title: "Practical TypeScript",
    author: "Jane Doe",
    description: "A hands-on guide to typing real-world applications.",
    priceCents: 4990,
    coverUrl: "/covers/practical-typescript.svg",
    pages: 320,
} satisfies ProductDto;

export const PRODUCT_RESPONSE_EXAMPLE = { product: PRODUCT_EXAMPLE } satisfies ProductResponse;

export const PRODUCT_LIST_EXAMPLE = {
    items: [PRODUCT_EXAMPLE],
    pageInfo: { page: 1, pageSize: 12, total: 1, totalPages: 1 },
} satisfies ProductListResponse;

const ORDER_PAYMENT_EXAMPLE = {
    id: PAYMENT_ID,
    status: "PENDING",
    method: "PIX",
    amountCents: 4990,
    pixCode: "SIMULATED_PIX_NOT_PAYABLE_0194f1c3",
    failureReason: null,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    events: [
        {
            id: "0194f1c3-3d4e-7f5a-9b6c-7d8e9f0a1b2c",
            fromStatus: null,
            toStatus: "PENDING",
            source: "GATEWAY",
            createdAt: CREATED_AT,
        },
    ],
} satisfies OrderPaymentDto;

export const PAYMENT_EXAMPLE = {
    ...ORDER_PAYMENT_EXAMPLE,
    orderId: ORDER_ID,
    orderStatus: "PENDING_PAYMENT",
} satisfies PaymentDto;

export const PAYMENT_RESPONSE_EXAMPLE = { payment: PAYMENT_EXAMPLE } satisfies PaymentResponse;

export const APPROVED_PAYMENT_RESPONSE_EXAMPLE = {
    payment: {
        ...PAYMENT_EXAMPLE,
        orderStatus: "PAID",
        status: "APPROVED",
        updatedAt: PAID_AT,
        events: [
            ...PAYMENT_EXAMPLE.events,
            {
                id: "0194f1c3-4e5f-7a6b-8c7d-8e9f0a1b2c3d",
                fromStatus: "PENDING",
                toStatus: "APPROVED",
                source: "SIMULATION",
                createdAt: PAID_AT,
            },
        ],
    },
} satisfies PaymentResponse;

export const REFUNDED_PAYMENT_RESPONSE_EXAMPLE = {
    payment: {
        ...APPROVED_PAYMENT_RESPONSE_EXAMPLE.payment,
        orderStatus: "REFUNDED",
        status: "REFUNDED",
        updatedAt: REFUNDED_AT,
        events: [
            ...APPROVED_PAYMENT_RESPONSE_EXAMPLE.payment.events,
            {
                id: "0194f1c3-5f6a-7b7c-9d8e-9f0a1b2c3d4e",
                fromStatus: "APPROVED",
                toStatus: "REFUNDED",
                source: "ADMIN",
                createdAt: REFUNDED_AT,
            },
        ],
    },
} satisfies PaymentResponse;

export const ORDER_RESPONSE_EXAMPLE = {
    order: {
        id: ORDER_ID,
        status: "PENDING_PAYMENT",
        totalCents: 4990,
        createdAt: CREATED_AT,
        updatedAt: CREATED_AT,
        items: [
            {
                id: "0194f1c3-1b2c-7d3e-9f4a-000000000001",
                productId: PRODUCT_ID,
                slug: PRODUCT_EXAMPLE.slug,
                title: PRODUCT_EXAMPLE.title,
                author: PRODUCT_EXAMPLE.author,
                coverUrl: PRODUCT_EXAMPLE.coverUrl,
                unitPriceCents: 4990,
                quantity: 1,
                lineTotalCents: 4990,
            },
        ],
        payments: [ORDER_PAYMENT_EXAMPLE],
    },
} satisfies OrderResponse;

export const ORDER_LIST_EXAMPLE = {
    items: [
        {
            id: ORDER_ID,
            status: "PENDING_PAYMENT",
            totalCents: 4990,
            itemCount: 1,
            createdAt: CREATED_AT,
        },
    ],
    pageInfo: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
} satisfies OrderListResponse;

export const TRANSACTION_LIST_EXAMPLE = {
    items: [
        {
            id: PAYMENT_ID,
            status: "APPROVED",
            method: "PIX",
            amountCents: 4990,
            failureReason: null,
            createdAt: CREATED_AT,
            updatedAt: PAID_AT,
            order: { id: ORDER_ID, status: "PAID" },
            customer: { id: USER_ID, name: USER_EXAMPLE.name, email: USER_EXAMPLE.email },
        },
    ],
    pageInfo: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
} satisfies TransactionListResponse;
