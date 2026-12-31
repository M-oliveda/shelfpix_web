import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import type { PaymentStatusValue } from "@/schemas/order";

type BadgeVariant = "default" | "secondary" | "destructive" | "success" | "outline";

const VARIANT_BY_STATUS: Record<PaymentStatusValue, BadgeVariant> = {
    PENDING: "secondary",
    APPROVED: "success",
    DECLINED: "destructive",
    FAILED: "destructive",
    CANCELLED: "outline",
    EXPIRED: "outline",
    REFUNDED: "outline",
};

/** Same contrast fix as the `PAID` order badge: Origin UI's success text is 2.35:1 on its tint. */
const CLASS_BY_STATUS: Partial<Record<PaymentStatusValue, string>> = {
    APPROVED: "text-foreground",
};

/** A payment status as a translated, colour-coded badge (the text always carries the meaning). */
export function PaymentStatusBadge({ status }: { status: PaymentStatusValue }): ReactNode {
    const t = useTranslations("orders.payment.paymentStatus");
    return (
        <Badge variant={VARIANT_BY_STATUS[status]} className={CLASS_BY_STATUS[status] ?? ""}>
            {t(status)}
        </Badge>
    );
}
