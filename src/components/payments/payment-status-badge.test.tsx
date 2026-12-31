import { screen } from "@testing-library/react";

import { PAYMENT_STATUSES } from "@/schemas/order";
import { renderWithIntl, translator } from "@/test/intl";

import { PaymentStatusBadge } from "./payment-status-badge";

const t = translator("orders.payment.paymentStatus");

describe("PaymentStatusBadge", () => {
    it.each(PAYMENT_STATUSES)("labels %s", (status) => {
        renderWithIntl(<PaymentStatusBadge status={status} />);

        expect(screen.getByText(t(status))).toHaveAttribute("data-slot", "badge");
    });

    it("writes the approved label in the foreground colour for contrast", () => {
        renderWithIntl(<PaymentStatusBadge status="APPROVED" />);

        expect(screen.getByText(t("APPROVED"))).toHaveClass("text-foreground");
    });
});
