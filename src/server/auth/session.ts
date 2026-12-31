import "server-only";

import { createHash, randomBytes } from "node:crypto";

import type { NextResponse } from "next/server";

import { getEnv } from "@/lib/env";
import type { Db } from "@/server/db";
import {
    createSession,
    deleteSessionByTokenHash,
    findSessionByTokenHash,
} from "@/server/repositories/session.repository";
import type { PublicUser } from "@/server/repositories/user.repository";

/** Name of the session cookie (MASTERPLAN §7). */
export const SESSION_COOKIE_NAME = "session";

const TOKEN_BYTES = 32;
/** base64url of 32 bytes: 43 characters, no padding. */
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/** A freshly issued session: the raw token goes to the cookie, never to the database. */
export type IssuedSession = { token: string; expiresAt: Date };

/** 32 random bytes from the CSPRNG, base64url-encoded (MASTERPLAN §10). */
export function generateSessionToken(): string {
    return randomBytes(TOKEN_BYTES).toString("base64url");
}

/** SHA-256 hex digest of a token: what the `sessions.token_hash` column stores. */
export function hashSessionToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}

/** Cheap shape check, so a garbage cookie never costs a database round trip. */
export function isWellFormedSessionToken(value: string): boolean {
    return TOKEN_PATTERN.test(value);
}

/** Starts a session for `userId` that lasts `SESSION_TTL_DAYS`. */
export async function createSessionForUser(
    db: Db,
    userId: string,
    now: Date = new Date(),
): Promise<IssuedSession> {
    const token = generateSessionToken();
    const expiresAt = new Date(now.getTime() + getEnv().SESSION_TTL_DAYS * DAY_MS);
    await createSession(db, { userId, tokenHash: hashSessionToken(token), expiresAt });
    return { token, expiresAt };
}

/**
 * The user behind a session token, or null when the token is malformed, unknown or expired. An
 * expired session is deleted on sight.
 */
export async function validateSessionToken(
    db: Db,
    token: string | undefined,
    now: Date = new Date(),
): Promise<PublicUser | null> {
    if (!token || !isWellFormedSessionToken(token)) return null;

    const tokenHash = hashSessionToken(token);
    const session = await findSessionByTokenHash(db, tokenHash);
    if (!session) return null;

    if (session.expiresAt.getTime() <= now.getTime()) {
        await deleteSessionByTokenHash(db, tokenHash);
        return null;
    }
    return session.user;
}

/** Ends the session with this token; true when one existed. */
export async function revokeSession(db: Db, token: string | undefined): Promise<boolean> {
    if (!token || !isWellFormedSessionToken(token)) return false;
    return deleteSessionByTokenHash(db, hashSessionToken(token));
}

/** The session token from a `Cookie` request header, if any. */
export function readSessionToken(headers: Headers): string | undefined {
    const cookieHeader = headers.get("Cookie");
    if (!cookieHeader) return undefined;

    for (const pair of cookieHeader.split(";")) {
        const separator = pair.indexOf("=");
        if (separator === -1) continue;
        if (pair.slice(0, separator).trim() === SESSION_COOKIE_NAME) {
            return pair.slice(separator + 1).trim();
        }
    }
    return undefined;
}

/**
 * Cookie attributes (MASTERPLAN §10): `httpOnly`, `SameSite=Lax`, whole-site path, and `Secure`
 * everywhere except local HTTP development.
 */
function baseCookieOptions(): {
    httpOnly: true;
    sameSite: "lax";
    secure: boolean;
    path: "/";
} {
    return { httpOnly: true, sameSite: "lax", secure: getEnv().APP_ENV !== "local", path: "/" };
}

/** Writes the session cookie, expiring together with the session. */
export function setSessionCookie(response: NextResponse, session: IssuedSession): void {
    response.cookies.set(SESSION_COOKIE_NAME, session.token, {
        ...baseCookieOptions(),
        expires: session.expiresAt,
    });
}

/** Tells the browser to drop the session cookie. */
export function clearSessionCookie(response: NextResponse): void {
    response.cookies.set(SESSION_COOKIE_NAME, "", { ...baseCookieOptions(), maxAge: 0 });
}
