"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { authCopy } from "@/config/auth";
import { apiFetch } from "@/lib/api-client";
import {
    type RegisterData,
    type RegisterInput,
    registerSchema,
    type UserResponse,
} from "@/schemas/auth";

import { FormAlert } from "./form-alert";
import { type FormErrorState, toFormError } from "./form-error";
import { TextField } from "./text-field";

export type SignUpFormProps = {
    /** Validated, same-site path to open after signing up. */
    next: string;
};

const copy = authCopy.signUp;
const FIELDS = ["name", "email", "password"] as const;

/** Account creation, validated with the same schema as `POST /api/v1/auth/register`. */
export function SignUpForm({ next }: SignUpFormProps): ReactNode {
    const router = useRouter();
    const [formError, setFormError] = useState<FormErrorState | null>(null);
    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<RegisterInput, unknown, RegisterData>({
        resolver: zodResolver(registerSchema),
        defaultValues: { name: "", email: "", password: "" },
    });

    async function onSubmit(data: RegisterData): Promise<void> {
        setFormError(null);
        try {
            await apiFetch<UserResponse>("/api/v1/auth/register", { method: "POST", body: data });
        } catch (error) {
            const state = toFormError(error);
            setFormError(state);
            for (const field of FIELDS) {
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
                    id="sign-up-name"
                    label={copy.name}
                    autoComplete="name"
                    error={errors.name?.message}
                    {...register("name")}
                />
                <TextField
                    id="sign-up-email"
                    label={copy.email}
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    error={errors.email?.message}
                    {...register("email")}
                />
                <TextField
                    id="sign-up-password"
                    label={copy.password}
                    type="password"
                    autoComplete="new-password"
                    hint={copy.passwordHint}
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
