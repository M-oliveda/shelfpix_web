import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { useCartStore } from "@/stores/cart-store";
import { BOOK, resetCart, seedCart } from "@/test/cart";
import { renderWithIntl, translator } from "@/test/intl";

import { AddToCartButton } from "./add-to-cart-button";

const t = translator("book");

beforeEach(() => resetCart());

describe("AddToCartButton", () => {
    it("adds a copy and confirms it with a link to the cart", async () => {
        await seedCart([]);
        const user = userEvent.setup();
        renderWithIntl(<AddToCartButton product={BOOK} />);

        await user.click(screen.getByRole("button", { name: t("addToCart") }));

        expect(useCartStore.getState().items).toEqual([{ ...BOOK, quantity: 1 }]);
        expect(screen.getByRole("status")).toHaveTextContent(t("added"));
        expect(screen.getByRole("link", { name: t("viewCart") })).toHaveAttribute(
            "href",
            "/en/cart",
        );
    });

    it("explains when the line is already at the limit", async () => {
        await seedCart([{ ...BOOK, quantity: 5 }]);
        const user = userEvent.setup();
        renderWithIntl(<AddToCartButton product={BOOK} />);

        await user.click(screen.getByRole("button", { name: t("addToCart") }));

        expect(screen.getByRole("status")).toHaveTextContent(t("limitReached", { max: 5 }));
        expect(useCartStore.getState().items[0]?.quantity).toBe(5);
    });
});
