// @vitest-environment node
import type { Db } from "@/server/db";
import { captureLogs } from "@/test/capture-logs";

import { isDatabaseReady } from "./health.service";

vi.mock("@/lib/env", () => ({
    getEnv: () => ({ APP_ENV: "local", LOG_LEVEL: "info" }),
}));

const getDb = vi.hoisted(() => vi.fn());
vi.mock("@/server/db", () => ({ getDb }));

/** Minimal stand-in for the Prisma client: the ping only uses `$queryRaw`. */
const fakeDb = (queryRaw: () => Promise<unknown>): Db => ({ $queryRaw: queryRaw }) as unknown as Db;

describe("isDatabaseReady", () => {
    it("is true when the ping succeeds", async () => {
        await expect(isDatabaseReady(fakeDb(async () => [{ "?column?": 1 }]))).resolves.toBe(true);
    });

    it("uses the shared client when none is given", async () => {
        const queryRaw = vi.fn(async () => []);
        getDb.mockReturnValue(fakeDb(queryRaw));

        await expect(isDatabaseReady()).resolves.toBe(true);
        expect(queryRaw).toHaveBeenCalledOnce();
    });

    it("is false and logs only the error name when the ping fails", async () => {
        const output = captureLogs();
        const secret = new Error("connect ECONNREFUSED postgresql://user:secret@db:5432");
        secret.name = "PrismaClientKnownRequestError";

        await expect(isDatabaseReady(fakeDb(async () => Promise.reject(secret)))).resolves.toBe(
            false,
        );

        const [line] = output.lines();
        expect(line).toMatchObject({
            level: "warn",
            message: "readiness.database_unavailable",
            error: "PrismaClientKnownRequestError",
        });
        expect(JSON.stringify(output.lines())).not.toContain("secret");
    });

    it("is false when the client cannot even be created", async () => {
        captureLogs();
        getDb.mockImplementation(() => {
            throw "invalid env";
        });

        await expect(isDatabaseReady()).resolves.toBe(false);
    });

    it("is false when the database does not answer in time", async () => {
        const output = captureLogs();
        const hanging = fakeDb(() => new Promise(() => undefined));

        await expect(isDatabaseReady(hanging, 10)).resolves.toBe(false);
        expect(output.lines()[0]).toMatchObject({ error: "Error", timeoutMs: 10 });
    });
});
