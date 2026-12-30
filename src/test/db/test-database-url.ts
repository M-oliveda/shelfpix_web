/** Fallback when neither variable is set: the Compose `db` service as seen from the host. */
const HOST_DATABASE_URL = "postgresql://shelfpix:shelfpix@localhost:5432/shelfpix";

const TEST_SUFFIX = "_test";

/**
 * Resolves the integration-test database. `TEST_DATABASE_URL` wins; otherwise the database name of
 * `DATABASE_URL` gets a `_test` suffix, so tests share the server but never the dev data.
 *
 * Throws unless the database name ends in `_test`: tests truncate every table, and this guard is
 * what keeps a misconfigured run away from a real database.
 */
export function resolveTestDatabaseUrl(env: Record<string, string | undefined>): string {
    const url = new URL(env.TEST_DATABASE_URL || env.DATABASE_URL || HOST_DATABASE_URL);
    const name = url.pathname.replace(/^\//, "");

    if (!env.TEST_DATABASE_URL && !name.endsWith(TEST_SUFFIX)) {
        url.pathname = `/${name}${TEST_SUFFIX}`;
    }
    if (!url.pathname.endsWith(TEST_SUFFIX)) {
        throw new Error(
            `Refusing to run integration tests: database name must end in "${TEST_SUFFIX}".`,
        );
    }

    return url.toString();
}

/** Database name of a PostgreSQL URL, e.g. `shelfpix_test`. */
export function databaseName(databaseUrl: string): string {
    return decodeURIComponent(new URL(databaseUrl).pathname.replace(/^\//, ""));
}
