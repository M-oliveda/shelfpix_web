import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { Db } from "@/server/db";

export type NewWebhookEvent = {
    eventId: string;
    /** The parsed event: never the raw body, and nothing secret. */
    payload: Prisma.InputJsonObject;
};

/**
 * Records a webhook event once (MASTERPLAN §10). Returns false when `eventId` was already
 * recorded. `ON CONFLICT DO NOTHING` (via `skipDuplicates`) keeps a surrounding transaction
 * usable, which catching a unique-key error would not: PostgreSQL aborts the transaction on
 * the error. A concurrent insert of the same id waits for the other transaction and then
 * counts 0.
 */
export async function recordWebhookEvent(db: Db, event: NewWebhookEvent): Promise<boolean> {
    const { count } = await db.webhookEvent.createMany({
        data: [{ eventId: event.eventId, payload: event.payload }],
        skipDuplicates: true,
    });
    return count === 1;
}

/** A recorded event, for tests and support. */
export function findWebhookEvent(
    db: Db,
    eventId: string,
): Promise<{ eventId: string; payload: Prisma.JsonValue; processedAt: Date } | null> {
    return db.webhookEvent.findUnique({ where: { eventId } });
}
