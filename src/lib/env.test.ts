// @vitest-environment node
import { EnvValidationError, getEnv, getSeedAdmin, parseEnv, parseSeedAdmin } from "./env";

const valid = {
    APP_ENV: "local",
    NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
    DATABASE_URL: "postgresql://user:pass@localhost:5432/shelfpix?schema=public",
};

const WEBHOOK_SECRET = "w".repeat(32);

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
            PAYMENT_GATEWAY: "juntos-se-faz",
            JSF_API_BASE_URL: "https://www.juntosefaz.com.br/gateway/api/v1",
            JSF_API_TOKEN: null,
            JSF_TIMEOUT_MS: 8000,
            PAYMENTS_SIMULATION_ENABLED: true,
            WEBHOOK_SECRET: null,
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

describe("parseEnv payment settings", () => {
    it("reads the gateway settings", () => {
        const env = parseEnv({
            ...valid,
            PAYMENT_GATEWAY: "fake",
            JSF_API_BASE_URL: "http://gateway.test/api/v1",
            JSF_API_TOKEN: "token",
            JSF_TIMEOUT_MS: "2500",
            PAYMENTS_SIMULATION_ENABLED: "false",
        });

        expect(env).toMatchObject({
            PAYMENT_GATEWAY: "fake",
            JSF_API_BASE_URL: "http://gateway.test/api/v1",
            JSF_API_TOKEN: "token",
            JSF_TIMEOUT_MS: 2500,
            PAYMENTS_SIMULATION_ENABLED: false,
        });
    });

    it("boots without a gateway token", () => {
        expect(parseEnv(valid).JSF_API_TOKEN).toBeNull();
    });

    it("rejects unknown gateways, non-boolean flags and unbounded timeouts", () => {
        expect(() => parseEnv({ ...valid, PAYMENT_GATEWAY: "stripe" })).toThrow(/PAYMENT_GATEWAY/);
        expect(() => parseEnv({ ...valid, PAYMENTS_SIMULATION_ENABLED: "yes" })).toThrow(
            /PAYMENTS_SIMULATION_ENABLED/,
        );
        expect(() => parseEnv({ ...valid, JSF_TIMEOUT_MS: "600000" })).toThrow(/JSF_TIMEOUT_MS/);
    });

    it("refuses the fake gateway in production only", () => {
        expect(() =>
            parseEnv({
                ...valid,
                APP_ENV: "production",
                PAYMENT_GATEWAY: "fake",
                WEBHOOK_SECRET,
            }),
        ).toThrow(/: PAYMENT_GATEWAY$/);
        expect(() =>
            parseEnv({ ...valid, APP_ENV: "develop", PAYMENT_GATEWAY: "fake", WEBHOOK_SECRET }),
        ).not.toThrow();
    });
});

describe("parseEnv webhook secret", () => {
    it("is optional locally", () => {
        expect(parseEnv(valid).WEBHOOK_SECRET).toBeNull();
    });

    it.each(["develop", "production"])("is required in %s", (appEnv) => {
        expect(() => parseEnv({ ...valid, APP_ENV: appEnv })).toThrow(/: WEBHOOK_SECRET$/);
        expect(parseEnv({ ...valid, APP_ENV: appEnv, WEBHOOK_SECRET }).WEBHOOK_SECRET).toBe(
            WEBHOOK_SECRET,
        );
    });

    it("rejects a secret shorter than 32 characters without echoing it", () => {
        expect(() => parseEnv({ ...valid, WEBHOOK_SECRET: "too-short-secret" })).toThrow(
            /^Invalid or missing environment variables: WEBHOOK_SECRET$/,
        );
    });
});

describe("getEnv", () => {
    it("parses process.env once and caches the result", () => {
        vi.stubEnv("APP_ENV", "develop");
        vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com");
        vi.stubEnv("DATABASE_URL", "postgresql://user:pass@localhost:5432/shelfpix");
        // Required outside local; stubbed so the result never depends on the machine's .env.
        vi.stubEnv("WEBHOOK_SECRET", WEBHOOK_SECRET);

        const first = getEnv();
        vi.stubEnv("APP_ENV", "production");

        expect(first.APP_ENV).toBe("develop");
        expect(getEnv()).toBe(first);
        vi.unstubAllEnvs();
    });
});

describe("parseSeedAdmin", () => {
    const admin = { ADMIN_EMAIL: "admin@example.test", ADMIN_PASSWORD: "a-long-passphrase" };

    it("returns the credentials when both are valid", () => {
        expect(parseSeedAdmin(admin)).toEqual({
            email: "admin@example.test",
            password: "a-long-passphrase",
        });
    });

    it("is undefined when both are unset or empty", () => {
        expect(parseSeedAdmin({})).toBeUndefined();
        expect(parseSeedAdmin({ ADMIN_EMAIL: "", ADMIN_PASSWORD: "" })).toBeUndefined();
    });

    it("names the missing key when only one is set", () => {
        expect(() => parseSeedAdmin({ ADMIN_EMAIL: admin.ADMIN_EMAIL })).toThrow(
            /: ADMIN_PASSWORD$/,
        );
    });

    it("rejects short passwords and invalid emails without echoing values", () => {
        expect(() => parseSeedAdmin({ ADMIN_EMAIL: "nope", ADMIN_PASSWORD: "short" })).toThrow(
            /^Invalid or missing environment variables: ADMIN_EMAIL, ADMIN_PASSWORD$/,
        );
    });
});

describe("getSeedAdmin", () => {
    it("reads process.env", () => {
        vi.stubEnv("ADMIN_EMAIL", "");
        vi.stubEnv("ADMIN_PASSWORD", "");

        expect(getSeedAdmin()).toBeUndefined();
        vi.unstubAllEnvs();
    });
});
