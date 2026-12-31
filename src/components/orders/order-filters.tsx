"use client";

import { useTranslations } from "next-intl";
import { type FormEvent, type ReactNode, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Link, useRouter } from "@/i18n/navigation";
import { useValidationMessage } from "@/i18n/use-error-messages";
import { buttonVariants } from "@/lib/button-variants";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";
import { formDataToParams } from "@/lib/search-params";
import { DATE_RANGE_INVALID } from "@/schemas/date-range";
import { ORDER_STATUSES, orderListQuerySchema } from "@/schemas/order";

import type { OrderFilterError, OrderFilterValues } from "./order-history-query";

/** Inputs: 44 px touch target and a solid 3:1 focus outline (AGENTS §6). */
const CONTROL_CLASS = cn("min-h-11 w-full", TOUCH_TARGET_FOCUS);
/** Origin UI's native select takes `className` on its wrapper, so size the select from there. */
const SELECT_CLASS =
    "w-full [&_select]:min-h-11 [&_select]:focus-visible:outline-2 [&_select]:focus-visible:outline-offset-2 [&_select]:focus-visible:outline-primary [&_select]:focus-visible:outline-solid";

export type OrderFiltersProps = {
    values: OrderFilterValues;
    /** A problem the server found in the URL filters. */
    error: OrderFilterError | null;
};

/**
 * Status and date-range filters for "My orders". A GET form whose state lives in the URL: it
 * works without JavaScript, and with it the shared Zod schema checks the range before navigating.
 */
export function OrderFilters({ values, error }: OrderFiltersProps): ReactNode {
    const t = useTranslations("orderHistory");
    const statuses = useTranslations("orders.status");
    const validationMessage = useValidationMessage();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [isRangeInvalid, setIsRangeInvalid] = useState(error === DATE_RANGE_INVALID);
    const toRef = useRef<HTMLInputElement>(null);

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        const params = formDataToParams(event.currentTarget);
        const parsed = orderListQuerySchema.safeParse(params);
        if (!parsed.success) {
            setIsRangeInvalid(true);
            toRef.current?.focus();
            return;
        }
        setIsRangeInvalid(false);
        startTransition(() => router.push({ pathname: "/orders", query: params }));
    }

    const rangeErrorProps = isRangeInvalid
        ? { "aria-invalid": true, "aria-describedby": "orders-range-hint orders-range-error" }
        : { "aria-describedby": "orders-range-hint" };

    return (
        <form
            role="search"
            aria-label={t("filtersLabel")}
            noValidate
            onSubmit={handleSubmit}
            className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-start"
        >
            <Field>
                <FieldLabel htmlFor="orders-status">{t("statusLabel")}</FieldLabel>
                <NativeSelect
                    id="orders-status"
                    name="status"
                    defaultValue={values.status}
                    className={SELECT_CLASS}
                >
                    <NativeSelectOption value="">{t("statusAll")}</NativeSelectOption>
                    {ORDER_STATUSES.map((status) => (
                        <NativeSelectOption key={status} value={status}>
                            {statuses(status)}
                        </NativeSelectOption>
                    ))}
                </NativeSelect>
            </Field>
            <Field>
                <FieldLabel htmlFor="orders-from">{t("fromLabel")}</FieldLabel>
                <Input
                    id="orders-from"
                    name="from"
                    type="date"
                    size="lg"
                    defaultValue={values.from}
                    aria-describedby="orders-range-hint"
                    className={CONTROL_CLASS}
                />
            </Field>
            <Field {...(isRangeInvalid && { "data-invalid": true })}>
                <FieldLabel htmlFor="orders-to">{t("toLabel")}</FieldLabel>
                <Input
                    ref={toRef}
                    id="orders-to"
                    name="to"
                    type="date"
                    size="lg"
                    defaultValue={values.to}
                    className={CONTROL_CLASS}
                    {...rangeErrorProps}
                />
                {isRangeInvalid && (
                    <FieldError id="orders-range-error">
                        {validationMessage(DATE_RANGE_INVALID)}
                    </FieldError>
                )}
            </Field>
            <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-1 lg:pt-6">
                <Button type="submit" disabled={isPending} className={TOUCH_TARGET_FOCUS}>
                    {t("apply")}
                </Button>
                <Link
                    href="/orders"
                    className={cn(buttonVariants({ variant: "ghost" }), TOUCH_TARGET_FOCUS)}
                >
                    {t("clear")}
                </Link>
            </div>
            <FieldDescription id="orders-range-hint" className="sm:col-span-2 lg:col-span-4">
                {t("rangeHint")}
            </FieldDescription>
        </form>
    );
}
