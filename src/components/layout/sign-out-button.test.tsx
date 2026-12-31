import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

import { renderWithIntl, translator } from "@/test/intl";
import { server, setupMswServer } from "@/test/msw";

import { SignOutButton } from "./sign-out-button";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", async (importOriginal) => ({
    ...(await importOriginal<typeof import("next/navigation")>()),
    useRouter: () => router,
}));

setupMswServer();

const copy = translator("auth.userMenu");

async function clickSignOut(): Promise<void> {
    renderWithIntl(<SignOutButton />);
    await userEvent.setup().click(screen.getByRole("button", { name: copy("signOut") }));
}

describe("SignOutButton", () => {
    it("logs out and returns home", async () => {
        server.use(
            http.post("*/api/v1/auth/logout", () => new HttpResponse(null, { status: 204 })),
        );

        await clickSignOut();

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/en"));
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

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/en"));
    });

    it("reports other failures and lets the user retry", async () => {
        server.use(http.post("*/api/v1/auth/logout", () => HttpResponse.error()));

        await clickSignOut();

        expect(await screen.findByRole("alert")).toHaveTextContent(copy("signOutFailed"));
        expect(screen.getByRole("button", { name: copy("signOut") })).toBeEnabled();
        expect(router.replace).not.toHaveBeenCalled();
    });
});
