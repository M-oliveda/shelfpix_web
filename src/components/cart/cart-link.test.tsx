import { screen } from "@testing-library/react";

import { BOOK, resetCart, seedCart } from "@/test/cart";
import { renderWithIntl, translator } from "@/test/intl";

import { CartLink } from "./cart-link";

const t = translator("header");

beforeEach(() => resetCart());

describe("CartLink", () => {
    it("announces the number of copies once the cart has loaded", async () => {
        await seedCart([{ ...BOOK, quantity: 3 }]);

        renderWithIntl(<CartLink />);

        const link = screen.getByRole("link", {
            name: `${t("cart")}${t("cartItems", { count: 3 })}`,
        });
        expect(link).toHaveAttribute("href", "/en/cart");
        expect(link).toHaveTextContent("3");
    });

    it("says the cart is empty without showing a badge", async () => {
        await seedCart([]);

        renderWithIntl(<CartLink />);

        expect(
            screen.getByRole("link", { name: `${t("cart")}${t("cartItems", { count: 0 })}` }),
        ).not.toHaveTextContent("0");
    });
});
