import { z } from "zod";

import { SEARCH_MAX_LENGTH } from "./catalog";

/**
 * Password policy for customer accounts: the same 12-character floor as `ADMIN_PASSWORD`. The
 * ceiling bounds the argon2 work a single request can cause.
 */
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;
export const NAME_MAX_LENGTH = 100;
/** RFC 5321 path limit. */
export const EMAIL_MAX_LENGTH = 254;

export const USER_ROLES = ["CUSTOMER", "ADMIN"] as const;

/**
 * Validation messages are stable keys of the `validation` namespace in `messages/*.json`, not
 * sentences: the API returns them in `details.fieldErrors` and the UI translates them
 * (MASTERPLAN §6.7). These values fill the keys' placeholders.
 */
export const VALIDATION_VALUES = {
    nameMax: NAME_MAX_LENGTH,
    passwordMin: PASSWORD_MIN_LENGTH,
    passwordMax: PASSWORD_MAX_LENGTH,
    searchMax: SEARCH_MAX_LENGTH,
} as const;

/** Email as stored: trimmed and lowercased, so sign-in is case-insensitive. */
export const emailSchema = z
    .string({ error: "emailRequired" })
    .trim()
    .toLowerCase()
    .min(1, "emailRequired")
    .max(EMAIL_MAX_LENGTH, "emailTooLong")
    .pipe(z.email("emailInvalid"));

/** Body of `POST /api/v1/auth/register`, shared by the sign-up form. */
export const registerSchema = z.object({
    name: z
        .string({ error: "nameRequired" })
        .trim()
        .min(1, "nameRequired")
        .max(NAME_MAX_LENGTH, "nameTooLong"),
    email: emailSchema,
    password: z
        .string({ error: "newPasswordRequired" })
        .min(PASSWORD_MIN_LENGTH, "passwordTooShort")
        .max(PASSWORD_MAX_LENGTH, "passwordTooLong"),
});

/**
 * Body of `POST /api/v1/auth/login`, shared by the sign-in form. The password only needs to be
 * present: applying the sign-up policy here would reveal it and lock out older accounts.
 */
export const loginSchema = z.object({
    email: emailSchema,
    password: z
        .string({ error: "passwordRequired" })
        .min(1, "passwordRequired")
        .max(PASSWORD_MAX_LENGTH, "passwordTooLong"),
});

/** The user as the API returns it: never the password hash. */
export const publicUserSchema = z.object({
    id: z.uuid(),
    name: z.string(),
    email: z.email(),
    role: z.enum(USER_ROLES),
    createdAt: z.iso.datetime(),
});

/** Response of `register`, `login` and `me`. */
export const userResponseSchema = z.object({ user: publicUserSchema });

export type RegisterInput = z.input<typeof registerSchema>;
export type RegisterData = z.output<typeof registerSchema>;
export type LoginInput = z.input<typeof loginSchema>;
export type LoginData = z.output<typeof loginSchema>;
export type PublicUserDto = z.output<typeof publicUserSchema>;
export type UserResponse = z.output<typeof userResponseSchema>;
