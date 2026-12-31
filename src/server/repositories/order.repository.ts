import "server-only";

import type { OrderStatus, Prisma } from "@/generated/prisma/client";
import type { Db } from "@/server/db";

import { createdAtRange, type Page, type PageRequest, toSkipTake } from "./pagination";
import { PAYMENT_EVENT_SELECT, PAYMENT_SELECT } from "./payment.repository";

const ORDER_SUMMARY_SELECT = {
    id: true,
    userId: true,
    status: true,
    totalCents: true,
    createdAt: true,
    updatedAt: true,
    _count: { select: { items: true } },
} satisfies Prisma.OrderSelect;

const ORDER_DETAIL_SELECT = {
    id: true,
    userId: true,
    status: true,
    totalCents: true,
    createdAt: true,
    updatedAt: true,
    items: {
        select: {
            id: true,
            productId: true,
            unitPriceCents: true,
            quantity: true,
            product: { select: { slug: true, title: true, author: true, coverUrl: true } },
        },
        orderBy: { id: "asc" },
    },
    payments: {
        select: {
            ...PAYMENT_SELECT,
            events: {
                select: PAYMENT_EVENT_SELECT,
                orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    },
} satisfies Prisma.OrderSelect;

export type OrderSummary = Prisma.OrderGetPayload<{ select: typeof ORDER_SUMMARY_SELECT }>;
export type OrderDetail = Prisma.OrderGetPayload<{ select: typeof ORDER_DETAIL_SELECT }>;

export type NewOrderItem = { productId: string; unitPriceCents: number; quantity: number };

/** Prices are computed by the order service from the database, never taken from the client. */
export type NewOrder = { userId: string; totalCents: number; items: readonly NewOrderItem[] };

export type OrderListQuery = PageRequest & { status?: OrderStatus; from?: Date; to?: Date };

/** Inserts an order and its items in one statement (nested create is atomic). */
export function createOrder(db: Db, { userId, totalCents, items }: NewOrder): Promise<OrderDetail> {
    return db.order.create({
        data: { userId, totalCents, items: { create: [...items] } },
        select: ORDER_DETAIL_SELECT,
    });
}

/** An order with items, payments and payment events. Ownership is checked by the caller. */
export function findOrderById(db: Db, id: string): Promise<OrderDetail | null> {
    return db.order.findUnique({ where: { id }, select: ORDER_DETAIL_SELECT });
}

/** A customer's orders, newest first, filtered by status and creation date. */
export async function listOrdersByUser(
    db: Db,
    userId: string,
    { status, from, to, ...page }: OrderListQuery,
): Promise<Page<OrderSummary>> {
    const range = createdAtRange(from, to);
    const where: Prisma.OrderWhereInput = {
        userId,
        ...(status && { status }),
        ...(range && { createdAt: range }),
    };
    const [items, total] = await Promise.all([
        db.order.findMany({
            where,
            select: ORDER_SUMMARY_SELECT,
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            ...toSkipTake(page),
        }),
        db.order.count({ where }),
    ]);
    return { items, total };
}

/** The columns payment creation needs, locked until the surrounding transaction ends. */
export type LockedOrder = { id: string; userId: string; status: OrderStatus; totalCents: number };

/**
 * Locks an order row (`SELECT … FOR UPDATE`) for the rest of the transaction, so two payment
 * attempts on the same order run one after the other. Must be called inside `$transaction`;
 * returns null when the order does not exist.
 */
export async function lockOrderForUpdate(db: Db, id: string): Promise<LockedOrder | null> {
    const rows = await db.$queryRaw<LockedOrder[]>`
        SELECT id, user_id AS "userId", status, total_cents AS "totalCents"
        FROM orders
        WHERE id = ${id}::uuid
        FOR UPDATE`;
    return rows[0] ?? null;
}

/** Sets the order status; called by the payment service inside the transition's transaction. */
export function updateOrderStatus(
    db: Db,
    id: string,
    status: OrderStatus,
): Promise<{ id: string; status: OrderStatus }> {
    return db.order.update({ where: { id }, data: { status }, select: { id: true, status: true } });
}
