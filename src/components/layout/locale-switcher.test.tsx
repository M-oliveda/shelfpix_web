import { screen } from "@testing-library/react";

import { renderWithIntl } from "@/test/intl";

import { LocaleSwitcher } from "./locale-switcher";

vi.mock("next/navigation", async (importOriginal) => ({
    ...(await importOriginal<typeof import("next/navigation")>()),
    usePathname: () => "/pt-BR/books/clean-code",
}));

describe("LocaleSwitcher", () => {
    it("links to the current page in every locale and marks the active one", () => {
        renderWithIntl(<LocaleSwitcher />, { locale: "pt-BR" });

        expect(screen.getByRole("list", { name: "Idioma" })).toBeInTheDocument();
        const english = screen.getByRole("link", { name: /English/ });
        const portuguese = screen.getByRole("link", { name: /Português/ });

        expect(english).toHaveAttribute("href", "/en/books/clean-code");
        expect(english).toHaveAttribute("lang", "en");
        expect(english).not.toHaveAttribute("aria-current");
        expect(portuguese).toHaveAttribute("href", "/pt-BR/books/clean-code");
        expect(portuguese).toHaveAttribute("aria-current", "true");
    });
});
