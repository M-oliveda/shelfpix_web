import "server-only";

import { cookies } from "next/headers";
import { connection } from "next/server";

import type { UserRole } from "@/generated/prisma/client";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { type Db, getDb } from "@/server/db";
import type { PublicUser } from "@/server/repositories/user.repository";

import { readSessionToken, SESSION_COOKIE_NAME, validateSessionToken } from "./session";

/**
 * The signed-in user of an API request.
 *
 * @throws {UnauthorizedError} when the session cookie is missing, unknown or expired.
 */
export async function requireUser(request: Request, db: Db = getDb()): Promise<PublicUser> {
    const user = await validateSessionToken(db, readSessionToken(request.headers));
    if (!user) throw new UnauthorizedError();
    return user;
}

/**
 * Authorization by role; the role always comes from the database, never from the client.
 *
 * @throws {ForbiddenError} when `user` lacks `role`.
 */
export function requireRole(user: PublicUser, role: UserRole): void {
    if (user.role !== role) throw new ForbiddenError();
}

/**
 * The signed-in user for Server Components, or null. It reads the request's cookies, so with Cache
 * Components the caller must sit inside a `<Suspense>` boundary.
 */
export async function getCurrentUser(db: Db = getDb()): Promise<PublicUser | null> {
    const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
    // Session expiry compares against the current time, which Cache Components only allows at
    // request time: `connection()` marks this as such, even in the dev-time prerender check.
    await connection();
    return validateSessionToken(db, token);
}
