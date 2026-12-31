import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithIntl, translator } from "@/test/intl";
import { PIX_CODE } from "@/test/payment-dtos";

import { PixCode } from "./pix-code";

const t = translator("orders.payment");

describe("PixCode", () => {
    it("shows the code, labelled, with the sandbox note", () => {
        renderWithIntl(<PixCode code={PIX_CODE} />);

        expect(screen.getByText(PIX_CODE)).toHaveAccessibleName(t("codeLabel"));
        expect(screen.getByText(t("codeSandboxNote"))).toBeInTheDocument();
        expect(screen.getByRole("status")).toBeEmptyDOMElement();
    });

    it("copies the code and announces it", async () => {
        const user = userEvent.setup();
        const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
        renderWithIntl(<PixCode code={PIX_CODE} />);

        await user.click(screen.getByRole("button", { name: t("copy") }));

        expect(writeText).toHaveBeenCalledWith(PIX_CODE);
        expect(screen.getByRole("button", { name: t("copied") })).toBeInTheDocument();
        expect(screen.getByRole("status")).toHaveTextContent(t("copiedAnnouncement"));
    });

    it("asks for a manual copy when the clipboard refuses", async () => {
        const user = userEvent.setup();
        vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
        renderWithIntl(<PixCode code={PIX_CODE} />);

        await user.click(screen.getByRole("button", { name: t("copy") }));

        expect(screen.getByRole("status")).toHaveTextContent(t("copyFailed"));
        expect(screen.getByRole("button", { name: t("copy") })).toBeInTheDocument();
    });
});
