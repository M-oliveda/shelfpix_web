"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DownloadIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useEffect } from "react";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { useApiErrorMessage } from "@/i18n/use-error-messages";
import { ApiError, apiFetch } from "@/lib/api-client";
import { buttonVariants } from "@/lib/button-variants";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";
import { formatPrice } from "@/lib/format";
import type { OrderDto, OrderResponse } from "@/schemas/order";
import { IDEMPOTENCY_KEY_HEADER, type PaymentDto, type PaymentResponse } from "@/schemas/payment";

import { PaymentStatusMessage } from "./payment-status-message";
import { PaymentTimeline } from "./payment-timeline";
import {
    applyPayment,
    canStartPayment,
    DEMO_DOWNLOAD_PATH,
    latestPayment,
    orderQueryKey,
} from "./payment-view";
import { PixCode } from "./pix-code";
import { SandboxPanel } from "./sandbox-panel";
import { usePaymentPolling } from "./use-payment-polling";

export type OrderPaymentProps = {
    /** The order as the server rendered it; later changes come from the API. */
    initialOrder: OrderDto;
    /** Only the order's owner pays or simulates; an admin sees status and history only. */
    isOwner: boolean;
    isSimulationEnabled: boolean;
    pollIntervalMs?: number;
};

/** Only a request that never got an answer is retried, with the same key (no double charge). */
function shouldRetryStart(failureCount: number, error: unknown): boolean {
    return failureCount < 1 && error instanceof ApiError && error.code === "NETWORK_ERROR";
}

/**
 * Pix payment for one order (MASTERPLAN §6.5): starts a payment, shows its copy-and-paste code
 * and live status, offers the sandbox simulator, a retry after a failure and the downloads once
 * paid, above the full payment history.
 */
export function OrderPayment({
    initialOrder,
    isOwner,
    isSimulationEnabled,
    pollIntervalMs,
}: OrderPaymentProps): ReactNode {
    const t = useTranslations("orders.payment");
    const locale = useLocale();
    const router = useRouter();
    const queryClient = useQueryClient();
    const apiErrorMessage = useApiErrorMessage();
    const queryKey = orderQueryKey(initialOrder.id);

    const { data: order } = useQuery({
        queryKey,
        queryFn: async () =>
            (await apiFetch<OrderResponse>(`/api/v1/orders/${initialOrder.id}`)).order,
        initialData: initialOrder,
    });
    const payment = latestPayment(order);
    const polling = usePaymentPolling(order.id, payment, pollIntervalMs);

    const applyUpdate = (next: PaymentDto): void => {
        queryClient.setQueryData<OrderDto>(queryKey, (current) =>
            current ? applyPayment(current, next) : current,
        );
    };
    const reloadOrder = (): void => {
        void queryClient.invalidateQueries({ queryKey });
    };

    const start = useMutation({
        mutationFn: (idempotencyKey: string) =>
            apiFetch<PaymentResponse>(`/api/v1/orders/${order.id}/payments`, {
                method: "POST",
                headers: { [IDEMPOTENCY_KEY_HEADER]: idempotencyKey },
            }),
        retry: shouldRetryStart,
        onSuccess: ({ payment: created }) => applyUpdate(created),
        // A gateway failure is recorded as a FAILED attempt; a conflict means the order moved on.
        onError: reloadOrder,
    });

    // The status badge and summary are Server Components: re-render them when the status moves.
    useEffect(() => {
        if (order.status !== initialOrder.status) router.refresh();
    }, [order.status, initialOrder.status, router]);

    const isPending = payment?.status === "PENDING";
    const startError = start.error;

    return (
        <section
            aria-labelledby="payment-heading"
            className="flex flex-col gap-5 rounded-xl border border-border bg-card p-4 sm:p-6"
        >
            <h2 id="payment-heading" className="text-lg font-semibold">
                {t("heading")}
            </h2>

            <PaymentStatusMessage
                status={payment?.status ?? null}
                isChecking={polling.isPolling}
                hasCheckError={polling.hasError}
            />

            {isPending &&
                (payment.pixCode === null ? (
                    <p className="text-sm text-muted-foreground">{t("codePending")}</p>
                ) : (
                    <PixCode code={payment.pixCode} />
                ))}

            {isPending && isOwner && isSimulationEnabled && (
                <SandboxPanel
                    paymentId={payment.id}
                    isReady={payment.pixCode !== null}
                    onUpdated={applyUpdate}
                    onStale={reloadOrder}
                />
            )}

            {isOwner && canStartPayment(order) && (
                <div className="flex flex-col gap-3">
                    <p className="text-sm">
                        {payment === null
                            ? t("startDescription", {
                                  amount: formatPrice(order.totalCents, locale),
                              })
                            : t("retryDescription")}
                    </p>
                    {startError !== null && (
                        <FormAlert
                            message={apiErrorMessage(
                                startError instanceof ApiError ? startError.code : "UNEXPECTED",
                            )}
                            {...(startError instanceof ApiError &&
                                startError.correlationId && {
                                    correlationId: startError.correlationId,
                                })}
                        />
                    )}
                    <Button
                        type="button"
                        size="lg"
                        disabled={start.isPending}
                        onClick={() => start.mutate(crypto.randomUUID())}
                        className={cn(TOUCH_TARGET_FOCUS, "w-full sm:w-fit")}
                    >
                        {start.isPending
                            ? t("starting")
                            : payment === null
                              ? t("start")
                              : t("retry")}
                    </Button>
                </div>
            )}

            {order.status === "PAID" && (
                <section aria-labelledby="downloads-heading" className="flex flex-col gap-3">
                    <h3 id="downloads-heading" className="font-semibold">
                        {t("downloadsHeading")}
                    </h3>
                    <ul className="flex flex-col gap-2">
                        {order.items.map((item) => (
                            <li key={item.id}>
                                {/* A static file outside the locale routes: a plain anchor, not Link. */}
                                <a
                                    href={DEMO_DOWNLOAD_PATH}
                                    download
                                    className={cn(
                                        buttonVariants({ variant: "outline" }),
                                        TOUCH_TARGET_FOCUS,
                                        "h-auto w-full justify-start py-2 whitespace-normal sm:w-fit",
                                    )}
                                >
                                    <DownloadIcon aria-hidden />
                                    {t("download", { title: item.title })}
                                </a>
                            </li>
                        ))}
                    </ul>
                    <p className="text-sm text-muted-foreground">{t("downloadNote")}</p>
                </section>
            )}

            {order.status === "CANCELLED" && (
                <div className="flex flex-col gap-3">
                    <p className="text-sm">{t("closed")}</p>
                    <Link
                        href="/"
                        className={cn(
                            buttonVariants({ variant: "outline" }),
                            TOUCH_TARGET_FOCUS,
                            "w-full sm:w-fit",
                        )}
                    >
                        {t("browse")}
                    </Link>
                </div>
            )}

            <PaymentTimeline payments={order.payments} />
        </section>
    );
}
