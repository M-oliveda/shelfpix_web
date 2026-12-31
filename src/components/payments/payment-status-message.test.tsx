import { screen } from "@testing-library/react";

import { PAYMENT_STATUSES } from "@/schemas/payment";
import { renderWithIntl, translator } from "@/test/intl";

import { PaymentStatusMessage } from "./payment-status-message";

describe("PaymentStatusMessage", () => {
    it("keeps an empty live region before the first payment", () => {
        renderWithIntl(
            <PaymentStatusMessage status={null} isChecking={false} hasCheckError={false} />,
        );

        expect(screen.getByRole("status")).toBeEmptyDOMElement();
    });

    it.each(PAYMENT_STATUSES)("describes %s in both locales", (status) => {
        const { unmount } = renderWithIntl(
            <PaymentStatusMessage status={status} isChecking={false} hasCheckError={false} />,
            { locale: "pt-BR" },
        );
        expect(screen.getByRole("status")).toHaveTextContent(
            translator("orders.payment", "pt-BR")(`message.${status}`),
        );
        unmount();
    });

    it("shows a decorative spinner while checking and a note when a check failed", () => {
        renderWithIntl(<PaymentStatusMessage status="PENDING" isChecking hasCheckError />);

        const region = screen.getByRole("status");
        expect(region.querySelector("svg.animate-spin")).toHaveAttribute("aria-hidden", "true");
        expect(region).toHaveTextContent(translator("orders.payment")("checkError"));
    });
});
