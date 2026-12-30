// @vitest-environment node
import { databaseName, resolveTestDatabaseUrl } from "./test-database-url";

describe("resolveTestDatabaseUrl", () => {
    it("appends _test to the DATABASE_URL database name", () => {
        const url = resolveTestDatabaseUrl({
            DATABASE_URL: "postgresql://u:p@db:5432/shelfpix?schema=public",
        });

        expect(databaseName(url)).toBe("shelfpix_test");
        expect(url).toContain("@db:5432/");
        expect(url).toContain("schema=public");
    });

    it("keeps a name that already ends in _test", () => {
        const url = resolveTestDatabaseUrl({ DATABASE_URL: "postgresql://u:p@db/app_test" });

        expect(databaseName(url)).toBe("app_test");
    });

    it("prefers TEST_DATABASE_URL", () => {
        const url = resolveTestDatabaseUrl({
            TEST_DATABASE_URL: "postgresql://u:p@ci:5432/ci_test",
            DATABASE_URL: "postgresql://u:p@db:5432/shelfpix",
        });

        expect(url).toContain("@ci:5432/ci_test");
    });

    it("falls back to the Compose database on localhost", () => {
        const url = resolveTestDatabaseUrl({});

        expect(url).toContain("@localhost:5432/shelfpix_test");
    });

    it("refuses a TEST_DATABASE_URL that is not a _test database", () => {
        expect(() =>
            resolveTestDatabaseUrl({ TEST_DATABASE_URL: "postgresql://u:p@db:5432/shelfpix" }),
        ).toThrow(/must end in "_test"/);
    });
});
