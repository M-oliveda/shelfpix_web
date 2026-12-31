// @vitest-environment node
import { NextResponse } from "next/server";

import {
    clearSessionCookie,
    generateSessionToken,
    hashSessionToken,
    isWellFormedSessionToken,
    readSessionToken,
    SESSION_COOKIE_NAME,
    setSessionCookie,
} from "./session";

const env = vi.hoisted(() => ({ APP_ENV: "local", SESSION_TTL_DAYS: 7 }));
vi.mock("@/lib/env", () => ({ getEnv: () => env }));

describe("session tokens", () => {
    it("are 43 base64url characters and unique", () => {
        const tokens = new Set(Array.from({ length: 50 }, generateSessionToken));

        expect(tokens.size).toBe(50);
        for (const token of tokens) expect(isWellFormedSessionToken(token)).toBe(true);
    });

    it("hash to a stable SHA-256 hex digest", () => {
        expect(hashSessionToken("abc")).toBe(
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
        );
    });

    it.each(["", "short", `${"a".repeat(42)}=`, `${"a".repeat(44)}`, `${"a".repeat(42)}/`])(
        "rejects the malformed token %j",
        (value) => {
            expect(isWellFormedSessionToken(value)).toBe(false);
        },
    );
});

describe("readSessionToken", () => {
    it("finds the session cookie among others", () => {
        const headers = new Headers({ Cookie: `theme=light; ${SESSION_COOKIE_NAME}=tok=en ; a=b` });

        expect(readSessionToken(headers)).toBe("tok=en");
    });

    it("returns undefined without a session cookie", () => {
        expect(readSessionToken(new Headers())).toBeUndefined();
        expect(readSessionToken(new Headers({ Cookie: "sessionx=1; broken" }))).toBeUndefined();
    });
});

describe("session cookie", () => {
    const expiresAt = new Date("2027-01-06T12:00:00.000Z");

    it("is httpOnly, SameSite=Lax, site-wide, and not Secure on local HTTP", () => {
        env.APP_ENV = "local";
        const response = NextResponse.json({});

        setSessionCookie(response, { token: "tok", expiresAt });
        const header = response.headers.get("Set-Cookie") ?? "";

        expect(header).toContain(`${SESSION_COOKIE_NAME}=tok`);
        expect(header).toContain("HttpOnly");
        expect(header).toMatch(/SameSite=lax/i);
        expect(header).toContain("Path=/");
        expect(header).toContain("Expires=Wed, 06 Jan 2027 12:00:00 GMT");
        expect(header).not.toContain("Secure");
    });

    it("is Secure outside local development", () => {
        env.APP_ENV = "production";
        const response = NextResponse.json({});

        setSessionCookie(response, { token: "tok", expiresAt });

        expect(response.headers.get("Set-Cookie")).toContain("Secure");
        env.APP_ENV = "local";
    });

    it("is cleared with an empty value and Max-Age=0", () => {
        const response = new NextResponse(null, { status: 204 });

        clearSessionCookie(response);
        const header = response.headers.get("Set-Cookie") ?? "";

        expect(header).toContain(`${SESSION_COOKIE_NAME}=;`);
        expect(header).toContain("Max-Age=0");
        expect(header).toContain("HttpOnly");
    });
});
