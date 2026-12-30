import { screen } from "@testing-library/react";

import { SITE_NAME } from "@/config/site";
import { renderWithIntl, translator } from "@/test/intl";

import HomePage from "./page";

describe("HomePage", () => {
    it("renders the product name as the only h1 inside the main landmark", () => {
        renderWithIntl(<HomePage />);

        expect(screen.getByRole("main")).toHaveAttribute("id", "main");
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(SITE_NAME);
        expect(screen.getByText(translator("metadata")("description"))).toBeInTheDocument();
    });
});
