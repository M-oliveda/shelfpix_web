import { screen, within } from "@testing-library/react";

import { renderWithIntl, translator } from "@/test/intl";
import { OTHER_PAYMENT_ID, paymentDto } from "@/test/payment-dtos";

import { PaymentTimeline } from "./payment-timeline";

const t = translator("orders.payment");

describe("PaymentTimeline", () => {
    it("renders nothing before the first payment", () => {
        const { container } = renderWithIntl(<PaymentTimeline payments={[]} />);

        expect(container).toBeEmptyDOMElement();
    });

    it("lists every attempt oldest first with its events, sources and dates", () => {
        renderWithIntl(
            <PaymentTimeline
                payments={[
                    paymentDto({ id: OTHER_PAYMENT_ID }),
                    paymentDto({ status: "DECLINED" }),
                ]}
            />,
        );

        expect(screen.getByRole("heading", { name: t("timelineHeading") })).toBeInTheDocument();
        const first = screen.getByText(t("attempt", { number: 1 })).closest("li");
        const second = screen.getByText(t("attempt", { number: 2 })).closest("li");
        if (first === null || second === null) throw new Error("attempts not rendered");

        // The declined attempt is the older one, so it comes first.
        expect(within(first).getAllByRole("listitem")).toHaveLength(2);
        expect(first).toHaveTextContent(t("eventCreated"));
        expect(first).toHaveTextContent(t("paymentStatus.DECLINED"));
        expect(first).toHaveTextContent(t("source.SIMULATION"));
        expect(within(second).getAllByRole("listitem")).toHaveLength(1);
        expect(first.querySelector("time")).toHaveAttribute("datetime", "2026-12-30T15:04:00.000Z");
    });
});
