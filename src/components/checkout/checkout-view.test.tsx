import { QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

import { createQueryClient } from "@/components/providers/app-providers";
import { useCartStore } from "@/stores/cart-store";
import { BOOK, OTHER_BOOK, resetCart, seedCart } from "@/test/cart";
import { renderWithIntl, translator } from "@/test/intl";
import { server, setupMswServer } from "@/test/msw";

import { CheckoutView } from "./checkout-view";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", async (importOriginal) => ({
    ...(await importOriginal<typeof import("next/navigation")>()),
    useRouter: () => router,
}));

setupMswServer();

const t = translator("checkout");
const errors = translator("errors");
const ORDER_ID = "8c0e3f4a-5b6c-4d7e-8f90-a1b2c3d4e5f6";

function errorReply(status: number, code: string, details?: Record<string, unknown>) {
    return HttpResponse.json(
        { error: { code, message: "x", correlationId: "corr-9", ...(details && { details }) } },
        { status },
    );
}

async function setup(): Promise<ReturnType<typeof userEvent.setup>> {
    await seedCart([
        { ...BOOK, quantity: 2 },
        { ...OTHER_BOOK, quantity: 1 },
    ]);
    renderWithIntl(
        <QueryClientProvider client={createQueryClient()}>
            <CheckoutView />
        </QueryClientProvider>,
    );
    return userEvent.setup();
}

beforeEach(() => {
    resetCart();
    router.push.mockClear();
});

describe("CheckoutView", () => {
    it("shows the empty state without items", async () => {
        await seedCart([]);
        renderWithIntl(
            <QueryClientProvider client={createQueryClient()}>
                <CheckoutView />
            </QueryClientProvider>,
        );

        expect(screen.getByText(t("emptyTitle"))).toBeInTheDocument();
    });

    it("sends only ids and quantities, then clears the cart and opens the order", async () => {
        let body: unknown;
        server.use(
            http.post("*/api/v1/orders", async ({ request }) => {
                body = await request.json();
                return HttpResponse.json({ order: { id: ORDER_ID } }, { status: 201 });
            }),
        );
        const user = await setup();

        expect(screen.getAllByRole("listitem")).toHaveLength(2);
        await user.click(screen.getByRole("button", { name: t("placeOrder") }));

        await waitFor(() => expect(router.push).toHaveBeenCalledWith(`/en/orders/${ORDER_ID}`));
        expect(body).toEqual({
            items: [
                { productId: BOOK.productId, quantity: 2 },
                { productId: OTHER_BOOK.productId, quantity: 1 },
            ],
        });
        expect(useCartStore.getState().items).toEqual([]);
        expect(screen.getByRole("status")).toHaveTextContent(t("placed"));
    });

    it("disables the button while the order is being placed", async () => {
        let release: () => void = () => undefined;
        server.use(
            http.post("*/api/v1/orders", async () => {
                await new Promise<void>((resolve) => {
                    release = resolve;
                });
                return HttpResponse.json({ order: { id: ORDER_ID } }, { status: 201 });
            }),
        );
        const user = await setup();

        await user.click(screen.getByRole("button", { name: t("placeOrder") }));

        expect(await screen.findByRole("button", { name: t("placing") })).toBeDisabled();
        release();
        await waitFor(() => expect(router.push).toHaveBeenCalled());
    });

    it("offers to remove products the server reports as unavailable", async () => {
        server.use(
            http.post("*/api/v1/orders", () =>
                errorReply(422, "PRODUCT_UNAVAILABLE", { productIds: [OTHER_BOOK.productId, 7] }),
            ),
        );
        const user = await setup();

        await user.click(screen.getByRole("button", { name: t("placeOrder") }));

        expect(await screen.findByRole("alert")).toHaveTextContent(errors("PRODUCT_UNAVAILABLE"));
        await user.click(screen.getByRole("button", { name: t("removeUnavailable") }));
        expect(useCartStore.getState().items.map((item) => item.productId)).toEqual([
            BOOK.productId,
        ]);
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("links to sign-in when the session has ended", async () => {
        server.use(http.post("*/api/v1/orders", () => errorReply(401, "UNAUTHENTICATED")));
        const user = await setup();

        await user.click(screen.getByRole("button", { name: t("placeOrder") }));

        expect(await screen.findByRole("alert")).toHaveTextContent(errors("UNAUTHENTICATED"));
        expect(screen.getByRole("link", { name: t("signInAgain") })).toHaveAttribute(
            "href",
            "/en/sign-in?next=%2Fcheckout",
        );
        expect(useCartStore.getState().items).toHaveLength(2);
    });

    it("shows a generic message with the reference for unexpected errors", async () => {
        server.use(http.post("*/api/v1/orders", () => errorReply(500, "INTERNAL_ERROR")));
        const user = await setup();

        await user.click(screen.getByRole("button", { name: t("placeOrder") }));

        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent(errors("UNEXPECTED"));
        expect(alert).toHaveTextContent("corr-9");
        expect(
            screen.queryByRole("button", { name: t("removeUnavailable") }),
        ).not.toBeInTheDocument();
    });

    it("explains a network failure", async () => {
        server.use(http.post("*/api/v1/orders", () => HttpResponse.error()));
        const user = await setup();

        await user.click(screen.getByRole("button", { name: t("placeOrder") }));

        expect(await screen.findByRole("alert")).toHaveTextContent(errors("NETWORK_ERROR"));
    });
});
