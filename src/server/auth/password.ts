import "server-only";

import { hash, verify } from "@node-rs/argon2";

/**
 * argon2id with the OWASP Password Storage baseline: 19 MiB memory, 2 passes, 1 lane. The
 * library's default algorithm is argon2id; it is not passed explicitly because `Algorithm` is an
 * ambient const enum that `isolatedModules` cannot import. The PHC string records every parameter,
 * so raising these later still verifies old hashes.
 */
export const PASSWORD_HASH_OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

/** Hashes a password into a self-describing PHC string (`$argon2id$v=19$m=…`). */
export function hashPassword(password: string): Promise<string> {
    return hash(password, PASSWORD_HASH_OPTIONS);
}

/**
 * Constant-time check of `password` against a stored hash. A malformed hash counts as a mismatch
 * rather than an error, so a corrupt row can never be told apart from a wrong password.
 */
export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
    try {
        return await verify(passwordHash, password);
    } catch {
        return false;
    }
}
