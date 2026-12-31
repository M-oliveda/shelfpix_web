import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

import { buildSecurityHeaders } from "./src/lib/security-headers";

// CSP and security headers (MASTERPLAN §10); `next dev` additionally allows eval.
const securityHeaders = buildSecurityHeaders({ isDev: process.env.NODE_ENV === "development" });

const nextConfig: NextConfig = {
    // Self-contained server.js for the Docker `app` target.
    output: "standalone",
    poweredByHeader: false,
    cacheComponents: true,
    images: {
        // AVIF first, WebP fallback. `qualities` is required since Next.js 16.
        formats: ["image/avif", "image/webp"],
        qualities: [75],
    },
    partialPrefetching: true,
    experimental: {
        // `app/global-not-found.tsx`: 404 for URLs outside every locale (the root layout is `[locale]`).
        globalNotFound: true,
    },
    turbopack: {
        rules: {
            "*.css": {
                loaders: ["@tailwindcss/turbopack"],
                as: "*.css",
            },
        },
    },
    async headers() {
        return [{ source: "/:path*", headers: securityHeaders }];
    },
};

// Wires `src/i18n/request.ts` into next-intl (MASTERPLAN §6.7).
const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
