import { render, screen } from "@testing-library/react";

import { Container } from "./container";

describe("Container", () => {
    it("centres content in a padded column and merges extra classes", () => {
        render(<Container data-testid="container" className="py-12" />);

        const container = screen.getByTestId("container");
        expect(container).toHaveAttribute("data-slot", "container");
        expect(container).toHaveClass("mx-auto", "max-w-6xl", "px-4", "py-12");
    });
});
