// @vitest-environment node
import { z } from "zod";

import {
    EMAIL_MAX_LENGTH,
    loginSchema,
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
    publicUserSchema,
    registerSchema,
} from "./auth";

const valid = { name: "Ada Lovelace", email: "ada@example.com", password: "correct horse" };

function fieldErrors(result: { success: boolean; error?: z.ZodError }): Record<string, string[]> {
    if (result.success || !result.error) return {};
    return z.flattenError(result.error).fieldErrors as Record<string, string[]>;
}

describe("registerSchema", () => {
    it("accepts a valid sign-up and normalizes name and email", () => {
        expect(
            registerSchema.parse({ ...valid, name: "  Ada  ", email: "  Ada@Example.COM " }),
        ).toEqual({ name: "Ada", email: "ada@example.com", password: "correct horse" });
    });

    it("keeps the password exactly as typed", () => {
        expect(registerSchema.parse({ ...valid, password: "  spaced out  " }).password).toBe(
            "  spaced out  ",
        );
    });

    it("drops unknown keys such as a role", () => {
        expect(registerSchema.parse({ ...valid, role: "ADMIN" })).not.toHaveProperty("role");
    });

    it("requires every field", () => {
        expect(fieldErrors(registerSchema.safeParse({}))).toEqual({
            name: ["Enter your name."],
            email: ["Enter your email address."],
            password: ["Enter a password."],
        });
    });

    it("rejects a blank name and a malformed email", () => {
        expect(
            fieldErrors(registerSchema.safeParse({ ...valid, name: "   ", email: "not-an-email" })),
        ).toEqual({ name: ["Enter your name."], email: ["Enter a valid email address."] });
    });

    it("rejects an over-long email", () => {
        const email = `${"a".repeat(EMAIL_MAX_LENGTH)}@example.com`;

        expect(fieldErrors(registerSchema.safeParse({ ...valid, email })).email).toEqual([
            "Email address is too long.",
        ]);
    });

    it("enforces the password length bounds", () => {
        expect(
            fieldErrors(
                registerSchema.safeParse({
                    ...valid,
                    password: "x".repeat(PASSWORD_MIN_LENGTH - 1),
                }),
            ).password,
        ).toEqual([`Use at least ${PASSWORD_MIN_LENGTH} characters.`]);
        expect(
            registerSchema.safeParse({ ...valid, password: "x".repeat(PASSWORD_MIN_LENGTH) })
                .success,
        ).toBe(true);
        expect(
            fieldErrors(
                registerSchema.safeParse({
                    ...valid,
                    password: "x".repeat(PASSWORD_MAX_LENGTH + 1),
                }),
            ).password,
        ).toEqual([`Use at most ${PASSWORD_MAX_LENGTH} characters.`]);
    });
});

describe("loginSchema", () => {
    it("accepts any non-empty password, even below the sign-up minimum", () => {
        expect(loginSchema.parse({ email: "ADA@example.com", password: "short" })).toEqual({
            email: "ada@example.com",
            password: "short",
        });
    });

    it("requires email and password", () => {
        expect(fieldErrors(loginSchema.safeParse({ email: "", password: "" }))).toEqual({
            email: ["Enter your email address."],
            password: ["Enter your password."],
        });
    });
});

describe("publicUserSchema", () => {
    it("describes the user the API returns", () => {
        const user = {
            id: "6f1c2b8e-1d2c-4a8b-9c3d-2e4f5a6b7c8d",
            name: "Ada",
            email: "ada@example.com",
            role: "CUSTOMER",
            createdAt: "2026-12-30T12:00:00.000Z",
        };

        expect(publicUserSchema.parse(user)).toEqual(user);
        expect(publicUserSchema.safeParse({ ...user, role: "ROOT" }).success).toBe(false);
    });
});
