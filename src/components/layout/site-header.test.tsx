import { screen } from "@testing-library/react";

import { SITE_NAME } from "@/config/site";
import { renderWithIntl, translator } from "@/test/intl";

import { SiteHeader } from "./site-header";

// The real menu is an async Server Component (tested in user-menu.test.tsx); jsdom renders on
// the client, so a synchronous stand-in takes its place here.
vi.mock("./user-menu", () => ({ UserMenu: () => <span>account menu</span> }));
vi.mock("./locale-switcher", () => ({ LocaleSwitcher: () => <span>locale switcher</span> }));
vi.mock("@/components/cart/cart-link", () => ({ CartLink: () => <a href="/en/cart">cart</a> }));

const t = translator("header");

describe("SiteHeader", () => {
    it("renders a banner with the home link and a labelled account nav", () => {
        renderWithIntl(<SiteHeader />);

        expect(screen.getByRole("banner")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: SITE_NAME })).toHaveAttribute("href", "/en");
        expect(screen.getByRole("navigation", { name: t("account") })).toHaveTextContent(
            "account menu",
        );
        expect(screen.getByText("locale switcher")).toBeInTheDocument();
    });

    it("opens with the sandbox notice", () => {
        renderWithIntl(<SiteHeader />);

        expect(screen.getByRole("banner")).toHaveTextContent(
            translator("sandboxBanner")("message"),
        );
    });

    it("links to the catalog and the cart in the primary nav", () => {
        renderWithIntl(<SiteHeader />);

        const nav = screen.getByRole("navigation", { name: t("primaryNav") });
        expect(nav).toContainElement(screen.getByRole("link", { name: t("catalog") }));
        expect(nav).toContainElement(screen.getByRole("link", { name: "cart" }));
    });
});
