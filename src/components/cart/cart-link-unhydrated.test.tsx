import { screen } from "@testing-library/react";

import { renderWithIntl, translator } from "@/test/intl";

describe("CartLink before the cart loads", () => {
    it("uses the plain label", async () => {
        vi.resetModules();
        const { CartLink } = await import("./cart-link");

        renderWithIntl(<CartLink />);

        expect(
            screen.getByRole("link", { name: translator("header")("cart") }),
        ).toBeInTheDocument();
    });
});
