import { expect, type Page, test } from "@playwright/test";

import { createOrder, horizontalOverflow, main, registerCustomer, signInAdmin } from "./helpers";

/** The widths MASTERPLAN §11.3 asks every changed screen to be checked at. */
const WIDTHS = [320, 768, 1440] as const;
const LOCALES = ["en", "pt-BR"] as const;
const BOOK = {
    slug: "pix-in-practice",
    addLabel: { en: "Add to cart", "pt-BR": "Adicionar ao carrinho" },
};

/** Swagger UI renders after hydration; its API title marks the page as ready to measure. */
const SWAGGER_READY = { container: "#swagger-ui", text: "Shelfpix API" };

/** Visible level-1 headings as the accessibility tree sees them: `aria-level` wins over the tag. */
const LEVEL_ONE_HEADINGS =
    ':is(h1:not([aria-level]), [role="heading"][aria-level="1"], h1[aria-level="1"]):visible';

/**
 * Checks one screen at the current viewport: no sideways page scroll, exactly one level-1 heading,
 * and a skip link that lands on the page's one main landmark. Soft assertions, so one run reports
 * every screen that breaks instead of stopping at the first.
 */
async function expectScreenFits(
    page: Page,
    path: string,
    ready?: { container: string; text: string },
): Promise<void> {
    await test.step(path, async () => {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        if (ready) {
            await expect(page.locator(ready.container).getByText(ready.text).first()).toBeVisible();
        }

        expect.soft(await horizontalOverflow(page), `${path} scrolls sideways`).toBe(0);
        // Swagger UI's <h1> title is demoted with `aria-level="2"`, which browsers expose as level 2
        // but Playwright's `getByRole` ignores on native headings, so level 1 is counted by hand.
        await expect
            .soft(page.locator(LEVEL_ONE_HEADINGS), `${path} level-1 headings`)
            .toHaveCount(1);
        await expect.soft(page.locator('a[href="#main"]'), `${path} skip link`).toHaveCount(1);
        await expect
            .soft(page.getByRole("main"), `${path} main landmark`)
            .toHaveAttribute("id", "main");
    });
}

async function addBookToCart(page: Page, locale: (typeof LOCALES)[number]): Promise<void> {
    await page.goto(`/${locale}/books/${BOOK.slug}`);
    await main(page).getByRole("button", { name: BOOK.addLabel[locale] }).click();
    await expect(main(page).getByRole("status")).not.toBeEmpty();
}

test.describe("viewports", () => {
    test.use({ reducedMotion: "reduce" });

    // The matrix sets its own widths: running it once, on the desktop project, is enough.
    test.beforeEach(() => {
        test.skip(
            test.info().project.name !== "desktop",
            "The viewport matrix runs on desktop only",
        );
    });

    for (const width of WIDTHS) {
        for (const locale of LOCALES) {
            test(`every screen fits ${width} px (${locale})`, async ({ page, baseURL }) => {
                const base = baseURL ?? "";
                await page.setViewportSize({ width, height: 900 });

                // Visitor screens.
                for (const path of [
                    `/${locale}`,
                    `/${locale}/books/${BOOK.slug}`,
                    `/${locale}/cart`,
                    `/${locale}/sign-in`,
                    `/${locale}/sign-up`,
                    `/${locale}/no-such-page`,
                ]) {
                    await expectScreenFits(page, path);
                }
                await expectScreenFits(page, `/${locale}/api-docs`, SWAGGER_READY);

                // Customer screens: a filled cart, the order list, and an order waiting for Pix
                // (the tallest payment state: code, copy button and simulator).
                await registerCustomer(page.request, base);
                const orderId = await createOrder(page.request, base);
                const payment = await page.request.post(`/api/v1/orders/${orderId}/payments`, {
                    headers: {
                        Origin: new URL(base).origin,
                        "Idempotency-Key": crypto.randomUUID(),
                    },
                });
                expect(payment.status()).toBe(201);
                await createOrder(page.request, base);

                await addBookToCart(page, locale);
                await expectScreenFits(page, `/${locale}/cart`);
                await expectScreenFits(page, `/${locale}/checkout`);
                await expectScreenFits(page, `/${locale}/orders`);
                await expectScreenFits(page, `/${locale}/orders/${orderId}`);
            });

            test(`the admin screen fits ${width} px (${locale})`, async ({ page, baseURL }) => {
                await page.setViewportSize({ width, height: 900 });
                await signInAdmin(page.request, baseURL ?? "");

                await expectScreenFits(page, `/${locale}/admin/transactions`);
            });
        }
    }
});
