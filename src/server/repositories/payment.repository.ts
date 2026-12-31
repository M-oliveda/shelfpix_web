import "server-only";

import type { PaymentEventSource, PaymentStatus, Prisma } from "@/generated/prisma/client";
import type { Db } from "@/server/db";

import { createdAtRange, type Page, type PageRequest, toSkipTake } from "./pagination";

export const PAYMENT_EVENT_SELECT = {
    id: true,
    fromStatus: true,
    toStatus: true,
    source: true,
    correlationId: true,
    createdAt: true,
} satisfies Prisma.PaymentEventSelect;

export const PAYMENT_SELECT = {
    id: true,
    orderId: true,
    userId: true,
    provider: true,
    providerPaymentId: true,
    method: true,
    status: true,
    amountCents: true,
    pixCode: true,
    failureReason: true,
    createdAt: true,
    updatedAt: true,
} satisfies Prisma.PaymentSelect;

const PAYMENT_WITH_EVENTS_SELECT = {
    ...PAYMENT_SELECT,
    order: { select: { status: true } },
    events: { select: PAYMENT_EVENT_SELECT, orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
} satisfies Prisma.PaymentSelect;

const TRANSACTION_SELECT = {
    ...PAYMENT_SELECT,
    order: { select: { id: true, status: true } },
    user: { select: { id: true, name: true, email: true } },
} satisfies Prisma.PaymentSelect;

export type PaymentView = Prisma.PaymentGetPayload<{ select: typeof PAYMENT_SELECT }>;
export type PaymentEventView = Prisma.PaymentEventGetPayload<{
    select: typeof PAYMENT_EVENT_SELECT;
}>;
export type PaymentWithEvents = Prisma.PaymentGetPayload<{
    select: typeof PAYMENT_WITH_EVENTS_SELECT;
}>;
export type TransactionView = Prisma.PaymentGetPayload<{ select: typeof TRANSACTION_SELECT }>;

export type NewPayment = {
    orderId: string;
    userId: string;
    amountCents: number;
    idempotencyKey: string;
};

export type PaymentTransition = {
    id: string;
    from: PaymentStatus;
    to: PaymentStatus;
    failureReason?: string | null;
};

export type NewPaymentEvent = {
    paymentId: string;
    fromStatus: PaymentStatus | null;
    toStatus: PaymentStatus;
    source: PaymentEventSource;
    correlationId?: string | null;
};

export type TransactionQuery = PageRequest & {
    status?: PaymentStatus;
    from?: Date;
    to?: Date;
    email?: string;
};

/**
 * Inserts a `PENDING` Pix payment. Rejects with Prisma error `P2002` when this user already used
 * the idempotency key: the service then returns the existing payment instead.
 */
export function createPayment(db: Db, data: NewPayment): Promise<PaymentView> {
    return db.payment.create({ data, select: PAYMENT_SELECT });
}

export function findPaymentByIdempotencyKey(
    db: Db,
    userId: string,
    idempotencyKey: string,
): Promise<PaymentView | null> {
    return db.payment.findUnique({
        where: { userId_idempotencyKey: { userId, idempotencyKey } },
        select: PAYMENT_SELECT,
    });
}

/** A payment with its order's status and its event timeline (oldest first). */
export function findPaymentById(db: Db, id: string): Promise<PaymentWithEvents | null> {
    return db.payment.findUnique({ where: { id }, select: PAYMENT_WITH_EVENTS_SELECT });
}

/** A payment by the gateway's id (`provider_payment_id`, unique), as webhooks refer to it. */
export function findPaymentByProviderId(
    db: Db,
    providerPaymentId: string,
): Promise<PaymentView | null> {
    return db.payment.findUnique({ where: { providerPaymentId }, select: PAYMENT_SELECT });
}

/** The order's open (`PENDING`) payment, if any: an order has at most one at a time. */
export function findPendingPaymentForOrder(db: Db, orderId: string): Promise<PaymentView | null> {
    return db.payment.findFirst({
        where: { orderId, status: "PENDING" },
        select: PAYMENT_SELECT,
        orderBy: { createdAt: "desc" },
    });
}

/** Stores what the gateway returned for a created charge, without changing the status. */
export function attachGatewayCharge(
    db: Db,
    id: string,
    charge: { providerPaymentId: string; pixCode: string },
): Promise<PaymentView> {
    return db.payment.update({ where: { id }, data: charge, select: PAYMENT_SELECT });
}

/**
 * Compare-and-set status change: updates only while the payment is still in `from`, so two
 * concurrent transitions cannot both win. Returns null when the payment was not in `from` (or does
 * not exist). Allowed pairs are decided by the state machine, not here.
 */
export async function transitionPaymentStatus(
    db: Db,
    { id, from, to, failureReason }: PaymentTransition,
): Promise<PaymentView | null> {
    const { count } = await db.payment.updateMany({
        where: { id, status: from },
        data: { status: to, ...(failureReason !== undefined && { failureReason }) },
    });
    if (count === 0) return null;
    return db.payment.findUnique({ where: { id }, select: PAYMENT_SELECT });
}

export function createPaymentEvent(db: Db, data: NewPaymentEvent): Promise<PaymentEventView> {
    return db.paymentEvent.create({ data, select: PAYMENT_EVENT_SELECT });
}

/** Admin transaction list, newest first, filtered by status, date range and customer email. */
export async function listTransactions(
    db: Db,
    { status, from, to, email, ...page }: TransactionQuery,
): Promise<Page<TransactionView>> {
    const term = email?.trim();
    const range = createdAtRange(from, to);
    const where: Prisma.PaymentWhereInput = {
        ...(status && { status }),
        ...(range && { createdAt: range }),
        ...(term && { user: { email: { contains: term, mode: "insensitive" } } }),
    };
    const [items, total] = await Promise.all([
        db.payment.findMany({
            where,
            select: TRANSACTION_SELECT,
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            ...toSkipTake(page),
        }),
        db.payment.count({ where }),
    ]);
    return { items, total };
}
