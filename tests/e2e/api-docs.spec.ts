import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";

import { BASE_UI_FOCUS_GUARD } from "./browser-notes";
import { horizontalOverflow, main } from "./helpers";

const LABELS = {
    en: { title: "API documentation", footer: "API documentation", raw: /OpenAPI document/u },
    "pt-BR": {
        title: "Documentação da API",
        footer: "Documentação da API",
        raw: /documento OpenAPI/u,
    },
} as const;

/**
 * Swagger UI is third-party markup with known axe findings (contrast, unnamed controls); the
 * scan covers everything Shelfpix renders around it (README, Known Limitations).
 */
const SWAGGER_UI = "#swagger-ui";

/** One Swagger UI operation block, by `<tag>-<operationId>`. */
const operation = (page: Page, id: string): Locator => page.locator(`#operations-${id}`);

/** Expands an operation, runs it with "Try it out" and returns its live response status cell. */
async function execute(
    page: Page,
    id: string,
    prepare?: (block: Locator) => Promise<void>,
): Promise<Locator> {
    const block = operation(page, id);
    await block.locator(".opblock-summary-control").click();
    // Wait for the expanded body: on narrow screens a click on Execute could land mid-layout.
    await expect(block).toHaveClass(/is-open/u);
    const executeButton = block.getByRole("button", { name: "Execute" });
    await expect(executeButton).toBeVisible();
    if (prepare) await prepare(block);
    await executeButton.click();
    const status = block.locator(".live-responses-table .response .response-col_status");
    await expect(status).toBeVisible({ timeout: 10_000 });
    return status;
}

test.describe("API documentation", () => {
    test.use({ reducedMotion: "reduce" });

    for (const locale of ["en", "pt-BR"] as const) {
        const labels = LABELS[locale];

        test(`renders Swagger UI around a translated page (${locale})`, async ({ page }) => {
            await page.goto(`/${locale}`);
            await page.getByRole("contentinfo").getByRole("link", { name: labels.footer }).click();

            await expect(page).toHaveURL(new RegExp(`/${locale}/api-docs$`, "u"));
            await expect(
                main(page).getByRole("heading", { level: 1, name: labels.title }),
            ).toBeVisible();
            await expect(main(page).getByRole("link", { name: labels.raw })).toHaveAttribute(
                "href",
                "/api/v1/openapi.json",
            );
            await expect(page.locator(SWAGGER_UI).getByText("Shelfpix API")).toBeVisible();
            for (const tag of ["Auth", "Catalog", "Orders", "Payments", "Admin", "Webhooks"]) {
                await expect(page.locator(`#operations-tag-${tag}`)).toBeVisible();
            }

            expect(await horizontalOverflow(page)).toBe(0);
            const results = await new AxeBuilder({ page })
                .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
                .exclude(BASE_UI_FOCUS_GUARD)
                .exclude(SWAGGER_UI)
                .analyze();
            expect(
                results.violations.map(({ id, nodes }) => ({ id, count: nodes.length })),
            ).toEqual([]);
        });
    }

    test("fits a 320 px viewport: the reference scrolls inside its own box", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await page.goto("/en/api-docs");
        await expect(page.locator(SWAGGER_UI).getByText("Shelfpix API")).toBeVisible();

        expect(await horizontalOverflow(page)).toBe(0);
    });

    test("runs a public endpoint with Try it out", async ({ page }) => {
        await page.goto("/en/api-docs");

        await expect(await execute(page, "Catalog-listProducts")).toHaveText("200");
        await expect(
            operation(page, "Catalog-listProducts").locator(".live-responses-table"),
        ).toContainText("Pix in Practice");
    });

    test("signs up and calls a protected endpoint with the session cookie", async ({ page }) => {
        await page.goto("/en/api-docs");
        const email = `swagger-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

        const registered = await execute(page, "Auth-registerUser", async (block) => {
            await block.locator("textarea.body-param__text").fill(
                JSON.stringify({
                    name: "Swagger User",
                    email,
                    password: "correct horse battery",
                }),
            );
        });
        await expect(registered).toHaveText("201");

        await expect(await execute(page, "Auth-getCurrentUser")).toHaveText("200");
        await expect(
            operation(page, "Auth-getCurrentUser").locator(".live-responses-table"),
        ).toContainText(email);
    });

    test("serves the OpenAPI document", async ({ request }) => {
        const response = await request.get("/api/v1/openapi.json");

        expect(response.status()).toBe(200);
        const document = (await response.json()) as { openapi: string; paths: object };
        expect(document.openapi).toBe("3.1.0");
        expect(Object.keys(document.paths)).toContain("/api/v1/webhooks/juntos-se-faz");
    });
});
