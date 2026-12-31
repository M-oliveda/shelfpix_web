import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { useCartStore } from "@/stores/cart-store";
import { BOOK, OTHER_BOOK, resetCart, seedCart } from "@/test/cart";
import { renderWithIntl, translator } from "@/test/intl";

import { CartView } from "./cart-view";

const t = translator("cart");
const plain = (value: string | null): string => (value ?? "").replace(/\s/gu, " ");

beforeEach(() => resetCart());

describe("CartView", () => {
    it("shows the empty state with a way back to the catalog", async () => {
        await seedCart([]);
        renderWithIntl(<CartView />);

        expect(screen.getByText(t("emptyTitle"))).toBeInTheDocument();
        expect(screen.getByRole("link", { name: t("browse") })).toHaveAttribute("href", "/en");
    });

    it("lists the lines with line totals and the estimated subtotal", async () => {
        await seedCart([
            { ...BOOK, quantity: 2 },
            { ...OTHER_BOOK, quantity: 1 },
        ]);
        renderWithIntl(<CartView />);

        const list = screen.getByRole("list", { name: t("itemsLabel") });
        expect(within(list).getAllByRole("listitem")).toHaveLength(2);
        expect(within(list).getByRole("link", { name: BOOK.title })).toHaveAttribute(
            "href",
            `/en/books/${BOOK.slug}`,
        );
        expect(plain(list.textContent)).toContain("R$99.80");
        expect(plain(screen.getByText(t("subtotal")).nextSibling?.textContent ?? "")).toBe(
            "R$129.70",
        );
        expect(screen.getByRole("link", { name: t("checkout") })).toHaveAttribute(
            "href",
            "/en/checkout",
        );
    });

    it("changes quantities within the limits and removes lines", async () => {
        await seedCart([{ ...BOOK, quantity: 1 }]);
        const user = userEvent.setup();
        renderWithIntl(<CartView />);

        const decrease = screen.getByRole("button", { name: t("decrease", { title: BOOK.title }) });
        const increase = screen.getByRole("button", { name: t("increase", { title: BOOK.title }) });
        expect(decrease).toBeDisabled();

        await user.click(increase);
        expect(useCartStore.getState().items[0]?.quantity).toBe(2);
        expect(
            screen.getByRole("group", { name: t("quantityFor", { title: BOOK.title }) }),
        ).toHaveTextContent("2");

        await user.click(decrease);
        expect(useCartStore.getState().items[0]?.quantity).toBe(1);

        await user.click(screen.getByRole("button", { name: t("remove", { title: BOOK.title }) }));
        expect(screen.getByText(t("emptyTitle"))).toBeInTheDocument();
    });

    it("disables adding beyond the limit", async () => {
        await seedCart([{ ...BOOK, quantity: 5 }]);
        renderWithIntl(<CartView />);

        expect(
            screen.getByRole("button", { name: t("increase", { title: BOOK.title }) }),
        ).toBeDisabled();
    });
});
