// @vitest-environment node
import { EnvValidationError, getEnv, parseEnv } from "./env";

const valid = {
    APP_ENV: "local",
    NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
    DATABASE_URL: "postgresql://user:pass@localhost:5432/shelfpix?schema=public",
};

describe("parseEnv", () => {
    it("applies defaults for optional values", () => {
        expect(parseEnv(valid)).toEqual({
            APP_ENV: "local",
            NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
            PORT: 3000,
            LOG_LEVEL: "info",
            DATABASE_URL: "postgresql://user:pass@localhost:5432/shelfpix?schema=public",
            SESSION_TTL_DAYS: 7,
            AUTH_RATE_LIMIT_MAX: 10,
            AUTH_RATE_LIMIT_WINDOW_MS: 600_000,
        });
    });

    it("coerces numeric strings", () => {
        const env = parseEnv({ ...valid, PORT: "8080", AUTH_RATE_LIMIT_MAX: "20" });

        expect(env.PORT).toBe(8080);
        expect(env.AUTH_RATE_LIMIT_MAX).toBe(20);
    });

    it("treats empty strings as unset", () => {
        expect(parseEnv({ ...valid, LOG_LEVEL: "" }).LOG_LEVEL).toBe("info");
    });

    it("throws a typed error naming every invalid key", () => {
        const parse = () =>
            parseEnv({
                APP_ENV: "qa",
                NEXT_PUBLIC_SITE_URL: "not-a-url",
                PORT: "-1",
                DATABASE_URL: "postgresql://user:pass@localhost:5432/shelfpix",
            });

        expect(parse).toThrow(EnvValidationError);
        try {
            parse();
        } catch (error) {
            expect((error as EnvValidationError).keys).toEqual([
                "APP_ENV",
                "NEXT_PUBLIC_SITE_URL",
                "PORT",
            ]);
        }
    });

    it("never includes values in the error message", () => {
        expect(() => parseEnv({ ...valid, APP_ENV: "super-secret-value" })).toThrow(
            /^Invalid or missing environment variables: APP_ENV$/,
        );
    });

    it("reports missing required keys", () => {
        expect(() => parseEnv({})).toThrow(/APP_ENV, NEXT_PUBLIC_SITE_URL, DATABASE_URL/);
    });

    it("accepts both postgres URL schemes and rejects other protocols", () => {
        const withUrl = (DATABASE_URL: string) => () => parseEnv({ ...valid, DATABASE_URL });

        expect(withUrl("postgres://u:p@db:5432/shelfpix")).not.toThrow();
        expect(withUrl("postgresql://u:p@db:5432/shelfpix")).not.toThrow();
        expect(withUrl("mysql://u:p@db:3306/shelfpix")).toThrow(/^.*: DATABASE_URL$/);
    });

    it("bounds the session lifetime", () => {
        expect(parseEnv({ ...valid, SESSION_TTL_DAYS: "30" }).SESSION_TTL_DAYS).toBe(30);
        expect(() => parseEnv({ ...valid, SESSION_TTL_DAYS: "0" })).toThrow(/SESSION_TTL_DAYS/);
        expect(() => parseEnv({ ...valid, SESSION_TTL_DAYS: "365" })).toThrow(/SESSION_TTL_DAYS/);
    });
});

describe("getEnv", () => {
    it("parses process.env once and caches the result", () => {
        vi.stubEnv("APP_ENV", "develop");
        vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com");
        vi.stubEnv("DATABASE_URL", "postgresql://user:pass@localhost:5432/shelfpix");

        const first = getEnv();
        vi.stubEnv("APP_ENV", "production");

        expect(first.APP_ENV).toBe("develop");
        expect(getEnv()).toBe(first);
        vi.unstubAllEnvs();
    });
});
