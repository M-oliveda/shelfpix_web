import "server-only";

import { randomBytes } from "node:crypto";

import { ConflictError, InvalidCredentialsError } from "@/lib/errors";
import type { LoginData, RegisterData } from "@/schemas/auth";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { createSessionForUser, type IssuedSession, revokeSession } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { isUniqueConstraintError } from "@/server/repositories/prisma-errors";
import {
    createUser,
    findUserCredentialsByEmail,
    type PublicUser,
} from "@/server/repositories/user.repository";

type DbClient = ReturnType<typeof getDb>;

/** A signed-in user together with the session just issued for them. */
export type AuthResult = { user: PublicUser; session: IssuedSession };

let dummyHash: Promise<string> | undefined;

/**
 * A real argon2id hash of a random secret, computed once. Sign-in verifies against it when the
 * email is unknown, so both paths cost one argon2 verification and response time does not reveal
 * which emails have accounts.
 */
function getDummyHash(): Promise<string> {
    dummyHash ??= hashPassword(randomBytes(32).toString("base64url"));
    return dummyHash;
}

/**
 * Creates a customer account and signs it in. The user and session rows are written in one
 * transaction, so a failure never leaves an account without the session the caller expects.
 *
 * @throws {ConflictError} `EMAIL_TAKEN` when the email already has an account.
 */
export async function registerUser(
    input: RegisterData,
    db: DbClient = getDb(),
): Promise<AuthResult> {
    const passwordHash = await hashPassword(input.password);

    try {
        return await db.$transaction(async (tx) => {
            const user = await createUser(tx, {
                name: input.name,
                email: input.email,
                passwordHash,
            });
            const session = await createSessionForUser(tx, user.id);
            return { user, session };
        });
    } catch (error) {
        if (isUniqueConstraintError(error)) {
            throw new ConflictError("EMAIL_TAKEN", "An account with this email already exists.");
        }
        throw error;
    }
}

/**
 * Verifies credentials and starts a new session.
 *
 * @throws {InvalidCredentialsError} for an unknown email or a wrong password, indistinguishably.
 */
export async function loginUser(input: LoginData, db: DbClient = getDb()): Promise<AuthResult> {
    const credentials = await findUserCredentialsByEmail(db, input.email);
    const isValid = await verifyPassword(
        credentials?.passwordHash ?? (await getDummyHash()),
        input.password,
    );

    if (!credentials || !isValid) throw new InvalidCredentialsError();

    const { passwordHash: _passwordHash, ...user } = credentials;
    const session = await createSessionForUser(db, user.id);
    return { user, session };
}

/** Ends the session behind `token`; true when one existed. */
export function logoutUser(token: string | undefined, db: DbClient = getDb()): Promise<boolean> {
    return revokeSession(db, token);
}
