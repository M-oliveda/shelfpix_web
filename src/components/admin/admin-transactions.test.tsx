import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

import type { TransactionDto, TransactionListResponse } from "@/schemas/admin";
import { renderWithIntl, translator } from "@/test/intl";
import { server, setupMswServer } from "@/test/msw";

import { AdminTransactions } from "./admin-transactions";

const mocks = vi.hoisted(() => ({
    search: new URLSearchParams(),
    router: { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() },
}));
vi.mock("next/navigation", async (importOriginal) => ({
    ...(await importOriginal<typeof import("next/navigation")>()),
    useRouter: () => mocks.router,
    useSearchParams: () => mocks.search,
}));

setupMswServer();

const t = translator("admin.transactions");
const refund = translator("admin.transactions.refund");
const statuses = translator("orders.payment.paymentStatus");
const errors = translator("errors");
const validation = translator("validation");
const pager = translator("pagination");

const LIST = "*/api/v1/admin/transactions";

function transaction(overrides: Partial<TransactionDto> = {}): TransactionDto {
    return {
        id: "2b8f3c1d-1111-4aaa-8bbb-000000000001",
        status: "APPROVED",
        method: "PIX",
        amountCents: 4990,
        failureReason: null,
        createdAt: "2026-12-30T15:04:00.000Z",
        updatedAt: "2026-12-30T15:05:00.000Z",
        order: { id: "8c0e3f4a-5b6c-4d7e-8f90-a1b2c3d4e5f6", status: "PAID" },
        customer: {
            id: "6f1c2b8e-1d2c-4a8b-9c3d-2e4f5a6b7c8d",
            name: "Ana Souza",
            email: "ana@example.test",
        },
        ...overrides,
    };
}

function listBody(
    items: TransactionDto[],
    total = items.length,
    page = 1,
): TransactionListResponse {
    return {
        items,
        pageInfo: { page, pageSize: 20, total, totalPages: Math.max(1, Math.ceil(total / 20)) },
    };
}

/** Serves `bodies` in order (the last one repeats) and records each requested URL. */
function serveList(...bodies: TransactionListResponse[]): string[] {
    const urls: string[] = [];
    server.use(
        http.get(LIST, ({ request }) => {
            urls.push(request.url);
            const body = bodies[Math.min(urls.length - 1, bodies.length - 1)];
            return HttpResponse.json(body);
        }),
    );
    return urls;
}

function renderScreen() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return renderWithIntl(
        <QueryClientProvider client={client}>
            <AdminTransactions />
        </QueryClientProvider>,
    );
}

beforeEach(() => {
    mocks.search = new URLSearchParams();
    mocks.router.replace.mockClear();
});

describe("AdminTransactions", () => {
    it("announces loading, then lists transactions in a table", async () => {
        serveList(listBody([transaction(), transaction({ id: "x2", status: "DECLINED" })]));
        renderScreen();

        expect(screen.getByRole("status")).toHaveTextContent(t("loading"));
        const table = await screen.findByRole("table", { name: t("caption") });

        const rows = within(table).getAllByRole("row");
        expect(rows).toHaveLength(3);
        const first = within(rows[1] as HTMLElement);
        expect(first.getByText("Ana Souza")).toBeInTheDocument();
        expect(first.getByText("ana@example.test")).toBeInTheDocument();
        expect(
            first.getByRole("link", { name: t("orderReference", { id: "C3D4E5F6" }) }),
        ).toHaveAttribute("href", "/en/orders/8c0e3f4a-5b6c-4d7e-8f90-a1b2c3d4e5f6");
        expect(first.getByText(/R\$\s?49\.90/u)).toBeInTheDocument();
        expect(first.getByText(statuses("APPROVED"))).toBeInTheDocument();
        expect(
            first.getByRole("button", { name: /Refund R\$\s?49\.90 to Ana Souza/u }),
        ).toBeVisible();
        const second = within(rows[2] as HTMLElement);
        expect(second.getByText(statuses("DECLINED"))).toBeInTheDocument();
        expect(second.queryByRole("button")).not.toBeInTheDocument();
        expect(second.getByText(t("noActions"))).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: t("resultCount", { count: 2 }) })).toBeVisible();
        // Each cell carries its column name for the stacked layout on narrow screens.
        expect(
            within(rows[1] as HTMLElement)
                .getAllByRole("cell")
                .map((cell) => cell.dataset.label),
        ).toEqual(
            ["date", "customer", "order", "amount", "status", "actions"].map((key) =>
                t(`columns.${key}`),
            ),
        );
    });

    it("sends the URL filters to the API and pages through results", async () => {
        mocks.search = new URLSearchParams("status=APPROVED&email=ana&page=2");
        const urls = serveList(listBody([transaction()], 45, 2));
        renderScreen();

        await screen.findByRole("table");

        expect(urls[0]).toMatch(
            /\/api\/v1\/admin\/transactions\?status=APPROVED&email=ana&page=2$/u,
        );
        expect(screen.getByLabelText(t("statusLabel"))).toHaveValue("APPROVED");
        expect(screen.getByLabelText(t("emailLabel"))).toHaveValue("ana");
        expect(screen.getByRole("link", { name: pager("nextLabel") })).toHaveAttribute(
            "href",
            "/en/admin/transactions?status=APPROVED&email=ana&page=3",
        );
        expect(screen.getByRole("link", { name: pager("previousLabel") })).toHaveAttribute(
            "href",
            "/en/admin/transactions?status=APPROVED&email=ana",
        );
    });

    it("applies the filters to the URL from the first page", async () => {
        mocks.search = new URLSearchParams("page=4");
        serveList(listBody([transaction()]));
        const user = userEvent.setup();
        renderScreen();
        await screen.findByRole("table");

        await user.selectOptions(screen.getByLabelText(t("statusLabel")), "REFUNDED");
        await user.type(screen.getByLabelText(t("emailLabel")), " bob ");
        await user.type(screen.getByLabelText(t("fromLabel")), "2026-12-01");
        await user.click(screen.getByRole("button", { name: t("apply") }));

        expect(mocks.router.replace).toHaveBeenCalledWith(
            "/en/admin/transactions?status=REFUNDED&from=2026-12-01&email=bob",
        );
    });

    it("blocks a reversed range and focuses the end date", async () => {
        serveList(listBody([transaction()]));
        const user = userEvent.setup();
        renderScreen();
        await screen.findByRole("table");

        await user.type(screen.getByLabelText(t("fromLabel")), "2026-12-31");
        await user.type(screen.getByLabelText(t("toLabel")), "2026-12-01");
        await user.click(screen.getByRole("button", { name: t("apply") }));

        const to = screen.getByLabelText(t("toLabel"));
        await waitFor(() => expect(to).toHaveAttribute("aria-invalid", "true"));
        expect(to).toHaveAccessibleDescription(
            `${t("rangeHint")} ${validation("dateRangeInvalid")}`,
        );
        expect(to).toHaveFocus();
        expect(mocks.router.replace).not.toHaveBeenCalled();
    });

    it("clears every filter", async () => {
        mocks.search = new URLSearchParams("status=DECLINED");
        serveList(listBody([transaction({ status: "DECLINED" })]));
        const user = userEvent.setup();
        renderScreen();
        await screen.findByRole("table");

        await user.click(screen.getByRole("button", { name: t("clear") }));

        expect(mocks.router.replace).toHaveBeenCalledWith("/en/admin/transactions");
        expect(screen.getByLabelText(t("statusLabel"))).toHaveValue("");
    });

    it("shows a first-run empty state without filters", async () => {
        serveList(listBody([]));
        renderScreen();

        expect(await screen.findByText(t("emptyTitle"))).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: t("firstPage") })).not.toBeInTheDocument();
    });

    it("offers to clear filters that match nothing", async () => {
        mocks.search = new URLSearchParams("email=nobody");
        serveList(listBody([]));
        const user = userEvent.setup();
        renderScreen();

        expect(await screen.findByText(t("noMatchesTitle"))).toBeInTheDocument();
        const empty = screen.getByText(t("noMatchesDescription")).closest("[data-slot=empty]");
        await user.click(within(empty as HTMLElement).getByRole("button", { name: t("clear") }));

        expect(mocks.router.replace).toHaveBeenCalledWith("/en/admin/transactions");
    });

    it("links back to the first page past the last one, keeping the filters", async () => {
        mocks.search = new URLSearchParams("status=APPROVED&page=9");
        serveList(listBody([], 3, 9));
        const user = userEvent.setup();
        renderScreen();

        await user.click(await screen.findByRole("button", { name: t("firstPage") }));

        expect(screen.getByText(t("emptyPageTitle"))).toBeInTheDocument();
        expect(mocks.router.replace).toHaveBeenCalledWith("/en/admin/transactions?status=APPROVED");
    });

    it("shows a translated error with its reference and retries", async () => {
        let calls = 0;
        server.use(
            http.get(LIST, () => {
                calls += 1;
                return calls === 1
                    ? HttpResponse.json(
                          { error: { code: "FORBIDDEN", message: "x", correlationId: "c-1" } },
                          { status: 403 },
                      )
                    : HttpResponse.json(listBody([transaction()]));
            }),
        );
        const user = userEvent.setup();
        renderScreen();

        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent(`${t("loadError")} ${errors("FORBIDDEN")}`);
        expect(alert).toHaveTextContent("c-1");

        await user.click(screen.getByRole("button", { name: t("retry") }));

        expect(await screen.findByRole("table")).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("refunds after confirmation, announces it and reloads the list", async () => {
        serveList(
            listBody([transaction()]),
            listBody([
                transaction({
                    status: "REFUNDED",
                    order: { ...transaction().order, status: "REFUNDED" },
                }),
            ]),
        );
        const refunds: string[] = [];
        server.use(
            http.post("*/api/v1/payments/:id/refund", ({ params }) => {
                refunds.push(String(params.id));
                return HttpResponse.json({ payment: { id: params.id, status: "REFUNDED" } });
            }),
        );
        const user = userEvent.setup();
        renderScreen();

        await user.click(await screen.findByRole("button", { name: /Refund R\$\s?49\.90/u }));
        const dialog = await screen.findByRole("alertdialog", { name: refund("title") });
        expect(dialog).toHaveTextContent(/Ana Souza gets R\$\s?49\.90 back and order C3D4E5F6/u);
        await user.click(within(dialog).getByRole("button", { name: refund("confirm") }));

        await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
        expect(refunds).toEqual([transaction().id]);
        expect(screen.getByRole("status")).toHaveTextContent(/R\$\s?49\.90 refunded to Ana Souza/u);
        // Both the payment and its order now read "Refunded"; the refund button is gone.
        await waitFor(() =>
            expect(
                within(screen.getByRole("table")).getAllByText(statuses("REFUNDED")),
            ).toHaveLength(2),
        );
        expect(screen.queryByRole("button", { name: /Refund R\$/u })).not.toBeInTheDocument();
        expect(screen.getByRole("region", { name: t("resultCount", { count: 1 }) })).toHaveFocus();
    });

    it("keeps the dialog open with the error when the refund fails", async () => {
        serveList(listBody([transaction()]));
        server.use(
            http.post("*/api/v1/payments/:id/refund", () =>
                HttpResponse.json(
                    { error: { code: "GATEWAY_UNAVAILABLE", message: "x", correlationId: "c-9" } },
                    { status: 503 },
                ),
            ),
        );
        const user = userEvent.setup();
        renderScreen();

        await user.click(await screen.findByRole("button", { name: /Refund R\$/u }));
        const dialog = await screen.findByRole("alertdialog");
        await user.click(within(dialog).getByRole("button", { name: refund("confirm") }));

        expect(await within(dialog).findByRole("alert")).toHaveTextContent(
            errors("GATEWAY_UNAVAILABLE"),
        );
        expect(within(dialog).getByRole("button", { name: refund("confirm") })).toBeEnabled();

        await user.click(within(dialog).getByRole("button", { name: refund("cancel") }));
        await user.click(screen.getByRole("button", { name: /Refund R\$/u }));
        expect(
            within(await screen.findByRole("alertdialog")).queryByRole("alert"),
        ).not.toBeInTheDocument();
    });

    it("reloads the list when the payment already moved", async () => {
        const urls = serveList(
            listBody([transaction()]),
            listBody([transaction({ status: "REFUNDED" })]),
        );
        server.use(
            http.post("*/api/v1/payments/:id/refund", () =>
                HttpResponse.json(
                    { error: { code: "PAYMENT_INVALID_TRANSITION", message: "x" } },
                    { status: 409 },
                ),
            ),
        );
        const user = userEvent.setup();
        renderScreen();

        await user.click(await screen.findByRole("button", { name: /Refund R\$/u }));
        const dialog = await screen.findByRole("alertdialog");
        await user.click(within(dialog).getByRole("button", { name: refund("confirm") }));

        expect(await within(dialog).findByRole("alert")).toHaveTextContent(
            errors("PAYMENT_INVALID_TRANSITION"),
        );
        await waitFor(() => expect(urls).toHaveLength(2));
    });
});
