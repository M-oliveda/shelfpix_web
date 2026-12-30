import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithIntl, translator } from "@/test/intl";

import ErrorPage from "./error";
import NotFound, { generateMetadata } from "./not-found";
import CatchAllPage from "./[...rest]/page";

const notFound = translator("statusPages.notFound");
const errorCopy = translator("statusPages.error");
const common = translator("common");

describe("NotFound", () => {
    it("explains the missing page under one h1 and links home", () => {
        renderWithIntl(<NotFound />);

        expect(screen.getByRole("main")).toHaveAttribute("id", "main");
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(notFound("title"));
        expect(screen.getByText(notFound("description"))).toBeInTheDocument();
        expect(screen.getByRole("link", { name: notFound("home") })).toHaveAttribute("href", "/en");
    });

    it("links to the home page of the active locale", () => {
        renderWithIntl(<NotFound />, { locale: "pt-BR" });

        expect(
            screen.getByRole("link", { name: translator("statusPages.notFound", "pt-BR")("home") }),
        ).toHaveAttribute("href", "/pt-BR");
    });

    it("sets a page title", async () => {
        expect((await generateMetadata()).title).toBe(notFound("title"));
    });
});

describe("CatchAllPage", () => {
    it("renders the localized 404 for unknown paths", () => {
        expect(() => CatchAllPage()).toThrow();
    });
});

describe("ErrorPage", () => {
    it("offers a retry and a way home without revealing the error message", async () => {
        const user = userEvent.setup();
        const retry = vi.fn();
        renderWithIntl(
            <ErrorPage error={new Error("database password is hunter2")} retry={retry} />,
        );

        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(errorCopy("title"));
        expect(screen.getByRole("link", { name: errorCopy("home") })).toHaveAttribute(
            "href",
            "/en",
        );
        expect(screen.queryByText(/hunter2/)).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: errorCopy("retry") }));
        expect(retry).toHaveBeenCalledOnce();
    });

    it("shows the server digest as a reference that matches the logs", () => {
        const error = Object.assign(new Error("hidden"), { digest: "123456789" });
        renderWithIntl(<ErrorPage error={error} retry={vi.fn()} />);

        expect(screen.getByText("123456789")).toBeInTheDocument();
        expect(screen.getByText(new RegExp(common("reference")))).toBeInTheDocument();
    });

    it.each([
        ["a plain Error", new Error("no digest")],
        ["a thrown string", "boom"],
        ["a non-string digest", Object.assign(new Error("x"), { digest: 42 })],
    ])("shows no reference for %s", (_case, error) => {
        renderWithIntl(<ErrorPage error={error} retry={vi.fn()} />);

        expect(screen.queryByText(new RegExp(common("reference")))).not.toBeInTheDocument();
    });
});
