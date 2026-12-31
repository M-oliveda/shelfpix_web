import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { formatDateTime } from "@/lib/format";

import type { OrderPaymentDto } from "./payment-view";

export type PaymentTimelineProps = {
    /** Newest first, as the API lists them. */
    payments: readonly OrderPaymentDto[];
};

/**
 * Audit trail of every payment attempt: each recorded status change, what caused it and when,
 * oldest attempt first. Renders nothing before the first payment.
 */
export function PaymentTimeline({ payments }: PaymentTimelineProps): ReactNode {
    const t = useTranslations("orders.payment");
    const locale = useLocale();
    if (payments.length === 0) return null;

    const attempts = [...payments].reverse();

    return (
        <section aria-labelledby="payment-history" className="flex flex-col gap-3">
            <h3 id="payment-history" className="font-semibold">
                {t("timelineHeading")}
            </h3>
            <ol className="flex flex-col gap-4">
                {attempts.map((payment, index) => (
                    <li key={payment.id}>
                        <p className="text-sm font-medium">{t("attempt", { number: index + 1 })}</p>
                        <ol className="mt-2 flex flex-col gap-2 border-l-2 border-border pl-4">
                            {payment.events.map((event) => (
                                <li key={event.id} className="text-sm">
                                    <span className="font-medium">
                                        {event.fromStatus === null
                                            ? t("eventCreated")
                                            : t(`paymentStatus.${event.toStatus}`)}
                                    </span>
                                    <span className="block text-muted-foreground sm:inline">
                                        <span aria-hidden className="hidden sm:inline">
                                            {" · "}
                                        </span>
                                        {t(`source.${event.source}`)}
                                        {" · "}
                                        <time dateTime={event.createdAt}>
                                            {formatDateTime(event.createdAt, locale)}
                                        </time>
                                    </span>
                                </li>
                            ))}
                        </ol>
                    </li>
                ))}
            </ol>
        </section>
    );
}
