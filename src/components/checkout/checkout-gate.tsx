import "server-only";

import { getLocale } from "next-intl/server";
import type { ReactNode } from "react";

import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/server/auth/guards";

import { CheckoutView } from "./checkout-view";
import { CHECKOUT_SIGN_IN_HREF } from "./sign-in-href";

/**
 * Checkout requires an account (orders belong to a customer). Reads the session cookie, so the
 * page renders it behind a Suspense boundary.
 */
export async function CheckoutGate(): Promise<ReactNode> {
    if (!(await getCurrentUser()))
        redirect({ href: CHECKOUT_SIGN_IN_HREF, locale: await getLocale() });
    return <CheckoutView />;
}
