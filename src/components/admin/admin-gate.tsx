import "server-only";

import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from "@/components/ui/empty";
import { Link, redirect } from "@/i18n/navigation";
import { buttonVariants } from "@/lib/button-variants";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";
import { getCurrentUser } from "@/server/auth/guards";

import { AdminTransactions } from "./admin-transactions";
import { TRANSACTIONS_PATH } from "./transaction-query";

/**
 * Admin-only area: visitors go to sign-in and come back; signed-in customers see an
 * "admins only" notice (the API behind the screen answers them with 403 as well). Reads the
 * session cookie, so the page renders it behind Suspense.
 */
export async function AdminGate(): Promise<ReactNode> {
    const [locale, user] = await Promise.all([getLocale(), getCurrentUser()]);
    if (!user) {
        return redirect({
            href: { pathname: "/sign-in", query: { next: TRANSACTIONS_PATH } },
            locale,
        });
    }

    if (user.role !== "ADMIN") {
        const t = await getTranslations("admin.transactions");
        return (
            <Empty className="border">
                <EmptyHeader>
                    <EmptyTitle className="text-lg">{t("forbiddenTitle")}</EmptyTitle>
                    <EmptyDescription>{t("forbiddenDescription")}</EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                    <Link
                        href="/"
                        className={cn(buttonVariants({ variant: "outline" }), TOUCH_TARGET_FOCUS)}
                    >
                        {t("backToCatalog")}
                    </Link>
                </EmptyContent>
            </Empty>
        );
    }

    return <AdminTransactions />;
}
