import { screen } from "@testing-library/react";

import { renderWithIntl, translator } from "@/test/intl";

import { UserMenu } from "./user-menu";

const mocks = vi.hoisted(() => ({ getCurrentUser: vi.fn(), warn: vi.fn() }));

vi.mock("@/server/auth/guards", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/lib/logger", () => ({ getLogger: () => ({ warn: mocks.warn }) }));
vi.mock("next/navigation", async (importOriginal) => ({
    ...(await importOriginal<typeof import("next/navigation")>()),
    useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));

const copy = translator("auth.userMenu");

describe("UserMenu", () => {
    it("offers sign-in and sign-up to visitors", async () => {
        mocks.getCurrentUser.mockResolvedValue(null);

        renderWithIntl(await UserMenu());

        expect(screen.getByRole("link", { name: copy("signIn") })).toHaveAttribute(
            "href",
            "/en/sign-in",
        );
        expect(screen.getByRole("link", { name: copy("signUp") })).toHaveAttribute(
            "href",
            "/en/sign-up",
        );
        expect(screen.queryByRole("button", { name: copy("signOut") })).not.toBeInTheDocument();
    });

    it("shows the signed-in user, their orders and a sign-out button", async () => {
        mocks.getCurrentUser.mockResolvedValue({
            id: "u1",
            name: "Grace Hopper",
            role: "CUSTOMER",
        });

        renderWithIntl(await UserMenu());

        expect(screen.getByText("Grace Hopper")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: copy("myOrders") })).toHaveAttribute(
            "href",
            "/en/orders",
        );
        expect(
            screen.queryByRole("link", { name: copy("adminTransactions") }),
        ).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: copy("signOut") })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: copy("signIn") })).not.toBeInTheDocument();
    });

    it("links admins to the transactions screen", async () => {
        mocks.getCurrentUser.mockResolvedValue({ id: "a1", name: "Ada", role: "ADMIN" });

        renderWithIntl(await UserMenu());

        expect(screen.getByRole("link", { name: copy("adminTransactions") })).toHaveAttribute(
            "href",
            "/en/admin/transactions",
        );
    });

    it("falls back to the signed-out menu when the session lookup fails", async () => {
        mocks.getCurrentUser.mockRejectedValue(new TypeError("db down"));

        renderWithIntl(await UserMenu());

        expect(screen.getByRole("link", { name: copy("signIn") })).toBeInTheDocument();
        expect(mocks.warn).toHaveBeenCalledWith("auth.session_lookup_failed", {
            errorName: "TypeError",
        });
    });

    it("logs non-error rejections by type", async () => {
        mocks.getCurrentUser.mockRejectedValue("nope");

        renderWithIntl(await UserMenu());

        expect(mocks.warn).toHaveBeenCalledWith("auth.session_lookup_failed", {
            errorName: "string",
        });
    });
});
