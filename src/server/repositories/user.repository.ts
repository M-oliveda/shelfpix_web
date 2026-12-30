import "server-only";

import type { Prisma, UserRole } from "@/generated/prisma/client";
import type { Db } from "@/server/db";

/** Columns safe to return to callers; `passwordHash` is only exposed by the credentials lookup. */
export const PUBLIC_USER_SELECT = {
    id: true,
    name: true,
    email: true,
    role: true,
    createdAt: true,
} satisfies Prisma.UserSelect;

export type PublicUser = Prisma.UserGetPayload<{ select: typeof PUBLIC_USER_SELECT }>;
export type UserCredentials = PublicUser & { passwordHash: string };

export type NewUser = { name: string; email: string; passwordHash: string; role?: UserRole };

/** Inserts a user. Rejects with Prisma error `P2002` when the email is taken. */
export function createUser(db: Db, data: NewUser): Promise<PublicUser> {
    return db.user.create({ data, select: PUBLIC_USER_SELECT });
}

/**
 * Inserts the user, or updates name, password hash and role when the email exists. Used by the
 * seed to keep the admin account in step with `ADMIN_EMAIL`/`ADMIN_PASSWORD`.
 */
export function upsertUserByEmail(db: Db, data: NewUser): Promise<PublicUser> {
    const { email, ...fields } = data;
    return db.user.upsert({
        where: { email },
        create: data,
        update: fields,
        select: PUBLIC_USER_SELECT,
    });
}

export function findUserById(db: Db, id: string): Promise<PublicUser | null> {
    return db.user.findUnique({ where: { id }, select: PUBLIC_USER_SELECT });
}

/** The only lookup that returns `passwordHash`, for sign-in. Expects an already-normalized email. */
export function findUserCredentialsByEmail(db: Db, email: string): Promise<UserCredentials | null> {
    return db.user.findUnique({
        where: { email },
        select: { ...PUBLIC_USER_SELECT, passwordHash: true },
    });
}
