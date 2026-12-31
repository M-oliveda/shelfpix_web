import "server-only";

import { ForbiddenError, NotFoundError, UnprocessableError } from "@/lib/errors";
import {
    ORDER_ITEM_MAX_QUANTITY,
    ORDER_ITEM_MIN_QUANTITY,
    type OrderListQuery,
} from "@/schemas/order";
import { type PageInfo, toPageInfo } from "@/schemas/pagination";
import { type Db, getDb } from "@/server/db";
import {
    createOrder,
    findOrderById,
    listOrdersByUser,
    type NewOrderItem,
    type OrderDetail,
    type OrderSummary,
} from "@/server/repositories/order.repository";
import { findProductsForPricing } from "@/server/repositories/product.repository";
import type { PublicUser } from "@/server/repositories/user.repository";

/** A cart line as the client sends it: no price, ever. */
export type OrderLineInput = { productId: string; quantity: number };

/** One page of a customer's orders. */
export type OrderPage = { items: OrderSummary[]; pageInfo: PageInfo };

/**
 * Creates a `PENDING_PAYMENT` order for `userId`. Duplicate lines are merged; every price is
 * read from the database and the total is computed here, in integer cents (MASTERPLAN §10).
 *
 * @throws {UnprocessableError} `ORDER_EMPTY` without lines, `ORDER_INVALID_QUANTITY` when a
 *   merged quantity is outside 1–{@link ORDER_ITEM_MAX_QUANTITY}, and `PRODUCT_UNAVAILABLE`
 *   (with `details.productIds`) when a product is unknown or inactive.
 */
export async function placeOrder(
    userId: string,
    lines: readonly OrderLineInput[],
    db: Db = getDb(),
): Promise<OrderDetail> {
    if (lines.length === 0) {
        throw new UnprocessableError("ORDER_EMPTY", "An order needs at least one item.");
    }

    const quantities = mergeLines(lines);
    const outOfRange = [...quantities]
        .filter(([, quantity]) => !isAllowedQuantity(quantity))
        .map(([productId]) => productId);
    if (outOfRange.length > 0) {
        throw new UnprocessableError(
            "ORDER_INVALID_QUANTITY",
            `Quantity must be between ${ORDER_ITEM_MIN_QUANTITY} and ${ORDER_ITEM_MAX_QUANTITY}.`,
            { productIds: outOfRange },
        );
    }

    const products = new Map(
        (await findProductsForPricing(db, [...quantities.keys()])).map((product) => [
            product.id,
            product,
        ]),
    );

    const items: NewOrderItem[] = [];
    const unavailable: string[] = [];
    for (const [productId, quantity] of quantities) {
        const product = products.get(productId);
        if (product?.isActive) {
            items.push({ productId, unitPriceCents: product.priceCents, quantity });
        } else {
            unavailable.push(productId);
        }
    }
    if (unavailable.length > 0) {
        throw new UnprocessableError(
            "PRODUCT_UNAVAILABLE",
            "Some products are no longer available.",
            { productIds: unavailable },
        );
    }

    const totalCents = items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);

    return createOrder(db, { userId, totalCents, items });
}

/** The customer's own orders, newest first, with filters and pagination. */
export async function listMyOrders(
    userId: string,
    query: OrderListQuery,
    db: Db = getDb(),
): Promise<OrderPage> {
    const { items, total } = await listOrdersByUser(db, userId, query);
    return { items, pageInfo: toPageInfo(query.page, query.pageSize, total) };
}

/**
 * An order as `user` may see it: their own, or any order for an `ADMIN`.
 *
 * @throws {NotFoundError} `ORDER_NOT_FOUND` when the order does not exist.
 * @throws {ForbiddenError} when the order belongs to another customer.
 */
export async function getOrderForUser(
    orderId: string,
    user: Pick<PublicUser, "id" | "role">,
    db: Db = getDb(),
): Promise<OrderDetail> {
    const order = await findOrderById(db, orderId);
    if (!order) throw orderNotFound();
    if (order.userId !== user.id && user.role !== "ADMIN") throw new ForbiddenError();
    return order;
}

/** The error for a missing order, shared with id validation in the routes. */
export function orderNotFound(): NotFoundError {
    return new NotFoundError("ORDER_NOT_FOUND", "Order not found.");
}

function mergeLines(lines: readonly OrderLineInput[]): Map<string, number> {
    const quantities = new Map<string, number>();
    for (const { productId, quantity } of lines) {
        quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
    }
    return quantities;
}

function isAllowedQuantity(quantity: number): boolean {
    return quantity >= ORDER_ITEM_MIN_QUANTITY && quantity <= ORDER_ITEM_MAX_QUANTITY;
}
