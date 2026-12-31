import { screen } from "@testing-library/react";

import { renderWithIntl, translator } from "@/test/intl";

import ApiDocsPage, { generateMetadata } from "./page";

vi.mock("@/components/api-docs/swagger-ui", () => ({
    SwaggerUi: ({ specUrl }: { specUrl: string }) => <p>swagger ui for {specUrl}</p>,
}));

describe("API docs page", () => {
    const t = translator("apiDocs");

    it("renders one h1, the sign-in hint, the raw document link and the viewer", () => {
        renderWithIntl(<ApiDocsPage />);

        expect(screen.getByRole("main")).toHaveAttribute("id", "main");
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(t("title"));
        expect(screen.getByText(t("signInHint"))).toBeInTheDocument();
        expect(screen.getByRole("link", { name: t("rawSpec") })).toHaveAttribute(
            "href",
            "/api/v1/openapi.json",
        );
        expect(screen.getByText("swagger ui for /api/v1/openapi.json")).toBeInTheDocument();
    });

    it("has a translated title and description", async () => {
        const metadata = await generateMetadata();
        expect(metadata.title).toBe(t("metaTitle"));
        expect(metadata.description).toBe(t("description"));
    });
});
