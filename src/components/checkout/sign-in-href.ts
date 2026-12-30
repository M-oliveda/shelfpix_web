/** Sign-in that returns to checkout afterwards. */
export const CHECKOUT_SIGN_IN_HREF = {
    pathname: "/sign-in",
    query: { next: "/checkout" },
} as const;
