import { randomUUID } from "node:crypto";

import type {
    Order,
    OrderStatus,
    Payment,
    PaymentStatus,
    Product,
    User,
} from "@/generated/prisma/client";
import { getDb } from "@/server/db";

/**
 * Test data builders for integration tests. They write through Prisma directly so tests of a
 * repository never depend on that same repository. Every value is unique per call.
 */

let sequence = 0;
const next = (): number => ++sequence;

/** Placeholder hash: real argon2 hashing is too slow for fixtures and is tested in password.test. */
export const FAKE_PASSWORD_HASH = "$argon2id$v=19$m=19456,t=2,p=1$ZmFrZQ$ZmFrZQ";

export async function createUser(
    overrides: Partial<Pick<User, "name" | "email" | "role" | "passwordHash">> = {},
): Promise<User> {
    const n = next();
    return getDb().user.create({
        data: {
            name: `Test User ${n}`,
            email: `user-${n}-${randomUUID().slice(0, 8)}@example.test`,
            passwordHash: FAKE_PASSWORD_HASH,
            ...overrides,
        },
    });
}

export async function createProduct(
    overrides: Partial<
        Pick<
            Product,
            "slug" | "title" | "author" | "description" | "priceCents" | "pages" | "isActive"
        >
    > = {},
): Promise<Product> {
    const n = next();
    return getDb().product.create({
        data: {
            slug: `test-book-${n}-${randomUUID().slice(0, 8)}`,
            title: `Test Book ${n}`,
            author: "Test Author",
            description: "A book that exists only in tests.",
            priceCents: 1990,
            coverUrl: "/covers/test.svg",
            pages: 120,
            ...overrides,
        },
    });
}

/** Creates an order for `userId` with one item per product, priced at the product's price. */
export async function createOrder(
    userId: string,
    products: readonly Product[],
    status: OrderStatus = "PENDING_PAYMENT",
): Promise<Order> {
    const totalCents = products.reduce((sum, product) => sum + product.priceCents, 0);
    return getDb().order.create({
        data: {
            userId,
            status,
            totalCents,
            items: {
                create: products.map((product) => ({
                    productId: product.id,
                    unitPriceCents: product.priceCents,
                    quantity: 1,
                })),
            },
        },
    });
}

export async function createPayment(
    order: Pick<Order, "id" | "userId" | "totalCents">,
    overrides: Partial<
        Pick<Payment, "idempotencyKey" | "providerPaymentId" | "pixCode" | "failureReason">
    > & { status?: PaymentStatus } = {},
): Promise<Payment> {
    return getDb().payment.create({
        data: {
            orderId: order.id,
            userId: order.userId,
            amountCents: order.totalCents,
            idempotencyKey: randomUUID(),
            ...overrides,
        },
    });
}
