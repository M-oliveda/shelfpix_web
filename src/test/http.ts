import { randomUUID } from "node:crypto";

/**
 * Origin the integration tests run under: the same `NEXT_PUBLIC_SITE_URL` the origin check reads
 * (defaulted in `src/test/db/setup.ts`), so CI can run on any port.
 */
export const TEST_ORIGIN = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000")
    .origin;

export type TestRequestOptions = {
    method?: string;
    /** Serialized as JSON unless it is already a string. */
    body?: unknown;
    headers?: Record<string, string>;
    /** Session token sent as the `session` cookie. */
    session?: string;
    /** Client IP for the rate limiter; a fresh one per request unless given. */
    ip?: string;
};

/**
 * A real `Request` for route-handler tests: same-origin, JSON, from a unique client IP so rate
 * limits never leak between tests.
 */
export function apiRequest(path: string, options: TestRequestOptions = {}): Request {
    const { method = "GET", body, session, ip = randomUUID(), headers = {} } = options;
    const hasBody = body !== undefined;

    return new Request(`${TEST_ORIGIN}${path}`, {
        method,
        headers: {
            Origin: TEST_ORIGIN,
            "X-Forwarded-For": ip,
            ...(hasBody && { "Content-Type": "application/json" }),
            ...(session && { Cookie: `session=${session}` }),
            ...headers,
        },
        ...(hasBody && { body: typeof body === "string" ? body : JSON.stringify(body) }),
    });
}

/** The value of the `session` cookie a response sets, or undefined. */
export function sessionCookieFrom(response: Response): string | undefined {
    const header = response.headers.get("Set-Cookie") ?? "";
    return /(?:^|,\s*)session=([^;]*)/.exec(header)?.[1];
}
