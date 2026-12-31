import { QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

import { createQueryClient } from "@/components/providers/app-providers";
import { renderWithIntl, translator } from "@/test/intl";
import { server, setupMswServer } from "@/test/msw";
import { PAYMENT_ID, paymentDto } from "@/test/payment-dtos";

import { SandboxPanel } from "./sandbox-panel";

setupMswServer();

const t = translator("orders.payment");
const errors = translator("errors");

function setup(isReady = true) {
    const onUpdated = vi.fn();
    const onStale = vi.fn();
    renderWithIntl(
        <QueryClientProvider client={createQueryClient()}>
            <SandboxPanel
                paymentId={PAYMENT_ID}
                isReady={isReady}
                onUpdated={onUpdated}
                onStale={onStale}
            />
        </QueryClientProvider>,
    );
    return { user: userEvent.setup(), onUpdated, onStale };
}

describe("SandboxPanel", () => {
    it("offers the four sandbox outcomes under its heading", () => {
        setup();

        expect(screen.getByRole("heading", { name: t("sandboxHeading") })).toBeInTheDocument();
        for (const outcome of ["approve", "decline", "expire", "cancel"]) {
            expect(screen.getByRole("button", { name: t(`simulate.${outcome}`) })).toBeEnabled();
        }
    });

    it("waits for the Pix code before allowing a simulation", () => {
        setup(false);

        expect(screen.getByRole("button", { name: t("simulate.approve") })).toBeDisabled();
    });

    it("sends the outcome and hands back the updated payment", async () => {
        let body: unknown;
        const approved = paymentDto({ status: "APPROVED" });
        server.use(
            http.post(`*/api/v1/payments/${PAYMENT_ID}/simulate`, async ({ request }) => {
                body = await request.json();
                return HttpResponse.json({ payment: approved });
            }),
        );
        const { user, onUpdated } = setup();

        await user.click(screen.getByRole("button", { name: t("simulate.approve") }));

        await waitFor(() => expect(onUpdated).toHaveBeenCalledWith(approved));
        expect(body).toEqual({ outcome: "approve" });
    });

    it("reloads the order when the payment already moved on", async () => {
        server.use(
            http.post("*/simulate", () =>
                HttpResponse.json(
                    { error: { code: "PAYMENT_INVALID_TRANSITION", message: "x" } },
                    { status: 409 },
                ),
            ),
        );
        const { user, onStale } = setup();

        await user.click(screen.getByRole("button", { name: t("simulate.decline") }));

        expect(await screen.findByRole("alert")).toHaveTextContent(
            errors("PAYMENT_INVALID_TRANSITION"),
        );
        expect(onStale).toHaveBeenCalledOnce();
    });

    it("shows a gateway failure with its reference", async () => {
        server.use(
            http.post("*/simulate", () =>
                HttpResponse.json(
                    {
                        error: { code: "GATEWAY_UNAVAILABLE", message: "x", correlationId: "c-1" },
                    },
                    { status: 503 },
                ),
            ),
        );
        const { user, onStale } = setup();

        await user.click(screen.getByRole("button", { name: t("simulate.expire") }));

        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent(errors("GATEWAY_UNAVAILABLE"));
        expect(alert).toHaveTextContent("c-1");
        expect(onStale).not.toHaveBeenCalled();
    });

    it("falls back to the generic message for a non-API failure", async () => {
        server.use(http.post("*/simulate", () => HttpResponse.error()));
        const { user } = setup();

        await user.click(screen.getByRole("button", { name: t("simulate.cancel") }));

        expect(await screen.findByRole("alert")).toHaveTextContent(errors("NETWORK_ERROR"));
    });
});
