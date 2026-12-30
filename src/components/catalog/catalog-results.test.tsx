import { screen } from "@testing-library/react";

import { renderWithIntl, translator } from "@/test/intl";
import { productView } from "@/test/products";

import { CatalogResults, readCatalogQuery } from "./catalog-results";

const mocks = vi.hoisted(() => ({ listProducts: vi.fn() }));
vi.mock("@/server/services/catalog.service", () => ({ listProducts: mocks.listProducts }));

const t = translator("catalog");
const params = (value: Record<string, string | string[] | undefined>) => Promise.resolve(value);

function page(items: ReturnType<typeof productView>[], total: number, current = 1) {
    return {
        items,
        pageInfo: {
            page: current,
            pageSize: 12,
            total,
            totalPages: Math.max(1, Math.ceil(total / 12)),
        },
    };
}

describe("readCatalogQuery", () => {
    it("reads the search and page from the URL with the UI page size", async () => {
        await expect(readCatalogQuery(params({ q: ["pix", "x"], page: "2" }))).resolves.toEqual({
            q: "pix",
            page: 2,
            pageSize: 12,
        });
    });

    it("falls back to the first page for invalid values", async () => {
        await expect(readCatalogQuery(params({ page: "-1", pageSize: "500" }))).resolves.toEqual({
            page: 1,
            pageSize: 12,
        });
    });
});

describe("CatalogResults", () => {
    it("renders the search, the count and the books", async () => {
        mocks.listProducts.mockResolvedValue(page([productView()], 1));

        renderWithIntl(await CatalogResults({ searchParams: params({}) }));

        expect(screen.getByRole("search")).toBeInTheDocument();
        expect(screen.getByText(t("resultCount", { count: 1 }))).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Pix in Practice" })).toBeInTheDocument();
        expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    });

    it("shows the search term and a way to clear it", async () => {
        mocks.listProducts.mockResolvedValue(page([productView()], 13));

        renderWithIntl(await CatalogResults({ searchParams: params({ q: "pix" }) }));

        expect(mocks.listProducts).toHaveBeenCalledWith({ q: "pix", page: 1, pageSize: 12 });
        expect(
            screen.getByText(t("resultCountFor", { count: 13, query: "pix" }), { exact: false }),
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: t("clearSearch") })).toHaveAttribute("href", "/en");
        expect(screen.getByRole("navigation", { name: t("pagination") })).toBeInTheDocument();
    });

    it("shows the empty state when nothing matches", async () => {
        mocks.listProducts.mockResolvedValue(page([], 0));

        renderWithIntl(await CatalogResults({ searchParams: params({ q: "zzz" }) }));

        expect(screen.getByText(t("emptyTitle"))).toBeInTheDocument();
        expect(screen.getAllByRole("link", { name: t("clearSearch") }).at(-1)).toHaveAttribute(
            "href",
            "/en",
        );
    });

    it("offers the first page when the page is past the end", async () => {
        mocks.listProducts.mockResolvedValue(page([], 3, 9));

        renderWithIntl(await CatalogResults({ searchParams: params({ page: "9", q: "pix" }) }));

        expect(screen.getByText(t("emptyPageTitle"))).toBeInTheDocument();
        expect(screen.getByRole("link", { name: t("firstPage") })).toHaveAttribute(
            "href",
            "/en?q=pix",
        );
    });

    it("links to the first page without a search", async () => {
        mocks.listProducts.mockResolvedValue(page([], 3, 9));

        renderWithIntl(await CatalogResults({ searchParams: params({ page: "9" }) }));

        expect(screen.getByRole("link", { name: t("firstPage") })).toHaveAttribute("href", "/en");
    });
});
