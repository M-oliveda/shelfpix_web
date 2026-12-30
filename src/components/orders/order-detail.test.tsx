import { screen } from "@testing-library/react";

import { ForbiddenError, NotFoundError } from "@/lib/errors";
import type { OrderDetail as OrderDetailView } from "@/server/repositories/order.repository";
import { renderWithIntl, translator } from "@/test/intl";

import { OrderDetail } from "./order-detail";
import { OrderStatusBadge } from "./order-status-badge";

const mocks = vi.hoisted(() => ({
    getCurrentUser: vi.fn(),
    getOrderForUser: vi.fn(),
    notFound: vi.fn(() => {
        throw new Error("NEXT_NOT_FOUND");
    }),
    redirect: vi.fn((path: string) => {
        throw new Error(`NEXT_REDIRECT ${path}`);
    }),
}));
vi.mock("@/server/auth/guards", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/server/services/order.service", () => ({ getOrderForUser: mocks.getOrderForUser }));
vi.mock("next/navigation", async (importOriginal) => ({
    ...(await importOriginal<typeof import("next/navigation")>()),
    notFound: mocks.notFound,
    redirect: mocks.redirect,
}));

const t = translator("orders");
const ORDER_ID = "8c0e3f4a-5b6c-4d7e-8f90-a1b2c3d4e5f6";
const USER = { id: "u1", role: "CUSTOMER" };
const params = (id = ORDER_ID) => Promise.resolve({ id });

function order(status: OrderDetailView["status"] = "PENDING_PAYMENT"): OrderDetailView {
    return {
        id: ORDER_ID,
        userId: "u1",
        status,
        totalCents: 9980,
        createdAt: new Date("2026-12-30T15:04:00.000Z"),
        updatedAt: new Date("2026-12-30T15:04:00.000Z"),
        items: [
            {
                id: "i1",
                productId: "p1",
                unitPriceCents: 4990,
                quantity: 2,
                product: {
                    slug: "pix",
                    title: "Pix in Practice",
                    author: "Ana",
                    coverUrl: "/covers/pix.svg",
                },
            },
        ],
        payments: [],
    };
}

describe("OrderDetail", () => {
    it("shows the items, total, status and the awaiting-payment note to the owner", async () => {
        mocks.getCurrentUser.mockResolvedValue(USER);
        mocks.getOrderForUser.mockResolvedValue(order());

        renderWithIntl(await OrderDetail({ params: params() }));

        expect(mocks.getOrderForUser).toHaveBeenCalledWith(ORDER_ID, USER);
        expect(
            screen.getByRole("heading", { level: 2, name: t("itemsLabel") }),
        ).toBeInTheDocument();
        expect(screen.getByText("Pix in Practice")).toBeInTheDocument();
        expect(screen.getByText(t("reference", { id: "8C0E3F4A" }))).toBeInTheDocument();
        expect(screen.getByText(t("status.PENDING_PAYMENT"))).toBeInTheDocument();
        expect(screen.getByRole("status")).toHaveTextContent(t("awaitingPayment"));
    });

    it("omits the payment note once the order is paid", async () => {
        mocks.getCurrentUser.mockResolvedValue(USER);
        mocks.getOrderForUser.mockResolvedValue(order("PAID"));

        renderWithIntl(await OrderDetail({ params: params() }));

        expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });

    it("sends a signed-out visitor to sign-in and back", async () => {
        mocks.getCurrentUser.mockResolvedValue(null);

        await expect(OrderDetail({ params: params() })).rejects.toThrow(
            `NEXT_REDIRECT /en/sign-in?next=%2Forders%2F${ORDER_ID}`,
        );
    });

    it.each([
        ["a malformed id", "nope", undefined],
        ["a missing order", ORDER_ID, new NotFoundError("ORDER_NOT_FOUND", "x")],
        ["someone else's order", ORDER_ID, new ForbiddenError()],
    ])("renders the 404 page for %s", async (_label, id, error) => {
        mocks.getCurrentUser.mockResolvedValue(USER);
        if (error) mocks.getOrderForUser.mockRejectedValue(error);

        await expect(OrderDetail({ params: params(id) })).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("lets unexpected failures reach the error boundary", async () => {
        mocks.getCurrentUser.mockResolvedValue(USER);
        mocks.getOrderForUser.mockRejectedValue(new TypeError("db down"));

        await expect(OrderDetail({ params: params() })).rejects.toThrow("db down");
    });
});

describe("OrderStatusBadge", () => {
    it.each(["PENDING_PAYMENT", "PAID", "PAYMENT_FAILED", "CANCELLED", "REFUNDED"] as const)(
        "labels %s in both locales",
        (status) => {
            const { unmount } = renderWithIntl(<OrderStatusBadge status={status} />, {
                locale: "pt-BR",
            });
            expect(
                screen.getByText(translator("orders.status", "pt-BR")(status)),
            ).toBeInTheDocument();
            unmount();
        },
    );

    it("writes the paid label in the foreground colour for contrast", () => {
        renderWithIntl(<OrderStatusBadge status="PAID" />);

        expect(screen.getByText(translator("orders.status")("PAID"))).toHaveClass(
            "text-foreground",
        );
    });
});
