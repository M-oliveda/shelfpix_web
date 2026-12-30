// `prisma db seed` entry point (see prisma.config.ts). Run it inside the web container:
//   docker compose exec web npm run db:seed
import { getSeedAdmin } from "@/lib/env";
import { getLogger } from "@/lib/logger";
import { getDb } from "@/server/db";
import { seedDatabase } from "@/server/seed/seed-database";

const logger = getLogger();
const db = getDb();

try {
    const result = await seedDatabase(db, getSeedAdmin(), logger);
    logger.info("seed.completed", result);
} catch (error) {
    logger.error("seed.failed", { error: error instanceof Error ? error.message : String(error) });
    process.exitCode = 1;
} finally {
    await db.$disconnect();
}
