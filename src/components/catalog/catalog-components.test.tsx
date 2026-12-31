import { screen, within } from "@testing-library/react";

import { renderWithIntl, translator } from "@/test/intl";
import { productView } from "@/test/products";

import { BookGrid, BookGridSkeleton } from "./book-grid";
import { CatalogPagination, catalogHref } from "./catalog-pagination";
import { CatalogSearch } from "./catalog-search";

const t = translator("catalog");
const pager = translator("pagination");

describe("BookGrid", () => {
    it("lists books as cards linking to their page, with BRL prices", () => {
        const books = [
            productView(),
            productView({ id: "b2", slug: "second", title: "Second", priceCents: 1990 }),
        ];
        renderWithIntl(<BookGrid books={books} />, { locale: "pt-BR" });

        const items = screen.getAllByRole("listitem");
        expect(items).toHaveLength(2);
        expect(
            within(items[0] as HTMLElement).getByRole("heading", { level: 2 }),
        ).toHaveTextContent("Pix in Practice");
        expect(screen.getByRole("link", { name: "Second" })).toHaveAttribute(
            "href",
            "/pt-BR/books/second",
        );
        expect(items[1]?.textContent?.replace(/\s/gu, " ")).toContain("R$ 19,90");
        expect(items[0]?.querySelector("img")).toHaveAttribute("loading", "eager");
    });

    it("renders a skeleton hidden from assistive technology", () => {
        const { container } = renderWithIntl(<BookGridSkeleton count={3} />);

        expect(container.firstChild).toHaveAttribute("aria-hidden", "true");
        expect(container.firstChild?.childNodes).toHaveLength(3);
    });
});

describe("CatalogSearch", () => {
    it("is a labelled GET search form keeping the current query", () => {
        renderWithIntl(<CatalogSearch query="pix" />);

        const field = screen.getByRole("searchbox", { name: t("searchLabel") });
        expect(field).toHaveValue("pix");
        expect(field).toHaveAttribute("name", "q");
        expect(field).toHaveAttribute("maxLength", "100");
        expect(screen.getByRole("search")).not.toHaveAttribute("method", "post");
        expect(screen.getByRole("button", { name: t("searchSubmit") })).toHaveAttribute(
            "type",
            "submit",
        );
    });
});

describe("CatalogPagination", () => {
    it("is hidden on a single page", () => {
        const { container } = renderWithIntl(<CatalogPagination page={1} totalPages={1} />);

        expect(container).toBeEmptyDOMElement();
    });

    it("links to the neighbouring pages and keeps the search", () => {
        renderWithIntl(<CatalogPagination page={2} totalPages={3} query="pix" />);

        const nav = screen.getByRole("navigation", { name: t("pagination") });
        expect(nav).toHaveTextContent(pager("pageOf", { page: 2, totalPages: 3 }));
        expect(screen.getByRole("link", { name: pager("previousLabel") })).toHaveAttribute(
            "href",
            "/en?q=pix",
        );
        expect(screen.getByRole("link", { name: pager("nextLabel") })).toHaveAttribute(
            "href",
            "/en?q=pix&page=3",
        );
    });

    it("has no previous link on the first page and no next link on the last", () => {
        const { unmount } = renderWithIntl(<CatalogPagination page={1} totalPages={2} />);
        expect(
            screen.queryByRole("link", { name: pager("previousLabel") }),
        ).not.toBeInTheDocument();
        unmount();

        renderWithIntl(<CatalogPagination page={2} totalPages={2} />);
        expect(screen.queryByRole("link", { name: pager("nextLabel") })).not.toBeInTheDocument();
    });
});

describe("catalogHref", () => {
    it("omits page 1 and an empty search", () => {
        expect(catalogHref(1)).toEqual({ pathname: "/", query: {} });
        expect(catalogHref(4, "a")).toEqual({ pathname: "/", query: { q: "a", page: "4" } });
    });
});
