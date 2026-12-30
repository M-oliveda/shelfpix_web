import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { Db } from "@/server/db";

import { PUBLIC_USER_SELECT } from "./user.repository";

const SESSION_WITH_USER_SELECT = {
    id: true,
    expiresAt: true,
    user: { select: PUBLIC_USER_SELECT },
} satisfies Prisma.SessionSelect;

export type SessionWithUser = Prisma.SessionGetPayload<{ select: typeof SESSION_WITH_USER_SELECT }>;

export type NewSession = { userId: string; tokenHash: string; expiresAt: Date };

/** Stores a session by the hash of its token; the raw token never reaches the database. */
export function createSession(db: Db, data: NewSession): Promise<{ id: string; expiresAt: Date }> {
    return db.session.create({ data, select: { id: true, expiresAt: true } });
}

/** Looks a session up by token hash, expired or not: expiry is the session service's decision. */
export function findSessionByTokenHash(db: Db, tokenHash: string): Promise<SessionWithUser | null> {
    return db.session.findUnique({ where: { tokenHash }, select: SESSION_WITH_USER_SELECT });
}

/** Deletes the session with this token hash; true when one existed. */
export async function deleteSessionByTokenHash(db: Db, tokenHash: string): Promise<boolean> {
    const { count } = await db.session.deleteMany({ where: { tokenHash } });
    return count > 0;
}

/** Removes sessions that expired at or before `now`; returns how many were deleted. */
export async function deleteExpiredSessions(db: Db, now: Date): Promise<number> {
    const { count } = await db.session.deleteMany({ where: { expiresAt: { lte: now } } });
    return count;
}
