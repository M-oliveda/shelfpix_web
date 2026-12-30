"use client";

import type { ComponentProps, ReactNode } from "react";

import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";

export type TextFieldProps = Omit<ComponentProps<"input">, "size" | "id"> & {
    id: string;
    label: string;
    /** Persistent help text, announced together with any error. */
    hint?: string;
    /** Current validation message; marks the input invalid while set. */
    error?: string;
};

/**
 * Labelled input with hint and error wired for assistive technology: `aria-invalid` while an
 * error shows, and `aria-describedby` pointing at the hint and the error (MASTERPLAN §6.6).
 */
export function TextField({
    id,
    label,
    hint,
    error,
    className,
    ...inputProps
}: TextFieldProps): ReactNode {
    const hintId = `${id}-hint`;
    const errorId = `${id}-error`;
    const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined;

    return (
        <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <Input
                id={id}
                size="lg"
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                // 44 px touch target; solid outline because Origin UI's ring is below 3:1 contrast.
                className={cn(
                    "min-h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid",
                    className,
                )}
                {...inputProps}
            />
            {hint && <FieldDescription id={hintId}>{hint}</FieldDescription>}
            {error && <FieldError id={errorId}>{error}</FieldError>}
        </Field>
    );
}
