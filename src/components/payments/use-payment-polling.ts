"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api-client";
import type { OrderDto } from "@/schemas/order";
import type { PaymentResponse } from "@/schemas/payment";

import {
    applyPayment,
    type OrderPaymentDto,
    orderQueryKey,
    PAYMENT_POLL_INTERVAL_MS,
} from "./payment-view";

export type PaymentPolling = {
    /** True while a pending payment is being watched. */
    isPolling: boolean;
    /** True when the last status check failed; polling keeps trying. */
    hasError: boolean;
};

/**
 * Polls `GET /api/v1/payments/{id}` while the order's newest payment is `PENDING`, and merges
 * every answer into the cached order. The status comes from our database, never the gateway
 * (D10). Polling stops by itself once the merged status is final, and pauses in hidden tabs.
 */
export function usePaymentPolling(
    orderId: string,
    payment: OrderPaymentDto | null,
    intervalMs: number = PAYMENT_POLL_INTERVAL_MS,
): PaymentPolling {
    const queryClient = useQueryClient();
    const paymentId = payment?.status === "PENDING" ? payment.id : null;

    const query = useQuery({
        queryKey: ["payment", paymentId],
        queryFn: async () => {
            const { payment: next } = await apiFetch<PaymentResponse>(
                `/api/v1/payments/${paymentId}`,
            );
            queryClient.setQueryData<OrderDto>(orderQueryKey(orderId), (order) =>
                order ? applyPayment(order, next) : order,
            );
            return next;
        },
        enabled: paymentId !== null,
        refetchInterval: intervalMs,
        refetchIntervalInBackground: false,
        staleTime: 0,
        // The next interval is the retry; a back-off on top would only delay the next check.
        retry: false,
    });

    return { isPolling: paymentId !== null, hasError: paymentId !== null && query.isError };
}
