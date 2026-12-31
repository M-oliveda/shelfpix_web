import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

test.describe("smoke", () => {
    test("home page renders the catalog heading", async ({ page }) => {
        const response = await page.goto("/");

        expect(response?.status()).toBe(200);
        await expect(page).toHaveURL(/\/en$/);
        await expect(page.getByRole("main")).toBeVisible();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Find your next read");
    });

    test("page never scrolls horizontally", async ({ page }) => {
        await page.goto("/");

        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow).toBe(0);
    });

    test("health probe responds without caching", async ({ request }) => {
        const response = await request.get("/health");

        expect(response.status()).toBe(200);
        expect(await response.json()).toEqual({ status: "ok" });
        expect(response.headers()["cache-control"]).toBe("no-store");
    });

    test("security headers are set", async ({ request }) => {
        for (const path of ["/en", "/health"]) {
            const headers = (await request.get(path)).headers();
            const csp = headers["content-security-policy"] ?? "";

            expect(csp).toContain("default-src 'self'");
            expect(csp).toContain("object-src 'none'");
            expect(csp).toContain("frame-ancestors 'none'");
            // Production build: eval is only allowed under `next dev`.
            expect(csp).not.toContain("'unsafe-eval'");
            expect(headers["x-content-type-options"]).toBe("nosniff");
            expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
            expect(headers["strict-transport-security"]).toBe("max-age=31536000");
            expect(headers["x-powered-by"]).toBeUndefined();
        }
    });

    test("/ follows the browser language to the matching locale", async ({ browser }) => {
        const context = await browser.newContext({ locale: "pt-BR" });
        const page = await context.newPage();

        await page.goto("/");

        await expect(page).toHaveURL(/\/pt-BR$/);
        await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
        await context.close();
    });

    test("the locale switcher keeps the page and remembers the choice", async ({ page }) => {
        await page.goto("/en/sign-in");

        await page.getByRole("link", { name: /Português/ }).click();

        await expect(page).toHaveURL(/\/pt-BR\/sign-in$/);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Entrar");
        await page.goto("/");
        await expect(page).toHaveURL(/\/pt-BR$/);
    });

    test("an unknown URL gets an accessible 404 page with a way home", async ({ page }) => {
        const response = await page.goto("/this-page-does-not-exist");

        expect(response?.status()).toBe(404);
        await expect(page).toHaveTitle(/We could not find that page/);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            "We could not find that page",
        );
        await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute(
            "content",
            /noindex/,
        );

        const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
        expect(results.violations.map(({ id }) => id)).toEqual([]);

        await page.getByRole("link", { name: "Back to the home page" }).click();
        await expect(page).toHaveURL(/\/en$/);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Find your next read");
    });
});
