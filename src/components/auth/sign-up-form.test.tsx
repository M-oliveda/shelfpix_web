import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

import { API_ERROR_MESSAGES, authCopy } from "@/config/auth";
import { server, setupMswServer } from "@/test/msw";

import { SignUpForm } from "./sign-up-form";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

setupMswServer();

const copy = authCopy.signUp;

function setup(): ReturnType<typeof userEvent.setup> {
    render(<SignUpForm next="/" />);
    return userEvent.setup();
}

async function fill(
    user: ReturnType<typeof userEvent.setup>,
    password = "correct horse",
): Promise<void> {
    await user.type(screen.getByLabelText(copy.name), "  Ada  ");
    await user.type(screen.getByLabelText(copy.email), "ada@example.com");
    await user.type(screen.getByLabelText(copy.password), password);
}

describe("SignUpForm", () => {
    it("describes the password rule and uses new-password autocomplete", () => {
        setup();

        const password = screen.getByLabelText(copy.password);
        expect(password).toHaveAccessibleDescription(copy.passwordHint);
        expect(password).toHaveAttribute("autocomplete", "new-password");
        expect(screen.getByLabelText(copy.name)).toHaveAttribute("autocomplete", "name");
    });

    it("rejects a short password before calling the API", async () => {
        const user = setup();

        await fill(user, "short");
        await user.click(screen.getByRole("button", { name: copy.submit }));

        const password = screen.getByLabelText(copy.password);
        expect(password).toHaveAttribute("aria-invalid", "true");
        expect(password).toHaveAccessibleDescription(
            `${copy.passwordHint} Use at least 12 characters.`,
        );
        await waitFor(() => expect(password).toHaveFocus());
    });

    it("creates the account and continues to `next`", async () => {
        let body: unknown;
        server.use(
            http.post("*/api/v1/auth/register", async ({ request }) => {
                body = await request.json();
                return HttpResponse.json({ user: {} }, { status: 201 });
            }),
        );
        const user = setup();

        await fill(user);
        await user.click(screen.getByRole("button", { name: copy.submit }));

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
        expect(router.refresh).toHaveBeenCalled();
        expect(body).toEqual({ name: "Ada", email: "ada@example.com", password: "correct horse" });
    });

    it("explains a taken email", async () => {
        server.use(
            http.post("*/api/v1/auth/register", () =>
                HttpResponse.json(
                    { error: { code: "EMAIL_TAKEN", message: "Taken.", correlationId: "c" } },
                    { status: 409 },
                ),
            ),
        );
        const user = setup();

        await fill(user);
        await user.click(screen.getByRole("button", { name: copy.submit }));

        expect(await screen.findByRole("alert")).toHaveTextContent(
            API_ERROR_MESSAGES.EMAIL_TAKEN ?? "",
        );
        expect(router.replace).not.toHaveBeenCalled();
    });

    it("maps server field errors onto the fields", async () => {
        server.use(
            http.post("*/api/v1/auth/register", () =>
                HttpResponse.json(
                    {
                        error: {
                            code: "VALIDATION_FAILED",
                            message: "Validation failed: name",
                            details: { fieldErrors: { name: ["Enter your name."] } },
                            correlationId: "c",
                        },
                    },
                    { status: 400 },
                ),
            ),
        );
        const user = setup();

        await fill(user);
        await user.click(screen.getByRole("button", { name: copy.submit }));

        await waitFor(() =>
            expect(screen.getByLabelText(copy.name)).toHaveAccessibleDescription(
                "Enter your name.",
            ),
        );
    });

    it("tells the user when Shelfpix is unreachable", async () => {
        server.use(http.post("*/api/v1/auth/register", () => HttpResponse.error()));
        const user = setup();

        await fill(user);
        await user.click(screen.getByRole("button", { name: copy.submit }));

        expect(await screen.findByRole("alert")).toHaveTextContent(
            API_ERROR_MESSAGES.NETWORK_ERROR ?? "",
        );
    });
});
