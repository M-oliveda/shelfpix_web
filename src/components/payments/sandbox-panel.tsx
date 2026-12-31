"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { useApiErrorMessage } from "@/i18n/use-error-messages";
import { ApiError, apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";
import {
    type PaymentDto,
    type PaymentResponse,
    SIMULATION_OUTCOMES,
    type SimulationOutcome,
} from "@/schemas/payment";

export type SandboxPanelProps = {
    paymentId: string;
    /** False until the gateway charge exists: the API answers `PAYMENT_NOT_READY` before that. */
    isReady: boolean;
    onUpdated: (payment: PaymentDto) => void;
    /** Another tab or request moved the payment first: reload the order. */
    onStale: () => void;
};

/** A change somebody else already made; the page reloads the order instead of failing. */
const STALE_CODE = "PAYMENT_INVALID_TRANSITION";

/**
 * Sandbox simulator (MASTERPLAN §5.2): the gateway's Pix code cannot be paid, so the customer
 * chooses the bank's answer here through `POST /api/v1/payments/{id}/simulate`.
 */
export function SandboxPanel({
    paymentId,
    isReady,
    onUpdated,
    onStale,
}: SandboxPanelProps): ReactNode {
    const t = useTranslations("orders.payment");
    const apiErrorMessage = useApiErrorMessage();

    const mutation = useMutation({
        mutationFn: (outcome: SimulationOutcome) =>
            apiFetch<PaymentResponse>(`/api/v1/payments/${paymentId}/simulate`, {
                method: "POST",
                body: { outcome },
            }),
        onSuccess: ({ payment }) => onUpdated(payment),
        onError: (error) => {
            if (error instanceof ApiError && error.code === STALE_CODE) onStale();
        },
    });

    const error = mutation.error;

    return (
        <section
            aria-labelledby="sandbox-heading"
            className="flex flex-col gap-3 rounded-xl border border-dashed border-border p-4"
        >
            <h3 id="sandbox-heading" className="font-semibold">
                {t("sandboxHeading")}
            </h3>
            <p className="text-sm text-muted-foreground">{t("sandboxDescription")}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SIMULATION_OUTCOMES.map((outcome) => (
                    <Button
                        key={outcome}
                        type="button"
                        variant={outcome === "approve" ? "default" : "outline"}
                        disabled={!isReady || mutation.isPending}
                        onClick={() => mutation.mutate(outcome)}
                        className={cn(TOUCH_TARGET_FOCUS, "w-full")}
                    >
                        {mutation.isPending && mutation.variables === outcome
                            ? t("simulating")
                            : t(`simulate.${outcome}`)}
                    </Button>
                ))}
            </div>
            {error && (
                <FormAlert
                    message={apiErrorMessage(error instanceof ApiError ? error.code : "UNEXPECTED")}
                    {...(error instanceof ApiError &&
                        error.correlationId && { correlationId: error.correlationId })}
                />
            )}
        </section>
    );
}
