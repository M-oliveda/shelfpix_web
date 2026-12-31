import { screen } from "@testing-library/react";

import { renderWithIntl, translator } from "@/test/intl";

import { AdminGate } from "./admin-gate";

const mocks = vi.hoisted(() => ({
    getCurrentUser: vi.fn(),
    redirect: vi.fn((path: string) => {
        throw new Error(`NEXT_REDIRECT ${path}`);
    }),
}));
vi.mock("@/server/auth/guards", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("./admin-transactions", () => ({ AdminTransactions: () => <p>admin transactions</p> }));
vi.mock("next/navigation", async (importOriginal) => ({
    ...(await importOriginal<typeof import("next/navigation")>()),
    redirect: mocks.redirect,
}));

const t = translator("admin.transactions");

describe("AdminGate", () => {
    it("sends visitors to sign-in and back", async () => {
        mocks.getCurrentUser.mockResolvedValue(null);

        await expect(AdminGate()).rejects.toThrow(
            "NEXT_REDIRECT /en/sign-in?next=%2Fadmin%2Ftransactions",
        );
    });

    it("tells customers the area is for admins only", async () => {
        mocks.getCurrentUser.mockResolvedValue({ id: "u1", role: "CUSTOMER" });

        renderWithIntl(await AdminGate());

        expect(screen.getByText(t("forbiddenTitle"))).toBeInTheDocument();
        expect(screen.getByRole("link", { name: t("backToCatalog") })).toHaveAttribute(
            "href",
            "/en",
        );
        expect(screen.queryByText("admin transactions")).not.toBeInTheDocument();
    });

    it("shows the transactions to admins", async () => {
        mocks.getCurrentUser.mockResolvedValue({ id: "a1", role: "ADMIN" });

        renderWithIntl(await AdminGate());

        expect(screen.getByText("admin transactions")).toBeInTheDocument();
    });
});
