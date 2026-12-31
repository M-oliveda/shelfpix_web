"use client";

import { MinusIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";
import { ORDER_ITEM_MAX_QUANTITY, ORDER_ITEM_MIN_QUANTITY } from "@/schemas/order";

export type QuantityStepperProps = {
    title: string;
    quantity: number;
    onChange: (quantity: number) => void;
};

/**
 * − / + buttons around the quantity, bounded by the order limits. The value is announced as it
 * changes; each button names the book it acts on.
 */
export function QuantityStepper({ title, quantity, onChange }: QuantityStepperProps): ReactNode {
    const t = useTranslations("cart");
    const buttonClass = cn(TOUCH_TARGET_FOCUS, "min-w-11");
    return (
        <div
            role="group"
            aria-label={t("quantityFor", { title })}
            className="flex items-center gap-1"
        >
            <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={t("decrease", { title })}
                disabled={quantity <= ORDER_ITEM_MIN_QUANTITY}
                onClick={() => onChange(quantity - 1)}
                className={buttonClass}
            >
                <MinusIcon aria-hidden="true" />
            </Button>
            <output aria-live="polite" className="min-w-8 text-center font-medium tabular-nums">
                {quantity}
            </output>
            <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={t("increase", { title })}
                disabled={quantity >= ORDER_ITEM_MAX_QUANTITY}
                onClick={() => onChange(quantity + 1)}
                className={buttonClass}
            >
                <PlusIcon aria-hidden="true" />
            </Button>
        </div>
    );
}
