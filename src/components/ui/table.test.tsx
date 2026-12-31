import { render, screen, within } from "@testing-library/react";

import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";

function renderTable() {
    return render(
        <Table className="min-w-96">
            <TableCaption>Transactions</TableCaption>
            <TableHeader>
                <TableRow>
                    <TableHead scope="col">Customer</TableHead>
                    <TableHead scope="col">Amount</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                <TableRow data-state="selected">
                    <TableCell>Ana</TableCell>
                    <TableCell className="text-right">R$ 49,90</TableCell>
                </TableRow>
            </TableBody>
            <TableFooter>
                <TableRow>
                    <TableCell>Total</TableCell>
                    <TableCell>R$ 49,90</TableCell>
                </TableRow>
            </TableFooter>
        </Table>,
    );
}

describe("Table", () => {
    it("renders an accessible table named by its caption", () => {
        renderTable();

        const table = screen.getByRole("table", { name: "Transactions" });
        expect(table).toHaveAttribute("data-slot", "table");
        expect(table).toHaveClass("min-w-96");
        expect(within(table).getAllByRole("columnheader")).toHaveLength(2);
        expect(within(table).getAllByRole("row")).toHaveLength(3);
    });

    it("wraps the table in a horizontally scrollable container", () => {
        renderTable();

        const container = screen.getByRole("table").parentElement;
        expect(container).toHaveAttribute("data-slot", "table-container");
        expect(container).toHaveClass("overflow-x-auto");
    });

    it("tags every part with its data-slot and keeps custom classes", () => {
        const { container } = renderTable();

        for (const slot of [
            "table-header",
            "table-body",
            "table-footer",
            "table-row",
            "table-head",
            "table-cell",
            "table-caption",
        ]) {
            expect(container.querySelector(`[data-slot=${slot}]`)).toBeInTheDocument();
        }
        expect(container.querySelector("td.text-right")).toHaveTextContent("R$ 49,90");
    });
});
