import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettierConfig from "eslint-config-prettier";

const eslintConfig = defineConfig([
    ...nextVitals,
    ...nextTs,
    globalIgnores([
        ".next/**",
        "out/**",
        "build/**",
        "next-env.d.ts",
        // Prisma Client output (`prisma generate`), never hand-edited.
        "src/generated/**",
        // Generated test reports: linting them fails the zero-warning gate after a local test run.
        "coverage/**",
        "playwright-report/**",
        "test-results/**",
    ]),
    {
        rules: {
            // TypeScript strictness
            "@typescript-eslint/no-explicit-any": "error",
            "@typescript-eslint/no-non-null-assertion": "warn",
            "@typescript-eslint/no-unused-vars": [
                "error",
                {
                    argsIgnorePattern: "^_",
                    varsIgnorePattern: "^_",
                    caughtErrorsIgnorePattern: "^_",
                },
            ],

            // JavaScript hygiene
            "prefer-const": "error",
            "no-var": "error",
            "no-console": ["warn", { allow: ["warn", "error"] }],
            eqeqeq: ["error", "always"],
        },
    },
    {
        // Tests render components in isolation and navigate nowhere. Since the `[locale]/[...rest]`
        // catch-all, the rule flags any `<a href="/x">` fixture (e.g. Origin UI's badge test).
        files: ["**/*.test.{ts,tsx}"],
        rules: { "@next/next/no-html-link-for-pages": "off" },
    },
    // Must be last — disables ESLint rules that would conflict with Prettier
    prettierConfig,
]);

export default eslintConfig;
