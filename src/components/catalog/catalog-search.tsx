import { SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";
import { SEARCH_MAX_LENGTH } from "@/schemas/catalog";

export type CatalogSearchProps = {
    /** The active search, shown in the field. */
    query?: string;
};

/**
 * Catalog search as a plain GET form: it submits `?q=` to the current page, so it works before
 * (and without) client JavaScript, and a new search always starts on page 1.
 */
export function CatalogSearch({ query }: CatalogSearchProps): ReactNode {
    const t = useTranslations("catalog");
    return (
        <form role="search" className="flex flex-col gap-2 sm:max-w-xl">
            <Label htmlFor="catalog-search">{t("searchLabel")}</Label>
            <div className="flex gap-2">
                <Input
                    id="catalog-search"
                    name="q"
                    type="search"
                    defaultValue={query}
                    placeholder={t("searchPlaceholder")}
                    maxLength={SEARCH_MAX_LENGTH}
                    autoComplete="off"
                    className="min-h-11 flex-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
                />
                <Button type="submit" className={cn(TOUCH_TARGET_FOCUS, "px-4")}>
                    <SearchIcon aria-hidden="true" />
                    {t("searchSubmit")}
                </Button>
            </div>
        </form>
    );
}
