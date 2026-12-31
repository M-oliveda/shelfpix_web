"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import { FormAlert } from "@/components/auth/form-alert";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useApiErrorMessage } from "@/i18n/use-error-messages";
import { ApiError, apiFetch } from "@/lib/api-client";
import { buttonVariants } from "@/lib/button-variants";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";
import type { TransactionDto } from "@/schemas/admin";
import type { PaymentResponse } from "@/schemas/payment";

/** The payment changed elsewhere first: the list reloads to show its real status. */
const STALE_CODE = "PAYMENT_INVALID_TRANSITION";

export type RefundActionProps = {
    transaction: TransactionDto;
    /** Formatted amount and short order reference, as the row shows them. */
    amount: string;
    orderReference: string;
    /** Refund done: announce it and reload the list. */
    onRefunded: (transaction: TransactionDto) => void;
    /** Refund rejected because the payment already moved: reload the list. */
    onStale: () => void;
};

/**
 * "Refund" on an approved payment: a confirmation dialog, then `POST /api/v1/payments/{id}/refund`.
 * The dialog stays open while the request runs and shows the translated error if it fails.
 */
export function RefundAction({
    transaction,
    amount,
    orderReference,
    onRefunded,
    onStale,
}: RefundActionProps): ReactNode {
    const t = useTranslations("admin.transactions.refund");
    const apiErrorMessage = useApiErrorMessage();
    const [isOpen, setIsOpen] = useState(false);
    const name = transaction.customer.name;

    const mutation = useMutation({
        mutationFn: () =>
            apiFetch<PaymentResponse>(`/api/v1/payments/${transaction.id}/refund`, {
                method: "POST",
            }),
        onSuccess: () => {
            setIsOpen(false);
            onRefunded(transaction);
        },
        onError: (error) => {
            if (error instanceof ApiError && error.code === STALE_CODE) onStale();
        },
    });

    function handleOpenChange(open: boolean): void {
        // Keep the dialog up while the refund runs, so its outcome is never missed.
        if (mutation.isPending) return;
        if (!open) mutation.reset();
        setIsOpen(open);
    }

    const error = mutation.error;

    return (
        <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
            <AlertDialogTrigger
                className={cn(buttonVariants({ variant: "outline" }), TOUCH_TARGET_FOCUS)}
                aria-label={t("openLabel", { amount, name })}
            >
                {t("open")}
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{t("title")}</AlertDialogTitle>
                    <AlertDialogDescription>
                        {t("description", { amount, name, order: orderReference })}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {error && (
                    <FormAlert
                        message={apiErrorMessage(
                            error instanceof ApiError ? error.code : "UNEXPECTED",
                        )}
                        {...(error instanceof ApiError &&
                            error.correlationId && { correlationId: error.correlationId })}
                    />
                )}
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={mutation.isPending} className={TOUCH_TARGET_FOCUS}>
                        {t("cancel")}
                    </AlertDialogCancel>
                    <AlertDialogAction
                        variant="destructive"
                        disabled={mutation.isPending}
                        onClick={() => mutation.mutate()}
                        className={TOUCH_TARGET_FOCUS}
                    >
                        {mutation.isPending ? t("confirming") : t("confirm")}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
