import { screen } from "@testing-library/react";

import { SITE_NAME } from "@/config/site";
import { renderWithIntl, translator } from "@/test/intl";

import { SiteHeader } from "./site-header";

// The real menu is an async Server Component (tested in user-menu.test.tsx); jsdom renders on
// the client, so a synchronous stand-in takes its place here.
vi.mock("./user-menu", () => ({ UserMenu: () => <span>account menu</span> }));
vi.mock("./locale-switcher", () => ({ LocaleSwitcher: () => <span>locale switcher</span> }));

describe("SiteHeader", () => {
    it("renders a banner with the home link and a labelled account nav", () => {
        renderWithIntl(<SiteHeader />);

        expect(screen.getByRole("banner")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: SITE_NAME })).toHaveAttribute("href", "/en");
        expect(
            screen.getByRole("navigation", { name: translator("header")("account") }),
        ).toHaveTextContent("account menu");
        expect(screen.getByText("locale switcher")).toBeInTheDocument();
    });
});
