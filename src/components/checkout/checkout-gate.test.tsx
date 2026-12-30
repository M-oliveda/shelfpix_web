import { QueryClientProvider } from "@tanstack/react-query";
import { screen } from "@testing-library/react";

import { createQueryClient } from "@/components/providers/app-providers";

import { resetCart, seedCart } from "@/test/cart";
import { renderWithIntl, translator } from "@/test/intl";

import { CheckoutGate } from "./checkout-gate";

const mocks = vi.hoisted(() => ({
    getCurrentUser: vi.fn(),
    redirect: vi.fn((path: string) => {
        throw new Error(`NEXT_REDIRECT ${path}`);
    }),
}));
vi.mock("@/server/auth/guards", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("next/navigation", async (importOriginal) => ({
    ...(await importOriginal<typeof import("next/navigation")>()),
    redirect: mocks.redirect,
    useRouter: () => ({ push: vi.fn() }),
}));

beforeEach(() => resetCart());

describe("CheckoutGate", () => {
    it("sends a signed-out visitor to sign-in, returning to checkout", async () => {
        mocks.getCurrentUser.mockResolvedValue(null);

        await expect(CheckoutGate()).rejects.toThrow("NEXT_REDIRECT /en/sign-in?next=%2Fcheckout");
    });

    it("shows checkout to a signed-in customer", async () => {
        mocks.getCurrentUser.mockResolvedValue({ id: "u1" });
        await seedCart([]);

        renderWithIntl(
            <QueryClientProvider client={createQueryClient()}>
                {await CheckoutGate()}
            </QueryClientProvider>,
        );

        expect(screen.getByText(translator("checkout")("emptyTitle"))).toBeInTheDocument();
    });
});
