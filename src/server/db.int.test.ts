import { createProduct, createUser } from "@/test/factories";
import { resetDatabase } from "@/test/db/reset";

import { createPrismaClient, getDb } from "./db";

describe("getDb", () => {
    it("returns one shared client connected to the test database", async () => {
        expect(getDb()).toBe(getDb());

        const [row] = await getDb().$queryRaw<
            { name: string }[]
        >`SELECT current_database() AS name`;
        expect(row?.name).toMatch(/_test$/);
    });
});

describe("createPrismaClient", () => {
    it("builds an independent client on the pg adapter", async () => {
        const client = createPrismaClient(process.env.DATABASE_URL ?? "");
        try {
            expect(client).not.toBe(getDb());
            await expect(client.$queryRaw`SELECT 1`).resolves.toBeDefined();
        } finally {
            await client.$disconnect();
        }
    });
});

describe("schema constraints", () => {
    it("rejects non-positive prices (CHECK constraint from the migration)", async () => {
        await expect(createProduct({ priceCents: 0 })).rejects.toThrow();
    });

    it("rejects duplicate emails", async () => {
        const user = await createUser();

        await expect(createUser({ email: user.email })).rejects.toThrow();
    });
});

describe("resetDatabase", () => {
    it("empties application tables but keeps the migrations table", async () => {
        await createUser();
        await resetDatabase();

        expect(await getDb().user.count()).toBe(0);
        const [row] = await getDb().$queryRaw<{ count: bigint }[]>`
            SELECT count(*) AS count FROM _prisma_migrations`;
        expect(Number(row?.count)).toBeGreaterThan(0);
    });
});
