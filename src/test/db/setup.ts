import { inject } from "vitest";

import { resetDatabase } from "./reset";

// Runs in every integration worker before the test file is imported, so the first `getEnv()` call
// (and therefore `getDb()`) sees the test database. The other two keys are only defaulted for
// host runs; Compose and CI already set them.
process.env.DATABASE_URL = inject("databaseUrl");
process.env.APP_ENV ||= "local";
process.env.NEXT_PUBLIC_SITE_URL ||= "http://localhost:3000";

beforeEach(async () => {
    await resetDatabase();
});

afterAll(async () => {
    const { getDb } = await import("@/server/db");
    await getDb().$disconnect();
});
