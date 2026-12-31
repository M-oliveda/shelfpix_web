import { render, screen } from "@testing-library/react";

import {
    NativeSelect,
    NativeSelectOptGroup,
    NativeSelectOption,
} from "@/components/ui/native-select";

describe("NativeSelect", () => {
    it("renders a labelled native select with its options", () => {
        render(
            <label>
                Status
                <NativeSelect name="status" defaultValue="PAID">
                    <NativeSelectOption value="">All</NativeSelectOption>
                    <NativeSelectOption value="PAID">Paid</NativeSelectOption>
                </NativeSelect>
            </label>,
        );

        const select = screen.getByRole("combobox", { name: "Status" });
        expect(select).toHaveAttribute("data-slot", "native-select");
        expect(select).toHaveAttribute("name", "status");
        expect(select).toHaveValue("PAID");
        expect(screen.getAllByRole("option")).toHaveLength(2);
    });

    it("puts className on the wrapper and hides the chevron from assistive technology", () => {
        const { container } = render(<NativeSelect className="w-full" aria-label="Status" />);

        const wrapper = container.firstChild;
        expect(wrapper).toHaveAttribute("data-slot", "native-select-wrapper");
        expect(wrapper).toHaveClass("w-full");
        expect(container.querySelector("[data-slot=native-select-icon]")).toHaveAttribute(
            "aria-hidden",
            "true",
        );
    });

    it("groups options", () => {
        render(
            <NativeSelect aria-label="Status">
                <NativeSelectOptGroup label="Open" className="font-bold">
                    <NativeSelectOption value="PENDING">Pending</NativeSelectOption>
                </NativeSelectOptGroup>
            </NativeSelect>,
        );

        expect(screen.getByRole("group", { name: "Open" })).toHaveClass("font-bold");
        expect(screen.getByRole("option", { name: "Pending" })).toHaveAttribute(
            "data-slot",
            "native-select-option",
        );
    });
});
