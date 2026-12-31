import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";

import { renderWithIntl, translator } from "@/test/intl";
import { server, setupMswServer } from "@/test/msw";

import { demoteMainLandmarks, demoteTitleHeadings, SwaggerUi } from "./swagger-ui";

const mocks = vi.hoisted(() => ({ SwaggerUIBundle: vi.fn() }));
vi.mock("swagger-ui-dist/swagger-ui-es-bundle.js", () => ({ default: mocks.SwaggerUIBundle }));

setupMswServer();

const t = translator("apiDocs");
const SPEC_URL = "/api/v1/openapi.json";
const SPEC = { openapi: "3.1.0", info: { title: "Shelfpix API", version: "0.1.0" }, paths: {} };

describe("SwaggerUi", () => {
    it("announces loading, then renders Swagger UI from the fetched document", async () => {
        server.use(http.get(SPEC_URL, () => HttpResponse.json(SPEC)));
        renderWithIntl(<SwaggerUi specUrl={SPEC_URL} />);

        expect(screen.getByRole("status")).toHaveTextContent(t("loading"));

        const region = await screen.findByRole("region", { name: t("viewerLabel") });
        expect(screen.queryByRole("status")).not.toBeInTheDocument();
        expect(mocks.SwaggerUIBundle).toHaveBeenCalledOnce();
        expect(mocks.SwaggerUIBundle).toHaveBeenCalledWith(
            expect.objectContaining({
                domNode: region,
                spec: SPEC,
                tryItOutEnabled: true,
                validatorUrl: null,
            }),
        );
    });

    it("shows an error with the request reference when the document cannot be fetched", async () => {
        server.use(
            http.get(SPEC_URL, () =>
                HttpResponse.json(
                    { error: { code: "INTERNAL_ERROR" } },
                    { status: 500, headers: { "X-Correlation-ID": "spec-ref-1" } },
                ),
            ),
        );
        renderWithIntl(<SwaggerUi specUrl={SPEC_URL} />);

        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent(t("error"));
        expect(alert).toHaveTextContent("spec-ref-1");
        expect(mocks.SwaggerUIBundle).not.toHaveBeenCalled();
        expect(screen.queryByRole("region")).not.toBeInTheDocument();
    });

    it("shows the error without a reference when the network fails", async () => {
        server.use(http.get(SPEC_URL, () => HttpResponse.error()));
        renderWithIntl(<SwaggerUi specUrl={SPEC_URL} />);

        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent(t("error"));
        expect(alert).not.toHaveTextContent(translator("common")("reference"));
    });

    it("keeps one main landmark when Swagger UI renders its own", async () => {
        mocks.SwaggerUIBundle.mockImplementation(({ domNode }: { domNode: HTMLElement }) => {
            domNode.innerHTML = '<main id="operations">operations</main>';
        });
        server.use(http.get(SPEC_URL, () => HttpResponse.json(SPEC)));
        renderWithIntl(<SwaggerUi specUrl={SPEC_URL} />);

        await screen.findByText("operations");
        await waitFor(() =>
            expect(document.getElementById("operations")).toHaveAttribute("role", "group"),
        );
        expect(screen.queryByRole("main")).not.toBeInTheDocument();
    });

    it("does not render after unmounting mid-load", async () => {
        server.use(http.get(SPEC_URL, () => HttpResponse.json(SPEC)));
        const { unmount } = renderWithIntl(<SwaggerUi specUrl={SPEC_URL} />);
        unmount();

        await waitFor(() => expect(mocks.SwaggerUIBundle).not.toHaveBeenCalled());
    });
});

describe("demoteMainLandmarks", () => {
    it("turns main elements into groups and leaves explicit roles alone", () => {
        const root = document.createElement("div");
        root.innerHTML = '<main id="a"></main><main id="b" role="region"></main>';

        demoteMainLandmarks(root);

        expect(root.querySelector("#a")).toHaveAttribute("role", "group");
        expect(root.querySelector("#b")).toHaveAttribute("role", "region");
    });
});

describe("demoteTitleHeadings", () => {
    it("moves h1 elements to heading level 2 and leaves explicit levels alone", () => {
        const root = document.createElement("div");
        root.innerHTML = '<h1 id="a">API</h1><h1 id="b" aria-level="3">Other</h1><h2 id="c"></h2>';

        demoteTitleHeadings(root);

        expect(root.querySelector("#a")).toHaveAttribute("aria-level", "2");
        expect(root.querySelector("#b")).toHaveAttribute("aria-level", "3");
        expect(root.querySelector("#c")).not.toHaveAttribute("aria-level");
    });
});
