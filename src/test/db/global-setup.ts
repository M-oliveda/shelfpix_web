import { execFileSync } from "node:child_process";

import { PrismaPg } from "@prisma/adapter-pg";
import type { TestProject } from "vitest/node";

import { PrismaClient } from "@/generated/prisma/client";

import { databaseName, resolveTestDatabaseUrl } from "./test-database-url";

declare module "vitest" {
    export interface ProvidedContext {
        databaseUrl: string;
    }
}

/**
 * Runs once per `integration` project run: creates the test database when missing and applies
 * every migration with `prisma migrate deploy` (the same command the pipeline uses), then hands
 * the URL to the test workers.
 */
export default async function setup(project: TestProject): Promise<void> {
    const databaseUrl = resolveTestDatabaseUrl(process.env);
    const name = databaseName(databaseUrl);

    // CREATE DATABASE cannot target the database being created: connect to the maintenance one.
    const maintenanceUrl = new URL(databaseUrl);
    maintenanceUrl.pathname = "/postgres";
    const admin = new PrismaClient({
        adapter: new PrismaPg({ connectionString: maintenanceUrl.toString() }),
    });
    try {
        const existing = await admin.$queryRaw<{ datname: string }[]>`
            SELECT datname FROM pg_database WHERE datname = ${name}`;
        if (existing.length === 0) {
            // Identifiers cannot be bound as parameters; `name` passed the `_test` guard and is quoted.
            await admin.$executeRawUnsafe(`CREATE DATABASE "${name.replaceAll('"', '""')}"`);
        }
    } finally {
        await admin.$disconnect();
    }

    try {
        execFileSync("npx", ["--no-install", "prisma", "migrate", "deploy"], {
            env: { ...process.env, DATABASE_URL: databaseUrl },
            stdio: "pipe",
        });
    } catch (error) {
        const output = (error as { stdout?: Buffer; stderr?: Buffer }) ?? {};
        throw new Error(
            `prisma migrate deploy failed for the test database:\n${output.stdout ?? ""}${output.stderr ?? ""}`,
        );
    }

    project.provide("databaseUrl", databaseUrl);
}
