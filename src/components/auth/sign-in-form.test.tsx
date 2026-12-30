import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

import { API_ERROR_MESSAGES, authCopy } from "@/config/auth";
import { server, setupMswServer } from "@/test/msw";

import { SignInForm } from "./sign-in-form";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

setupMswServer();

const copy = authCopy.signIn;
const USER = {
    id: "6f1c2b8e-1d2c-4a8b-9c3d-2e4f5a6b7c8d",
    name: "Grace",
    email: "grace@example.com",
    role: "CUSTOMER",
    createdAt: "2026-12-30T12:00:00.000Z",
};

function setup(): ReturnType<typeof userEvent.setup> {
    render(<SignInForm next="/orders" />);
    return userEvent.setup();
}

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>): Promise<void> {
    await user.type(screen.getByLabelText(copy.email), "Grace@Example.com");
    await user.type(screen.getByLabelText(copy.password), "a password");
    await user.click(screen.getByRole("button", { name: copy.submit }));
}

describe("SignInForm", () => {
    it("labels its fields with sign-in autocomplete hints", () => {
        setup();

        expect(screen.getByLabelText(copy.email)).toHaveAttribute("autocomplete", "email");
        expect(screen.getByLabelText(copy.password)).toHaveAttribute("type", "password");
        expect(screen.getByLabelText(copy.password)).toHaveAttribute(
            "autocomplete",
            "current-password",
        );
    });

    it("validates on submit, marks fields invalid and focuses the first one", async () => {
        const user = setup();

        await user.click(screen.getByRole("button", { name: copy.submit }));

        const email = screen.getByLabelText(copy.email);
        expect(email).toHaveAttribute("aria-invalid", "true");
        expect(email).toHaveAccessibleDescription("Enter your email address.");
        expect(screen.getByLabelText(copy.password)).toHaveAccessibleDescription(
            "Enter your password.",
        );
        await waitFor(() => expect(email).toHaveFocus());
    });

    it("posts the normalized credentials and goes to `next` on success", async () => {
        let body: unknown;
        server.use(
            http.post("*/api/v1/auth/login", async ({ request }) => {
                body = await request.json();
                return HttpResponse.json({ user: USER });
            }),
        );
        const user = setup();

        await fillAndSubmit(user);

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/orders"));
        expect(router.refresh).toHaveBeenCalled();
        expect(body).toEqual({ email: "grace@example.com", password: "a password" });
    });

    it("disables the button while the request is pending", async () => {
        let release: () => void = () => undefined;
        server.use(
            http.post(
                "*/api/v1/auth/login",
                () =>
                    new Promise<Response>((resolve) => {
                        release = () => resolve(HttpResponse.json({ user: USER }));
                    }),
            ),
        );
        const user = setup();

        await fillAndSubmit(user);

        const pending = await screen.findByRole("button", { name: copy.submitting });
        expect(pending).toBeDisabled();
        release();
        await waitFor(() => expect(router.replace).toHaveBeenCalled());
    });

    it("announces wrong credentials without navigating", async () => {
        server.use(
            http.post("*/api/v1/auth/login", () =>
                HttpResponse.json(
                    {
                        error: {
                            code: "INVALID_CREDENTIALS",
                            message: "Email or password is incorrect.",
                            correlationId: "c-1",
                        },
                    },
                    { status: 401 },
                ),
            ),
        );
        const user = setup();

        await fillAndSubmit(user);

        expect(await screen.findByRole("alert")).toHaveTextContent(
            API_ERROR_MESSAGES.INVALID_CREDENTIALS ?? "",
        );
        expect(screen.queryByText("c-1")).not.toBeInTheDocument();
        expect(router.replace).not.toHaveBeenCalled();
        expect(screen.getByRole("button", { name: copy.submit })).toBeEnabled();
    });

    it("shows server-side field errors on their fields", async () => {
        server.use(
            http.post("*/api/v1/auth/login", () =>
                HttpResponse.json(
                    {
                        error: {
                            code: "VALIDATION_FAILED",
                            message: "Validation failed: email",
                            details: { fieldErrors: { email: ["Enter a valid email address."] } },
                            correlationId: "c-2",
                        },
                    },
                    { status: 400 },
                ),
            ),
        );
        const user = setup();

        await fillAndSubmit(user);

        await waitFor(() =>
            expect(screen.getByLabelText(copy.email)).toHaveAccessibleDescription(
                "Enter a valid email address.",
            ),
        );
    });

    it("shows a reference for unexpected failures", async () => {
        server.use(
            http.post("*/api/v1/auth/login", () =>
                HttpResponse.json(
                    { error: { code: "INTERNAL_ERROR", message: "x", correlationId: "corr-9" } },
                    { status: 500 },
                ),
            ),
        );
        const user = setup();

        await fillAndSubmit(user);

        expect(await screen.findByRole("alert")).toHaveTextContent("corr-9");
    });
});
