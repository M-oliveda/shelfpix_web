import { render, screen } from "@testing-library/react";

import { site } from "@/config/site";

import HomePage from "./page";

describe("HomePage", () => {
    it("renders the product name as the only h1 inside the main landmark", () => {
        render(<HomePage />);

        expect(screen.getByRole("main")).toHaveAttribute("id", "main");
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(site.name);
        expect(screen.getByText(site.description)).toBeInTheDocument();
    });
});
