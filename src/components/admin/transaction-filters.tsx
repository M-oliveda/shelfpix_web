"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useValidationMessage } from "@/i18n/use-error-messages";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";
import {
    TRANSACTION_EMAIL_MAX_LENGTH,
    transactionFilterFormSchema,
    type TransactionFilterValues,
} from "@/schemas/admin";
import { PAYMENT_STATUSES } from "@/schemas/order";

import { EMPTY_TRANSACTION_FILTERS } from "./transaction-query";

const CONTROL_CLASS = cn("min-h-11 w-full", TOUCH_TARGET_FOCUS);
/** Origin UI's native select takes `className` on its wrapper, so size the select from there. */
const SELECT_CLASS =
    "w-full [&_select]:min-h-11 [&_select]:focus-visible:outline-2 [&_select]:focus-visible:outline-offset-2 [&_select]:focus-visible:outline-primary [&_select]:focus-visible:outline-solid";

export type TransactionFiltersProps = {
    values: TransactionFilterValues;
    onApply: (values: TransactionFilterValues) => void;
};

/** `aria-*` wiring of a field: invalid while it has an error, described by hint and error. */
function fieldAria(id: string, error: string | null, hint: string | null) {
    const ids = [hint, error && `${id}-error`].filter((value) => typeof value === "string");
    return {
        ...(error && { "aria-invalid": true }),
        ...(ids.length > 0 && { "aria-describedby": ids.join(" ") }),
    };
}

/**
 * Admin transaction filters (payment status, date range, customer email), validated with the
 * same rules as `GET /api/v1/admin/transactions` before the URL changes.
 */
export function TransactionFilters({ values, onApply }: TransactionFiltersProps): ReactNode {
    const t = useTranslations("admin.transactions");
    const statuses = useTranslations("orders.payment.paymentStatus");
    const validationMessage = useValidationMessage();
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<TransactionFilterValues>({
        resolver: zodResolver(transactionFilterFormSchema),
        defaultValues: values,
    });

    const toError = validationMessage(errors.to?.message) ?? null;
    const emailError = validationMessage(errors.email?.message) ?? null;

    function clear(): void {
        reset(EMPTY_TRANSACTION_FILTERS);
        onApply(EMPTY_TRANSACTION_FILTERS);
    }

    return (
        <form
            role="search"
            aria-label={t("filtersLabel")}
            noValidate
            onSubmit={handleSubmit(onApply)}
            className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 xl:grid-cols-4"
        >
            <Field>
                <FieldLabel htmlFor="transactions-status">{t("statusLabel")}</FieldLabel>
                <NativeSelect
                    id="transactions-status"
                    className={SELECT_CLASS}
                    {...register("status")}
                >
                    <NativeSelectOption value="">{t("statusAll")}</NativeSelectOption>
                    {PAYMENT_STATUSES.map((status) => (
                        <NativeSelectOption key={status} value={status}>
                            {statuses(status)}
                        </NativeSelectOption>
                    ))}
                </NativeSelect>
            </Field>
            <Field {...(emailError && { "data-invalid": true })}>
                <FieldLabel htmlFor="transactions-email">{t("emailLabel")}</FieldLabel>
                <Input
                    id="transactions-email"
                    type="search"
                    size="lg"
                    autoComplete="off"
                    maxLength={TRANSACTION_EMAIL_MAX_LENGTH}
                    className={CONTROL_CLASS}
                    {...fieldAria("transactions-email", emailError, null)}
                    {...register("email")}
                />
                {emailError && <FieldError id="transactions-email-error">{emailError}</FieldError>}
            </Field>
            <Field>
                <FieldLabel htmlFor="transactions-from">{t("fromLabel")}</FieldLabel>
                <Input
                    id="transactions-from"
                    type="date"
                    size="lg"
                    className={CONTROL_CLASS}
                    {...fieldAria("transactions-from", null, "transactions-range-hint")}
                    {...register("from")}
                />
            </Field>
            <Field {...(toError && { "data-invalid": true })}>
                <FieldLabel htmlFor="transactions-to">{t("toLabel")}</FieldLabel>
                <Input
                    id="transactions-to"
                    type="date"
                    size="lg"
                    className={CONTROL_CLASS}
                    {...fieldAria("transactions-to", toError, "transactions-range-hint")}
                    {...register("to")}
                />
                {toError && <FieldError id="transactions-to-error">{toError}</FieldError>}
            </Field>
            <FieldDescription id="transactions-range-hint" className="sm:col-span-2 xl:col-span-4">
                {t("rangeHint")}
            </FieldDescription>
            <div className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-4">
                <Button type="submit" className={TOUCH_TARGET_FOCUS}>
                    {t("apply")}
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    onClick={clear}
                    className={TOUCH_TARGET_FOCUS}
                >
                    {t("clear")}
                </Button>
            </div>
        </form>
    );
}
