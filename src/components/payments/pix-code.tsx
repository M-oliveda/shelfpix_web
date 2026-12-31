"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";

export type PixCodeProps = { code: string };

type CopyState = "idle" | "copied" | "failed";

/**
 * The Pix copy-and-paste code with a copy button. The code stays selectable for browsers that
 * refuse clipboard access, and the outcome of a copy is announced.
 */
export function PixCode({ code }: PixCodeProps): ReactNode {
    const t = useTranslations("orders.payment");
    const [copyState, setCopyState] = useState<CopyState>("idle");

    async function copy(): Promise<void> {
        try {
            await navigator.clipboard.writeText(code);
            setCopyState("copied");
        } catch {
            setCopyState("failed");
        }
    }

    const isCopied = copyState === "copied";

    return (
        <div className="flex flex-col gap-3">
            <p id="pix-code-label" className="text-sm font-medium">
                {t("codeLabel")}
            </p>
            <code
                aria-labelledby="pix-code-label"
                className="block rounded-lg border border-border bg-muted p-3 font-mono text-sm break-all select-all"
            >
                {code}
            </code>
            <Button
                type="button"
                variant="outline"
                onClick={copy}
                className={cn(TOUCH_TARGET_FOCUS, "w-full sm:w-fit")}
            >
                {isCopied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
                {isCopied ? t("copied") : t("copy")}
            </Button>
            <p
                role="status"
                className={cn("text-sm", copyState === "failed" && "text-destructive")}
            >
                {isCopied && t("copiedAnnouncement")}
                {copyState === "failed" && t("copyFailed")}
            </p>
            <p className="text-sm text-muted-foreground">{t("codeSandboxNote")}</p>
        </div>
    );
}
