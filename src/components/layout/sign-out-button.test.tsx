import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

import { authCopy } from "@/config/auth";
import { server, setupMswServer } from "@/test/msw";

import { SignOutButton } from "./sign-out-button";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

setupMswServer();

const copy = authCopy.userMenu;

async function clickSignOut(): Promise<void> {
    render(<SignOutButton />);
    await userEvent.setup().click(screen.getByRole("button", { name: copy.signOut }));
}

describe("SignOutButton", () => {
    it("logs out and returns home", async () => {
        server.use(
            http.post("*/api/v1/auth/logout", () => new HttpResponse(null, { status: 204 })),
        );

        await clickSignOut();

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
        expect(router.refresh).toHaveBeenCalled();
    });

    it("treats an already-expired session as signed out", async () => {
        server.use(
            http.post("*/api/v1/auth/logout", () =>
                HttpResponse.json(
                    { error: { code: "UNAUTHENTICATED", message: "x", correlationId: "c" } },
                    { status: 401 },
                ),
            ),
        );

        await clickSignOut();

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
    });

    it("reports other failures and lets the user retry", async () => {
        server.use(http.post("*/api/v1/auth/logout", () => HttpResponse.error()));

        await clickSignOut();

        expect(await screen.findByRole("alert")).toHaveTextContent(copy.signOutFailed);
        expect(screen.getByRole("button", { name: copy.signOut })).toBeEnabled();
        expect(router.replace).not.toHaveBeenCalled();
    });
});
