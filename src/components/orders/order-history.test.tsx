import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithIntl, translator } from "@/test/intl";

import { OrderFilters } from "./order-filters";
import { OrderHistory } from "./order-history";
import { OrderList, type OrderListItem } from "./order-list";

const mocks = vi.hoisted(() => ({
    getCurrentUser: vi.fn(),
    listMyOrders: vi.fn(),
    redirect: vi.fn((path: string) => {
        throw new Error(`NEXT_REDIRECT ${path}`);
    }),
    router: { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() },
}));
vi.mock("@/server/auth/guards", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/server/services/order.service", () => ({ listMyOrders: mocks.listMyOrders }));
vi.mock("next/navigation", async (importOriginal) => ({
    ...(await importOriginal<typeof import("next/navigation")>()),
    redirect: mocks.redirect,
    useRouter: () => mocks.router,
}));

const t = translator("orderHistory");
const statuses = translator("orders.status");
const pager = translator("pagination");
const validation = translator("validation");

const USER = { id: "u1", role: "CUSTOMER" };
const EMPTY = { status: "", from: "", to: "" };

function summary(overrides: Partial<OrderListItem> = {}): OrderListItem {
    return {
        id: "8c0e3f4a-5b6c-4d7e-8f90-a1b2c3d4e5f6",
        status: "PAID",
        totalCents: 9980,
        itemCount: 2,
        createdAt: new Date("2026-12-30T15:04:00.000Z"),
        ...overrides,
    };
}

/** The service row behind a summary (repository shape, with `_count`). */
function row(item: OrderListItem = summary()) {
    return {
        id: item.id,
        userId: "u1",
        status: item.status,
        totalCents: item.totalCents,
        createdAt: new Date(item.createdAt),
        updatedAt: new Date(item.createdAt),
        _count: { items: item.itemCount },
    };
}

function page(items: OrderListItem[], total = items.length, pageNumber = 1) {
    return {
        items: items.map(row),
        pageInfo: {
            page: pageNumber,
            pageSize: 10,
            total,
            totalPages: Math.max(1, Math.ceil(total / 10)),
        },
    };
}

const render = async (search: Record<string, string> = {}) =>
    renderWithIntl(await OrderHistory({ searchParams: Promise.resolve(search) }));

beforeEach(() => {
    mocks.getCurrentUser.mockResolvedValue(USER);
});

describe("OrderHistory", () => {
    it("sends visitors to sign-in and back", async () => {
        mocks.getCurrentUser.mockResolvedValue(null);

        await expect(render()).rejects.toThrow("NEXT_REDIRECT /en/sign-in?next=%2Forders");
    });

    it("lists the customer's orders with the URL filters applied", async () => {
        mocks.listMyOrders.mockResolvedValue(page([summary()], 11));

        await render({ status: "PAID", from: "2026-12-01", to: "2026-12-31" });

        expect(mocks.listMyOrders).toHaveBeenCalledWith("u1", {
            status: "PAID",
            from: new Date("2026-12-01T00:00:00.000Z"),
            to: new Date("2026-12-31T23:59:59.999Z"),
            page: 1,
            pageSize: 10,
        });
        expect(screen.getByText(t("resultCount", { count: 11 }))).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: t("reference", { id: "C3D4E5F6" }) }),
        ).toBeVisible();
        expect(screen.getByLabelText(t("statusLabel"))).toHaveValue("PAID");
        expect(screen.getByRole("link", { name: pager("nextLabel") })).toHaveAttribute(
            "href",
            "/en/orders?status=PAID&from=2026-12-01&to=2026-12-31&page=2",
        );
    });

    it("invites a first purchase when there are no orders", async () => {
        mocks.listMyOrders.mockResolvedValue(page([]));

        await render();

        expect(screen.getByText(t("emptyTitle"))).toBeInTheDocument();
        expect(screen.getByRole("link", { name: t("browse") })).toHaveAttribute("href", "/en");
    });

    it("offers to clear filters that match nothing", async () => {
        mocks.listMyOrders.mockResolvedValue(page([]));

        await render({ status: "REFUNDED" });

        expect(screen.getByText(t("noMatchesTitle"))).toBeInTheDocument();
        const empty = screen.getByText(t("noMatchesDescription")).closest("[data-slot=empty]");
        expect(
            within(empty as HTMLElement).getByRole("link", { name: t("clear") }),
        ).toHaveAttribute("href", "/en/orders");
    });

    it("links back to the first page past the last one", async () => {
        mocks.listMyOrders.mockResolvedValue(page([], 3, 5));

        await render({ page: "5", status: "PAID" });

        expect(screen.getByText(t("emptyPageTitle"))).toBeInTheDocument();
        expect(screen.getByRole("link", { name: t("firstPage") })).toHaveAttribute(
            "href",
            "/en/orders?status=PAID",
        );
    });

    it("shows every order and the range error when the URL range is reversed", async () => {
        mocks.listMyOrders.mockResolvedValue(page([summary()]));

        await render({ from: "2026-12-31", to: "2026-12-01" });

        expect(mocks.listMyOrders).toHaveBeenCalledWith("u1", { page: 1, pageSize: 10 });
        expect(screen.getByText(t("filtersIgnored"))).toBeInTheDocument();
        expect(screen.getByLabelText(t("toLabel"))).toHaveAttribute("aria-invalid", "true");
        expect(screen.getByText(validation("dateRangeInvalid"))).toBeInTheDocument();
    });
});

describe("OrderFilters", () => {
    beforeEach(() => mocks.router.push.mockClear());

    it("navigates with the filled-in filters only", async () => {
        const user = userEvent.setup();
        renderWithIntl(<OrderFilters values={EMPTY} error={null} />);

        await user.selectOptions(screen.getByLabelText(t("statusLabel")), "PAID");
        await user.type(screen.getByLabelText(t("fromLabel")), "2026-12-01");
        await user.click(screen.getByRole("button", { name: t("apply") }));

        expect(mocks.router.push).toHaveBeenCalledWith("/en/orders?status=PAID&from=2026-12-01");
    });

    it("blocks a reversed range, marks the end date and focuses it", async () => {
        const user = userEvent.setup();
        renderWithIntl(
            <OrderFilters
                values={{ ...EMPTY, from: "2026-12-31", to: "2026-12-01" }}
                error={null}
            />,
        );

        await user.click(screen.getByRole("button", { name: t("apply") }));

        const to = screen.getByLabelText(t("toLabel"));
        expect(mocks.router.push).not.toHaveBeenCalled();
        expect(to).toHaveAttribute("aria-invalid", "true");
        expect(to).toHaveAccessibleDescription(
            `${t("rangeHint")} ${validation("dateRangeInvalid")}`,
        );
        expect(to).toHaveFocus();
    });

    it("lists every order status in both locales", () => {
        renderWithIntl(<OrderFilters values={EMPTY} error={null} />, { locale: "pt-BR" });

        const select = screen.getByLabelText(translator("orderHistory", "pt-BR")("statusLabel"));
        expect(within(select).getAllByRole("option")).toHaveLength(6);
        expect(
            within(select).getByRole("option", {
                name: translator("orders.status", "pt-BR")("PAID"),
            }),
        ).toBeInTheDocument();
    });

    it("links to the unfiltered list", () => {
        renderWithIntl(<OrderFilters values={{ ...EMPTY, status: "PAID" }} error={null} />);

        expect(screen.getByRole("link", { name: t("clear") })).toHaveAttribute(
            "href",
            "/en/orders",
        );
    });
});

describe("OrderList", () => {
    it("shows reference, date, item count, total and status for each order", () => {
        renderWithIntl(
            <OrderList
                orders={[summary(), summary({ id: "aa", status: "PAYMENT_FAILED", itemCount: 1 })]}
                locale="en"
            />,
        );

        const items = within(screen.getByRole("list", { name: t("listLabel") })).getAllByRole(
            "listitem",
        );
        expect(items).toHaveLength(2);
        const first = within(items[0] as HTMLElement);
        expect(first.getByRole("link")).toHaveAttribute(
            "href",
            "/en/orders/8c0e3f4a-5b6c-4d7e-8f90-a1b2c3d4e5f6",
        );
        expect(first.getByText(/Dec 30, 2026/u)).toHaveTextContent(t("itemCount", { count: 2 }));
        expect(first.getByText(statuses("PAID"))).toBeInTheDocument();
        expect(items[0]).toHaveTextContent(/R\$\s?99\.80/u);
        expect(within(items[1] as HTMLElement).getByText(statuses("PAYMENT_FAILED"))).toBeVisible();
    });
});
