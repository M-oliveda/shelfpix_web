import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithIntl, translator } from "@/test/intl";

import { SkipLink } from "./skip-link";

describe("SkipLink", () => {
    it("is the first element reached with Tab and targets the main landmark", async () => {
        const user = userEvent.setup();
        renderWithIntl(
            <>
                <SkipLink />
                <a href="#catalog">Catalog</a>
            </>,
        );

        await user.tab();

        const link = screen.getByRole("link", { name: translator("common")("skipLink") });
        expect(link).toHaveFocus();
        expect(link).toHaveAttribute("href", "#main");
        // Hidden until focused; the focus-visible utilities reveal it.
        expect(link).toHaveClass("sr-only", "focus-visible:not-sr-only");
        // A solid, high-contrast outline marks focus (WCAG 1.4.11).
        expect(link).toHaveClass("focus-visible:outline-2", "focus-visible:outline-primary");
    });
});
