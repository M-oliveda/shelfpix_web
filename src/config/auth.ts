/**
 * Copy for the authentication screens and the header's user menu. Like `site.ts`, it is static
 * English until `next-intl` lands (MASTERPLAN §12, Phase 4), when it moves to `messages/*.json`.
 * Field-level validation messages come from the shared Zod schemas in `src/schemas/auth.ts`.
 */
export const authCopy = {
    signIn: {
        metaTitle: "Sign in — Shelfpix",
        title: "Sign in",
        description: "Welcome back. Sign in to check out and follow your orders.",
        email: "Email",
        password: "Password",
        submit: "Sign in",
        submitting: "Signing in…",
        switchPrompt: "New to Shelfpix?",
        switchLink: "Create an account",
    },
    signUp: {
        metaTitle: "Create an account — Shelfpix",
        title: "Create an account",
        description: "Sign up to buy e-books and pay with Pix in the sandbox.",
        name: "Name",
        email: "Email",
        password: "Password",
        passwordHint: "At least 12 characters.",
        submit: "Create account",
        submitting: "Creating account…",
        switchPrompt: "Already have an account?",
        switchLink: "Sign in",
    },
    loading: "Loading…",
    userMenu: {
        label: "Account",
        signIn: "Sign in",
        signUp: "Sign up",
        signedInAs: "Signed in as",
        signOut: "Sign out",
        signingOut: "Signing out…",
        signOutFailed: "Could not sign out. Try again.",
    },
} as const;

/** UI message per API error `code` (MASTERPLAN §6.6: the UI never shows the API's `message`). */
export const API_ERROR_MESSAGES: Readonly<Record<string, string>> = {
    INVALID_CREDENTIALS: "Email or password is incorrect.",
    EMAIL_TAKEN: "An account with this email already exists. Try signing in instead.",
    RATE_LIMITED: "Too many attempts. Wait a few minutes and try again.",
    VALIDATION_FAILED: "Some fields need your attention.",
    ORIGIN_NOT_ALLOWED:
        "This request was blocked for your security. Reload the page and try again.",
    NETWORK_ERROR: "We could not reach Shelfpix. Check your connection and try again.",
};

export const UNEXPECTED_ERROR_MESSAGE = "Something went wrong on our side. Try again in a moment.";
export const ERROR_REFERENCE_LABEL = "Reference";

/** The message to show for an API error code, falling back to a generic one. */
export function apiErrorMessage(code: string): string {
    return API_ERROR_MESSAGES[code] ?? UNEXPECTED_ERROR_MESSAGE;
}
