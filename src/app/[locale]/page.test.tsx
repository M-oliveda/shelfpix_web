import { screen } from "@testing-library/react";

import { renderWithIntl, translator } from "@/test/intl";

import AdminTransactionsPage, {
    generateMetadata as adminTransactionsMetadata,
} from "./admin/transactions/page";
import BookPage, { generateMetadata as bookMetadata } from "./books/[slug]/page";
import CartPage, { generateMetadata as cartMetadata } from "./cart/page";
import CheckoutPage, { generateMetadata as checkoutMetadata } from "./checkout/page";
import OrderPage, { generateMetadata as orderMetadata } from "./orders/[id]/page";
import OrderHistoryPage, { generateMetadata as orderHistoryMetadata } from "./orders/page";
import CatalogPage, { generateMetadata as catalogMetadata } from "./page";

// Data-bound parts are async Server Components (tested next to their components); jsdom renders
// on the client, so synchronous stand-ins take their place here.
const mocks = vi.hoisted(() => ({ findBookBySlug: vi.fn() }));
vi.mock("@/components/catalog/catalog-results", () => ({
    CatalogResults: () => <p>catalog results</p>,
}));
vi.mock("@/components/catalog/book-detail", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/components/catalog/book-detail")>()),
    BookDetail: () => <h1>book detail</h1>,
    findBookBySlug: mocks.findBookBySlug,
}));
vi.mock("@/components/cart/cart-view", () => ({ CartView: () => <p>cart view</p> }));
vi.mock("@/components/checkout/checkout-gate", () => ({
    CheckoutGate: () => <p>checkout gate</p>,
}));
vi.mock("@/components/orders/order-detail", () => ({ OrderDetail: () => <p>order detail</p> }));
vi.mock("@/components/orders/order-history", () => ({
    OrderHistory: () => <p>order history</p>,
}));
vi.mock("@/components/admin/admin-gate", () => ({ AdminGate: () => <p>admin gate</p> }));

const locale = Promise.resolve({ locale: "en" });
const searchParams = Promise.resolve({});

function expectPageShell(content: string): void {
    expect(screen.getByRole("main")).toHaveAttribute("id", "main");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByText(content)).toBeInTheDocument();
}

describe("catalog page", () => {
    it("renders the catalog heading around the results", async () => {
        const t = translator("catalog");
        renderWithIntl(<CatalogPage params={locale} searchParams={searchParams} />);

        expectPageShell("catalog results");
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(t("title"));
        expect((await catalogMetadata()).title).toBe(t("metaTitle"));
    });
});

describe("book page", () => {
    const params = Promise.resolve({ locale: "en", slug: "pix" });

    it("renders the back link and the book", () => {
        renderWithIntl(<BookPage params={params} searchParams={searchParams} />);

        expectPageShell("book detail");
        expect(
            screen.getByRole("link", { name: translator("book")("backToCatalog") }),
        ).toBeInTheDocument();
    });

    it("titles the page with the book, or as not found", async () => {
        mocks.findBookBySlug.mockResolvedValueOnce({ title: "Pix", description: "About Pix." });
        await expect(bookMetadata({ params, searchParams })).resolves.toEqual({
            title: "Pix",
            description: "About Pix.",
        });

        mocks.findBookBySlug.mockResolvedValueOnce(null);
        expect((await bookMetadata({ params, searchParams })).title).toBe(
            translator("book")("notFoundTitle"),
        );
    });
});

describe("cart, checkout and order pages", () => {
    it.each([
        ["cart", CartPage, cartMetadata, "cart view"],
        ["checkout", CheckoutPage, checkoutMetadata, "checkout gate"],
        ["orders", OrderPage, orderMetadata, "order detail"],
        ["orderHistory", OrderHistoryPage, orderHistoryMetadata, "order history"],
    ] as const)(
        "%s renders one h1 around its content and sets a title",
        async (namespace, Page, metadata, content) => {
            const t = translator(namespace);
            const params = Promise.resolve({ locale: "en", id: "o1" });
            renderWithIntl(<Page params={params} searchParams={searchParams} />);

            expectPageShell(content);
            expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(t("title"));
            expect((await metadata()).title).toBe(t("metaTitle"));
        },
    );

    it("keeps order pages out of search indexes", async () => {
        expect((await orderMetadata()).robots).toEqual({ index: false, follow: false });
        expect((await orderHistoryMetadata()).robots).toEqual({ index: false, follow: false });
    });
});

describe("admin transactions page", () => {
    it("renders one h1 around the admin gate, with a private title", async () => {
        const t = translator("admin.transactions");
        renderWithIntl(<AdminTransactionsPage />);

        expectPageShell("admin gate");
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(t("title"));
        const metadata = await adminTransactionsMetadata();
        expect(metadata.title).toBe(t("metaTitle"));
        expect(metadata.robots).toEqual({ index: false, follow: false });
    });
});
