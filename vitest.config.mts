import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { configDefaults, defineConfig } from "vitest/config";

const INTEGRATION_TESTS = "src/**/*.int.test.ts";

export default defineConfig({
    plugins: [react()],
    resolve: {
        tsconfigPaths: true,
        alias: {
            // Outside Next.js' `react-server` condition `server-only` throws on import. Tests run
            // server modules directly, so resolve it to the package's empty build.
            "server-only": fileURLToPath(
                new URL("./node_modules/server-only/empty.js", import.meta.url),
            ),
        },
    },
    test: {
        globals: true,
        setupFiles: ["./vitest.setup.ts"],
        restoreMocks: true,
        server: {
            deps: {
                // next-intl imports `next/navigation` without an extension, which Node's ESM
                // resolver rejects; inlining lets Vite resolve it (next-intl testing docs).
                inline: ["next-intl"],
            },
        },
        // Inline projects inherit everything above (Vitest 5 `extends: true` default); arrays such
        // as setupFiles are appended, so `include` is set per project, never at the root.
        projects: [
            {
                test: {
                    name: "unit",
                    // jsdom by default; pure server modules opt into `// @vitest-environment node` per file.
                    environment: "jsdom",
                    include: ["src/**/*.test.{ts,tsx}"],
                    exclude: [...configDefaults.exclude, INTEGRATION_TESTS],
                },
            },
            {
                test: {
                    name: "integration",
                    // Route handlers and repositories against real PostgreSQL (MASTERPLAN §11.2).
                    environment: "node",
                    include: [INTEGRATION_TESTS],
                    globalSetup: ["./src/test/db/global-setup.ts"],
                    setupFiles: ["./src/test/db/setup.ts"],
                    // One shared database, truncated before every test: files must not overlap.
                    fileParallelism: false,
                },
            },
        ],
        coverage: {
            provider: "v8",
            reporter: ["text", "html", "lcov"],
            include: ["src/**/*.{ts,tsx}"],
            exclude: [
                "src/**/*.test.{ts,tsx}",
                // Root layouts are Next.js boilerplate (<html>/<body> shell); covered by e2e, not unit-testable in jsdom.
                "src/app/[[]locale]/layout.tsx",
                "src/app/global-not-found.tsx",
                // next-intl wiring that only runs inside Next.js (root params, proxy); covered by e2e.
                "src/i18n/request.ts",
                "src/proxy.ts",
                // Boot hook only called by the Next.js server runtime; the validation it triggers is tested in env.test.ts.
                "src/instrumentation.ts",
                "src/instrumentation.node.ts",
                // Test-only helpers (jsdom browser stubs, MSW server, log capture, test DB), never shipped.
                "src/test/**",
                // Prisma Client output from `prisma generate`: third-party generated code.
                "src/generated/**",
                // Type-only declarations produce no runtime code.
                "src/**/*.d.ts",
            ],
            thresholds: {
                lines: 80,
                functions: 80,
                branches: 80,
                statements: 80,
            },
        },
    },
});
