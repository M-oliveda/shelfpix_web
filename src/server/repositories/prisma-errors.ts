import "server-only";

import { Prisma } from "@/generated/prisma/client";

/**
 * True when `error` is a unique-constraint violation (Prisma `P2002`). Lets services turn
 * duplicates into domain errors without importing Prisma themselves.
 */
export function isUniqueConstraintError(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
