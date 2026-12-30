import "server-only";

import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/lib/button-variants";
import { cn } from "@/lib/cn";
import { getLogger } from "@/lib/logger";
import { getCurrentUser } from "@/server/auth/guards";
import type { PublicUser } from "@/server/repositories/user.repository";

import { SignOutButton } from "./sign-out-button";

const FOCUS_OUTLINE =
    "min-h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid";

/** The signed-in user, or null when signed out or when the session store is unreachable. */
async function loadUser(): Promise<PublicUser | null> {
    try {
        return await getCurrentUser();
    } catch (error) {
        // A database outage must not take the whole page down: degrade to the signed-out header.
        getLogger().warn("auth.session_lookup_failed", {
            errorName: error instanceof Error ? error.name : typeof error,
        });
        return null;
    }
}

/**
 * Account area of the header: sign-in and sign-up links, or the user's name and a sign-out
 * button. Reads the session cookie, so it renders behind a Suspense boundary.
 */
export async function UserMenu(): Promise<ReactNode> {
    const [user, t] = await Promise.all([loadUser(), getTranslations("auth.userMenu")]);

    if (!user) {
        return (
            <div className="flex items-center gap-2">
                <Link
                    href="/sign-in"
                    className={cn(buttonVariants({ variant: "ghost" }), FOCUS_OUTLINE)}
                >
                    {t("signIn")}
                </Link>
                <Link href="/sign-up" className={cn(buttonVariants(), FOCUS_OUTLINE)}>
                    {t("signUp")}
                </Link>
            </div>
        );
    }

    return (
        <div className="flex items-center gap-3">
            <p className="hidden text-sm text-muted-foreground sm:block">
                {t("signedInAs")} <span className="font-medium text-foreground">{user.name}</span>
            </p>
            <SignOutButton />
        </div>
    );
}
