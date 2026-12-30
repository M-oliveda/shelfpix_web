"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { authCopy } from "@/config/auth";
import { apiFetch } from "@/lib/api-client";
import { type LoginData, type LoginInput, loginSchema, type UserResponse } from "@/schemas/auth";

import { FormAlert } from "./form-alert";
import { type FormErrorState, toFormError } from "./form-error";
import { TextField } from "./text-field";

export type SignInFormProps = {
    /** Validated, same-site path to open after signing in. */
    next: string;
};

const copy = authCopy.signIn;

/** Email and password sign-in, validated with the same schema as `POST /api/v1/auth/login`. */
export function SignInForm({ next }: SignInFormProps): ReactNode {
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
                        message={formError.message}
                        correlationId={formError.correlationId}
                    />
                )}
                <TextField
                    id="sign-in-email"
                    label={copy.email}
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    error={errors.email?.message}
                    {...register("email")}
                />
                <TextField
                    id="sign-in-password"
                    label={copy.password}
                    type="password"
                    autoComplete="current-password"
                    error={errors.password?.message}
                    {...register("password")}
                />
                <Button
                    type="submit"
                    size="lg"
                    disabled={isSubmitting}
                    className="min-h-11 w-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid"
                >
                    {isSubmitting ? copy.submitting : copy.submit}
                </Button>
            </FieldGroup>
        </form>
    );
}
