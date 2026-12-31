import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";

import { renderWithIntl, translator } from "@/test/intl";
import { server, setupMswServer } from "@/test/msw";

import { SwaggerUi } from "./swagger-ui";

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

    it("does not render after unmounting mid-load", async () => {
        server.use(http.get(SPEC_URL, () => HttpResponse.json(SPEC)));
        const { unmount } = renderWithIntl(<SwaggerUi specUrl={SPEC_URL} />);
        unmount();

        await waitFor(() => expect(mocks.SwaggerUIBundle).not.toHaveBeenCalled());
    });
});
