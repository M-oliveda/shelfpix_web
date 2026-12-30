import { screen } from "@testing-library/react";

import { renderWithIntl, translator } from "@/test/intl";

describe("CartView before the cart loads", () => {
    it("shows a loading status", async () => {
        vi.resetModules();
        const { CartView } = await import("./cart-view");

        renderWithIntl(<CartView />);

        expect(screen.getByRole("status")).toHaveTextContent(translator("common")("loading"));
    });
});
