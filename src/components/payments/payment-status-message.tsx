import { CircleCheckIcon, CircleXIcon, ClockIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/cn";
import type { PaymentStatusValue } from "@/schemas/payment";

export type PaymentStatusMessageProps = {
    /** The newest payment's status; null before the first payment. */
    status: PaymentStatusValue | null;
    isChecking: boolean;
    hasCheckError: boolean;
};

const FAILED_STATUSES: ReadonlySet<PaymentStatusValue> = new Set([
    "DECLINED",
    "FAILED",
    "EXPIRED",
    "CANCELLED",
]);

function StatusIcon({ status }: { status: PaymentStatusValue }): ReactNode {
    if (status === "APPROVED") return <CircleCheckIcon aria-hidden className="text-success" />;
    if (FAILED_STATUSES.has(status))
        return <CircleXIcon aria-hidden className="text-destructive" />;
    return <ClockIcon aria-hidden className="text-muted-foreground" />;
}

/**
 * The payment status in words, inside a live region that is always rendered, so screen readers
 * announce every change the polling brings (MASTERPLAN §6.6). Colour only reinforces the text.
 */
export function PaymentStatusMessage({
    status,
    isChecking,
    hasCheckError,
}: PaymentStatusMessageProps): ReactNode {
    const t = useTranslations("orders.payment");
    return (
        <div role="status" className="flex flex-col gap-2">
            {status !== null && (
                <p
                    className={cn(
                        "flex items-start gap-2 rounded-lg bg-muted p-3 text-sm [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0",
                        FAILED_STATUSES.has(status) && "text-destructive",
                    )}
                >
                    <StatusIcon status={status} />
                    <span className="flex-1">{t(`message.${status}`)}</span>
                    {/* Decorative: the message already says the page updates on its own. */}
                    {isChecking && <Spinner aria-hidden />}
                </p>
            )}
            {hasCheckError && <p className="text-sm text-muted-foreground">{t("checkError")}</p>}
        </div>
    );
}
