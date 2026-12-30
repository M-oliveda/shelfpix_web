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

/** An order status as a translated, colour-coded badge (the text always carries the meaning). */
export function OrderStatusBadge({ status }: { status: OrderStatusValue }): ReactNode {
    const t = useTranslations("orders.status");
    return <Badge variant={VARIANT_BY_STATUS[status]}>{t(status)}</Badge>;
}
