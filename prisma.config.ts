import { existsSync } from "node:fs";

import { defineConfig } from "prisma/config";

/**
 * Prisma CLI configuration (migrate, generate, seed). The app itself never reads this file: the
 * runtime client gets its connection string from `getEnv()` in `src/server/db.ts`.
 *
 * Prisma 7 no longer loads `.env`, so host runs load it here with Node's built-in loader. Variables
 * already set always win, so Compose (which points `DATABASE_URL` at `db`) and CI are unaffected,
 * and neither has a `.env` file anyway. `prisma generate` needs no database, so the URL may be
 * absent (Docker build, CI quality job); commands that need one fail with Prisma's own error.
 */
if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
    schema: "prisma/schema.prisma",
    migrations: {
        path: "prisma/migrations",
        seed: "tsx --conditions=react-server prisma/seed.mts",
    },
    datasource: {
        url: process.env.DATABASE_URL ?? "",
    },
});
