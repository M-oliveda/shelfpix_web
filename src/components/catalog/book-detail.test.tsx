import { screen } from "@testing-library/react";

import { NotFoundError } from "@/lib/errors";
import { resetCart } from "@/test/cart";
import { renderWithIntl, translator } from "@/test/intl";
import { productView } from "@/test/products";

import { BackToCatalogLink, BookDetail, BookDetailSkeleton, findBookBySlug } from "./book-detail";

const mocks = vi.hoisted(() => ({
    getProductBySlug: vi.fn(),
    notFound: vi.fn(() => {
        throw new Error("NEXT_NOT_FOUND");
    }),
}));
vi.mock("@/server/services/catalog.service", () => ({ getProductBySlug: mocks.getProductBySlug }));
vi.mock("next/navigation", async (importOriginal) => ({
    ...(await importOriginal<typeof import("next/navigation")>()),
    notFound: mocks.notFound,
}));

const t = translator("book");
const params = (slug: string) => Promise.resolve({ slug });

beforeEach(() => resetCart());

describe("findBookBySlug", () => {
    it("returns the product", async () => {
        mocks.getProductBySlug.mockResolvedValue(productView());

        await expect(findBookBySlug("pix-in-practice")).resolves.toMatchObject({
            title: "Pix in Practice",
        });
    });

    it("returns null for a malformed slug without querying", async () => {
        await expect(findBookBySlug("Bad Slug")).resolves.toBeNull();
        expect(mocks.getProductBySlug).not.toHaveBeenCalled();
    });

    it("returns null for a missing product and rethrows other failures", async () => {
        mocks.getProductBySlug.mockRejectedValueOnce(new NotFoundError("PRODUCT_NOT_FOUND", "x"));
        await expect(findBookBySlug("gone")).resolves.toBeNull();

        mocks.getProductBySlug.mockRejectedValueOnce(new TypeError("db down"));
        await expect(findBookBySlug("any")).rejects.toThrow("db down");
    });
});

describe("BookDetail", () => {
    it("renders the book as the page's h1 with facts and the add-to-cart action", async () => {
        mocks.getProductBySlug.mockResolvedValue(productView());

        renderWithIntl(await BookDetail({ params: params("pix-in-practice") }));

        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Pix in Practice");
        expect(screen.getByText(t("pages", { count: 180 }))).toBeInTheDocument();
        expect(screen.getByText("Everything about Pix.")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: t("addToCart") })).toBeInTheDocument();
    });

    it("renders the 404 page for an unknown book", async () => {
        mocks.getProductBySlug.mockRejectedValue(new NotFoundError("PRODUCT_NOT_FOUND", "x"));

        await expect(BookDetail({ params: params("gone") })).rejects.toThrow("NEXT_NOT_FOUND");
    });
});

describe("book page parts", () => {
    it("link back to the catalog and announce loading", () => {
        renderWithIntl(
            <>
                <BackToCatalogLink />
                <BookDetailSkeleton label="Loading…" />
            </>,
        );

        expect(screen.getByRole("link", { name: t("backToCatalog") })).toHaveAttribute(
            "href",
            "/en",
        );
        expect(screen.getByRole("status")).toHaveTextContent("Loading…");
    });
});
