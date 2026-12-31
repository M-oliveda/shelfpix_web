import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import type { OrderStatusValue } from "@/schemas/order";

type BadgeVariant = "default" | "secondary" | "destructive" | "success" | "outline";

const VARIANT_BY_STATUS: Record<OrderStatusValue, BadgeVariant> = {
    PENDING_PAYMENT: "secondary",
    PAID: "success",
    PAYMENT_FAILED: "destructive",
    CANCELLED: "outline",
    REFUNDED: "outline",
};

/**
 * Origin UI's `success` badge puts `text-success` on its own 10% tint: 2.35:1, below WCAG 1.4.3's
 * 4.5:1. Shelfpix keeps the green tint and writes the text in the foreground colour until the
 * badge is fixed upstream (the same approach as the focus outline, MASTERPLAN §6.6).
 */
const CLASS_BY_STATUS: Partial<Record<OrderStatusValue, string>> = { PAID: "text-foreground" };

/** An order status as a translated, colour-coded badge (the text always carries the meaning). */
export function OrderStatusBadge({ status }: { status: OrderStatusValue }): ReactNode {
    const t = useTranslations("orders.status");
    return (
        <Badge variant={VARIANT_BY_STATUS[status]} className={CLASS_BY_STATUS[status] ?? ""}>
            {t(status)}
        </Badge>
    );
}
