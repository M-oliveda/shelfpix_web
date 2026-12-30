import { render, screen } from "@testing-library/react";

import { authCopy } from "@/config/auth";
import { site } from "@/config/site";

import { SiteHeader } from "./site-header";

// The real menu is an async Server Component (tested in user-menu.test.tsx); jsdom renders on
// the client, so a synchronous stand-in takes its place here.
vi.mock("./user-menu", () => ({ UserMenu: () => <span>account menu</span> }));

describe("SiteHeader", () => {
    it("renders a banner with the home link and a labelled account nav", () => {
        render(<SiteHeader />);

        expect(screen.getByRole("banner")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: site.name })).toHaveAttribute("href", "/");
        expect(screen.getByRole("navigation", { name: authCopy.userMenu.label })).toHaveTextContent(
            "account menu",
        );
    });
});
