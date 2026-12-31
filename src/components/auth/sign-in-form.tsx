"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { useApiErrorMessage, useValidationMessage } from "@/i18n/use-error-messages";
import { apiFetch } from "@/lib/api-client";
import { type LoginData, type LoginInput, loginSchema, type UserResponse } from "@/schemas/auth";

import { FormAlert } from "./form-alert";
import { type FormErrorState, toFormError } from "./form-error";
import { TextField } from "./text-field";

export type SignInFormProps = {
    /** Validated, same-site path to open after signing in. */
    next: string;
};

/** Email and password sign-in, validated with the same schema as `POST /api/v1/auth/login`. */
export function SignInForm({ next }: SignInFormProps): ReactNode {
    const t = useTranslations("auth.signIn");
    const apiErrorMessage = useApiErrorMessage();
    const validationMessage = useValidationMessage();
    const router = useRouter();
    const [formError, setFormError] = useState<FormErrorState | null>(null);
    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<LoginInput, unknown, LoginData>({
        resolver: zodResolver(loginSchema),
        defaultValues: { email: "", password: "" },
    });

    async function onSubmit(data: LoginData): Promise<void> {
        setFormError(null);
        try {
            await apiFetch<UserResponse>("/api/v1/auth/login", { method: "POST", body: data });
        } catch (error) {
            const state = toFormError(error);
            setFormError(state);
            for (const field of ["email", "password"] as const) {
                const message = state.fieldErrors?.[field]?.[0];
                if (message) setError(field, { message }, { shouldFocus: true });
            }
            return;
        }
        router.replace(next);
        router.refresh();
    }

    return (
        <form noValidate onSubmit={handleSubmit(onSubmit)} aria-busy={isSubmitting}>
            <FieldGroup>
                {formError && (
                    <FormAlert
                        message={apiErrorMessage(formError.code)}
                        correlationId={formError.correlationId}
                    />
                )}
                <TextField
                    id="sign-in-email"
                    label={t("email")}
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    error={validationMessage(errors.email?.message)}
                    {...register("email")}
                />
                <TextField
                    id="sign-in-password"
                    label={t("password")}
                    type="password"
                    autoComplete="current-password"
                    error={validationMessage(errors.password?.message)}
                    {...register("password")}
                />
                <Button
                    type="submit"
                    size="lg"
                    disabled={isSubmitting}
                    className="min-h-11 w-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
                >
                    {isSubmitting ? t("submitting") : t("submit")}
                </Button>
            </FieldGroup>
        </form>
    );
}
