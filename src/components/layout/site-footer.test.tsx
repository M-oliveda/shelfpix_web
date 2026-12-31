import { screen } from "@testing-library/react";

import { SOURCE_URL } from "@/config/site";
import { renderWithIntl, translator } from "@/test/intl";

import { SandboxBanner } from "./sandbox-banner";
import { SiteFooter } from "./site-footer";

describe("SiteFooter", () => {
    it("renders the content info landmark with the API docs and source links and license", () => {
        const t = translator("footer");
        renderWithIntl(<SiteFooter />);

        expect(screen.getByRole("contentinfo")).toHaveTextContent(t("tagline"));
        expect(screen.getByRole("link", { name: t("apiDocs") })).toHaveAttribute(
            "href",
            "/en/api-docs",
        );
        expect(screen.getByRole("link", { name: t("source") })).toHaveAttribute("href", SOURCE_URL);
        expect(screen.getByText(t("license"))).toBeInTheDocument();
    });
});

describe("SandboxBanner", () => {
    it.each(["en", "pt-BR"] as const)("states that payments are simulated (%s)", (locale) => {
        const t = translator("sandboxBanner", locale);
        renderWithIntl(<SandboxBanner />, { locale });

        expect(screen.getByText(`${t("label")}:`)).toBeInTheDocument();
        expect(screen.getByText(t("message"), { exact: false })).toBeInTheDocument();
    });
});
