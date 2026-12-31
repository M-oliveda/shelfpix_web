import { render, screen } from "@testing-library/react";

import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
} from "@/components/ui/pagination";

describe("Pagination", () => {
    it("renders a labelled navigation landmark", () => {
        render(<Pagination />);
        expect(screen.getByRole("navigation", { name: "pagination" })).toHaveAttribute(
            "data-slot",
            "pagination",
        );
    });

    it("accepts a custom label", () => {
        render(<Pagination aria-label="Pages" />);
        expect(screen.getByRole("navigation", { name: "Pages" })).toBeInTheDocument();
    });

    it("renders content and items as a list", () => {
        render(
            <PaginationContent>
                <PaginationItem>1</PaginationItem>
            </PaginationContent>,
        );
        expect(screen.getByRole("list")).toHaveAttribute("data-slot", "pagination-content");
        expect(screen.getByRole("listitem")).toHaveAttribute("data-slot", "pagination-item");
    });
});

// Origin UI renders these anchors through Base UI's Button, which gives them role="button" (an
// upstream defect). Shelfpix pages paginate with `Link` + `buttonVariants` instead (AGENTS §6);
// these tests pin the copied component's actual behaviour.
describe("PaginationLink", () => {
    it("marks the active page", () => {
        render(
            <PaginationLink href="?page=2" isActive>
                2
            </PaginationLink>,
        );
        expect(screen.getByRole("button", { name: "2" })).toHaveAttribute("aria-current", "page");
    });

    it("leaves inactive pages unmarked", () => {
        render(<PaginationLink href="?page=3">3</PaginationLink>);
        expect(screen.getByRole("button", { name: "3" })).not.toHaveAttribute("aria-current");
    });
});

describe("PaginationPrevious and PaginationNext", () => {
    it("render labelled links with default text", () => {
        render(
            <>
                <PaginationPrevious href="?page=1" />
                <PaginationNext href="?page=3" />
            </>,
        );
        expect(screen.getByRole("button", { name: "Go to previous page" })).toHaveTextContent(
            "Previous",
        );
        expect(screen.getByRole("button", { name: "Go to next page" })).toHaveTextContent("Next");
    });

    it("accept custom text", () => {
        render(<PaginationNext href="?page=3" text="Próxima" />);
        expect(screen.getByRole("button", { name: "Go to next page" })).toHaveTextContent(
            "Próxima",
        );
    });
});

describe("PaginationEllipsis", () => {
    it("is hidden from assistive technology", () => {
        const { container } = render(<PaginationEllipsis />);
        expect(container.firstChild).toHaveAttribute("aria-hidden");
        expect(container.firstChild).toHaveAttribute("data-slot", "pagination-ellipsis");
    });
});
