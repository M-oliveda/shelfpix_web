import { render, screen } from "@testing-library/react";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";

describe("Alert", () => {
    it("renders an alert with data-slot=alert", () => {
        render(<Alert>Heads up</Alert>);
        expect(screen.getByRole("alert")).toHaveAttribute("data-slot", "alert");
    });

    it("applies the default variant", () => {
        render(<Alert>Info</Alert>);
        expect(screen.getByRole("alert")).toHaveClass("border-l-primary/60");
    });

    it("applies the destructive variant", () => {
        render(<Alert variant="destructive">Error</Alert>);
        expect(screen.getByRole("alert")).toHaveClass("text-destructive");
    });

    it("applies custom className", () => {
        render(<Alert className="custom-alert">Info</Alert>);
        expect(screen.getByRole("alert")).toHaveClass("custom-alert");
    });
});

describe("Alert parts", () => {
    it("render with their data-slot", () => {
        render(
            <Alert>
                <AlertTitle>Title</AlertTitle>
                <AlertDescription>Description</AlertDescription>
                <AlertAction>Action</AlertAction>
            </Alert>,
        );
        expect(screen.getByText("Title")).toHaveAttribute("data-slot", "alert-title");
        expect(screen.getByText("Description")).toHaveAttribute("data-slot", "alert-description");
        expect(screen.getByText("Action")).toHaveAttribute("data-slot", "alert-action");
    });
});
