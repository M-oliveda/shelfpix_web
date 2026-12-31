import { QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

import { createQueryClient } from "@/components/providers/app-providers";
import { formatPrice } from "@/lib/format";
import type { OrderDto } from "@/schemas/order";
import { renderWithIntl, translator } from "@/test/intl";
import { server, setupMswServer } from "@/test/msw";
import {
    ORDER_ID,
    OTHER_PAYMENT_ID,
    orderDto,
    PAYMENT_ID,
    PIX_CODE,
    paymentDto,
} from "@/test/payment-dtos";

import { OrderPayment } from "./order-payment";
import { DEMO_DOWNLOAD_PATH } from "./payment-view";

const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", async (importOriginal) => ({
    ...(await importOriginal<typeof import("next/navigation")>()),
    useRouter: () => router,
}));

setupMswServer();

const t = translator("orders.payment");
const errors = translator("errors");

type SetupOptions = { isOwner?: boolean; isSimulationEnabled?: boolean };

function setup(order: OrderDto, { isOwner = true, isSimulationEnabled = true }: SetupOptions = {}) {
    renderWithIntl(
        <QueryClientProvider client={createQueryClient()}>
            <OrderPayment
                initialOrder={order}
                isOwner={isOwner}
                isSimulationEnabled={isSimulationEnabled}
                pollIntervalMs={20}
            />
        </QueryClientProvider>,
    );
    return userEvent.setup();
}

/** Answers polls with `pending` for the first `count` calls, then with `final`. */
function pollReplies(count: number, final = paymentDto({ status: "APPROVED" })): () => number {
    let calls = 0;
    server.use(
        http.get(`*/api/v1/payments/${PAYMENT_ID}`, () => {
            calls += 1;
            return HttpResponse.json({ payment: calls > count ? final : paymentDto() });
        }),
    );
    return () => calls;
}

beforeEach(() => router.refresh.mockClear());

describe("OrderPayment", () => {
    it("starts a Pix payment with a fresh idempotency key and shows its code", async () => {
        let key: string | null = null;
        server.use(
            http.post(`*/api/v1/orders/${ORDER_ID}/payments`, ({ request }) => {
                key = request.headers.get("Idempotency-Key");
                return HttpResponse.json({ payment: paymentDto() }, { status: 201 });
            }),
        );
        pollReplies(1000);
        const user = setup(orderDto());

        expect(
            screen.getByText(t("startDescription", { amount: formatPrice(9980, "en") })),
        ).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: t("start") }));

        expect(await screen.findByText(PIX_CODE)).toBeInTheDocument();
        expect(key).toMatch(/^[0-9a-f-]{36}$/);
        expect(screen.getByText(t("message.PENDING"))).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: t("start") })).not.toBeInTheDocument();
        expect(screen.getByRole("heading", { name: t("sandboxHeading") })).toBeInTheDocument();
    });

    it("retries a request that never got an answer with the same key", async () => {
        const keys: (string | null)[] = [];
        server.use(
            http.post(`*/api/v1/orders/${ORDER_ID}/payments`, ({ request }) => {
                keys.push(request.headers.get("Idempotency-Key"));
                return keys.length === 1
                    ? HttpResponse.error()
                    : HttpResponse.json({ payment: paymentDto() }, { status: 201 });
            }),
        );
        pollReplies(1000);
        const user = setup(orderDto());

        await user.click(screen.getByRole("button", { name: t("start") }));

        expect(await screen.findByText(PIX_CODE, {}, { timeout: 3000 })).toBeInTheDocument();
        expect(keys).toHaveLength(2);
        expect(keys[0]).toBe(keys[1]);
    });

    it("polls a pending payment until it is approved, then offers the downloads", async () => {
        const calls = pollReplies(2);
        setup(orderDto([paymentDto()]));

        expect(await screen.findByText(t("message.APPROVED"))).toBeInTheDocument();
        expect(calls()).toBe(3);
        expect(
            screen.getByRole("link", { name: t("download", { title: "Pix in Practice" }) }),
        ).toHaveAttribute("href", DEMO_DOWNLOAD_PATH);
        expect(screen.queryByText(PIX_CODE)).not.toBeInTheDocument();
        await waitFor(() => expect(router.refresh).toHaveBeenCalled());
        // Polling stopped at the final status.
        await new Promise((resolve) => setTimeout(resolve, 80));
        expect(calls()).toBe(3);
    });

    it("notes a failed status check and keeps polling", async () => {
        let calls = 0;
        server.use(
            http.get(`*/api/v1/payments/${PAYMENT_ID}`, () => {
                calls += 1;
                return calls <= 2
                    ? HttpResponse.json({ error: { code: "UNEXPECTED" } }, { status: 500 })
                    : HttpResponse.json({ payment: paymentDto({ status: "DECLINED" }) });
            }),
        );
        setup(orderDto([paymentDto()]));

        expect(await screen.findByText(t("checkError"))).toBeInTheDocument();
        expect(await screen.findByText(t("message.DECLINED"))).toBeInTheDocument();
        expect(screen.queryByText(t("checkError"))).not.toBeInTheDocument();
    });

    it("simulates an outcome from the sandbox panel", async () => {
        pollReplies(1000);
        server.use(
            http.post(`*/api/v1/payments/${PAYMENT_ID}/simulate`, () =>
                HttpResponse.json({ payment: paymentDto({ status: "DECLINED" }) }),
            ),
        );
        const user = setup(orderDto([paymentDto()]));

        await user.click(screen.getByRole("button", { name: t("simulate.decline") }));

        expect(await screen.findByText(t("message.DECLINED"))).toBeInTheDocument();
        expect(screen.getByText(t("retryDescription"))).toBeInTheDocument();
        expect(screen.getByRole("button", { name: t("retry") })).toBeInTheDocument();
    });

    it("reloads the order after a simulation conflict", async () => {
        pollReplies(1000);
        server.use(
            http.post("*/simulate", () =>
                HttpResponse.json(
                    { error: { code: "PAYMENT_INVALID_TRANSITION" } },
                    { status: 409 },
                ),
            ),
            http.get(`*/api/v1/orders/${ORDER_ID}`, () =>
                HttpResponse.json({ order: orderDto([paymentDto({ status: "EXPIRED" })]) }),
            ),
        );
        const user = setup(orderDto([paymentDto()]));

        await user.click(screen.getByRole("button", { name: t("simulate.approve") }));

        expect(await screen.findByText(t("message.EXPIRED"))).toBeInTheDocument();
    });

    it("retries after a failure with a new key and shows both attempts", async () => {
        const keys: (string | null)[] = [];
        server.use(
            http.post(`*/api/v1/orders/${ORDER_ID}/payments`, ({ request }) => {
                keys.push(request.headers.get("Idempotency-Key"));
                return HttpResponse.json(
                    { payment: paymentDto({ id: OTHER_PAYMENT_ID }) },
                    { status: 201 },
                );
            }),
            http.get(`*/api/v1/payments/${OTHER_PAYMENT_ID}`, () =>
                HttpResponse.json({ payment: paymentDto({ id: OTHER_PAYMENT_ID }) }),
            ),
        );
        const user = setup(orderDto([paymentDto({ status: "EXPIRED" })]));

        await user.click(screen.getByRole("button", { name: t("retry") }));

        expect(await screen.findByText(t("message.PENDING"))).toBeInTheDocument();
        expect(screen.getByText(t("attempt", { number: 2 }))).toBeInTheDocument();
        expect(keys).toHaveLength(1);
    });

    it("reports a gateway failure and reloads the recorded attempt", async () => {
        server.use(
            http.post(`*/api/v1/orders/${ORDER_ID}/payments`, () =>
                HttpResponse.json(
                    {
                        error: { code: "GATEWAY_UNAVAILABLE", message: "x", correlationId: "c-7" },
                    },
                    { status: 503 },
                ),
            ),
            http.get(`*/api/v1/orders/${ORDER_ID}`, () =>
                HttpResponse.json({ order: orderDto([paymentDto({ status: "FAILED" })]) }),
            ),
        );
        const user = setup(orderDto());

        await user.click(screen.getByRole("button", { name: t("start") }));

        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent(errors("GATEWAY_UNAVAILABLE"));
        expect(alert).toHaveTextContent("c-7");
        expect(await screen.findByText(t("message.FAILED"))).toBeInTheDocument();
        expect(screen.getByRole("button", { name: t("retry") })).toBeEnabled();
    });

    it("falls back to the generic message for an unreadable failure", async () => {
        server.use(
            http.post(`*/api/v1/orders/${ORDER_ID}/payments`, () =>
                HttpResponse.text("nope", { status: 500 }),
            ),
            http.get(`*/api/v1/orders/${ORDER_ID}`, () => HttpResponse.json({ order: orderDto() })),
        );
        const user = setup(orderDto());

        await user.click(screen.getByRole("button", { name: t("start") }));

        expect(await screen.findByRole("alert")).toHaveTextContent(errors("UNEXPECTED"));
    });

    it("says the code is on its way while the gateway charge is being created", () => {
        pollReplies(1000, paymentDto({ pixCode: null }));
        setup(orderDto([paymentDto({ pixCode: null })]));

        expect(screen.getByText(t("codePending"))).toBeInTheDocument();
        expect(screen.getByRole("button", { name: t("simulate.approve") })).toBeDisabled();
    });

    it("hides the simulator when it is turned off", () => {
        pollReplies(1000);
        setup(orderDto([paymentDto()]), { isSimulationEnabled: false });

        expect(screen.getByText(PIX_CODE)).toBeInTheDocument();
        expect(
            screen.queryByRole("heading", { name: t("sandboxHeading") }),
        ).not.toBeInTheDocument();
    });

    it("shows an admin the status and history without payment actions", () => {
        setup(orderDto([paymentDto({ status: "DECLINED" })]), { isOwner: false });

        expect(screen.getByText(t("message.DECLINED"))).toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        expect(screen.getByRole("heading", { name: t("timelineHeading") })).toBeInTheDocument();
    });

    it("closes a cancelled order with a way back to the catalog", () => {
        setup(orderDto([paymentDto({ status: "CANCELLED" })]));

        expect(screen.getByText(t("closed"))).toBeInTheDocument();
        expect(screen.getByRole("link", { name: t("browse") })).toHaveAttribute("href", "/en");
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("renders in Portuguese", () => {
        renderWithIntl(
            <QueryClientProvider client={createQueryClient()}>
                <OrderPayment initialOrder={orderDto()} isOwner isSimulationEnabled />
            </QueryClientProvider>,
            { locale: "pt-BR" },
        );

        expect(
            screen.getByRole("button", { name: translator("orders.payment", "pt-BR")("start") }),
        ).toBeInTheDocument();
    });
});
