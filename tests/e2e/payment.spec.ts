import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { FIREFOX_AXE_CRASH } from "./browser-notes";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const PASSWORD = "correct horse battery";
const BOOK_QUERY = "pix";
const BOOK_TITLE = "Pix in Practice";

const LABELS = {
    en: {
        pay: "Pay with Pix",
        retry: "Try again with a new Pix code",
        copy: "Copy code",
        approve: "Approve",
        decline: "Decline",
        expire: "Expire",
        cancel: "Cancel",
        pending: "Waiting for your Pix payment.",
        approved: "Payment approved.",
        declined: "Payment declined.",
        expired: "The Pix code expired before it was paid.",
        cancelled: "Payment cancelled.",
        paid: "Paid",
        failed: "Payment failed",
        download: `Download ${BOOK_TITLE} (demo)`,
        attempt2: "Attempt 2",
    },
    "pt-BR": {
        pay: "Pagar com Pix",
        retry: "Tentar de novo com um novo código Pix",
        copy: "Copiar código",
        approve: "Aprovar",
        decline: "Recusar",
        expire: "Expirar",
        cancel: "Cancelar",
        pending: "Aguardando seu pagamento Pix.",
        approved: "Pagamento aprovado.",
        declined: "Pagamento recusado.",
        expired: "O código Pix expirou antes de ser pago.",
        cancelled: "Pagamento cancelado.",
        paid: "Pago",
        failed: "Pagamento falhou",
        download: `Baixar ${BOOK_TITLE} (demo)`,
        attempt2: "Tentativa 2",
    },
} as const;

type Locale = keyof typeof LABELS;

async function expectNoAxeViolations(page: Page): Promise<void> {
    if (test.info().project.name === "firefox") {
        test.info().annotations.push({ type: "skip-axe", description: FIREFOX_AXE_CRASH });
        return;
    }
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations.map(({ id, nodes }) => ({ id, count: nodes.length }))).toEqual([]);
}

/** The visible main landmark: Next.js keeps recently visited routes mounted but hidden. */
const main = (page: Page) => page.locator("main:visible");

/**
 * A new customer with one order, set up through the API (the browse-to-checkout UI is covered by
 * shop.spec.ts). `page.request` shares the browser's cookies, so the page is signed in too.
 */
async function customerWithOrder(page: Page, baseURL: string): Promise<string> {
    const headers = { Origin: new URL(baseURL).origin };
    const email = `pay-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
    const register = await page.request.post("/api/v1/auth/register", {
        headers,
        data: { name: "Pix Reader", email, password: PASSWORD },
    });
    expect(register.status()).toBe(201);

    const products = await page.request.get(`/api/v1/products?q=${BOOK_QUERY}`);
    const { items } = (await products.json()) as { items: { id: string; title: string }[] };
    const book = items.find(({ title }) => title === BOOK_TITLE);
    expect(book).toBeDefined();

    const order = await page.request.post("/api/v1/orders", {
        headers,
        data: { items: [{ productId: book?.id, quantity: 1 }] },
    });
    expect(order.status()).toBe(201);
    return ((await order.json()) as { order: { id: string } }).order.id;
}

async function openOrder(page: Page, baseURL: string, locale: Locale): Promise<void> {
    const orderId = await customerWithOrder(page, baseURL);
    await page.goto(`/${locale}/orders/${orderId}`);
}

async function startPayment(page: Page, locale: Locale): Promise<void> {
    const labels = LABELS[locale];
    await main(page).getByRole("button", { name: labels.pay }).click();
    await expect(main(page).getByText(labels.pending)).toBeVisible();
    await expect(main(page).getByText(/^SIMULATED_PIX_NOT_PAYABLE_/)).toBeVisible();
}

test.describe("pix payment", () => {
    test.use({ reducedMotion: "reduce" });

    for (const locale of ["en", "pt-BR"] as const) {
        const labels = LABELS[locale];

        test(`an order is paid through the sandbox (${locale})`, async ({ page, baseURL }) => {
            await openOrder(page, baseURL ?? "", locale);
            await expect(main(page).getByRole("button", { name: labels.pay })).toBeVisible();
            await expectNoAxeViolations(page);

            await startPayment(page, locale);
            await expect(main(page).getByRole("button", { name: labels.copy })).toBeVisible();
            await expectNoAxeViolations(page);

            await main(page).getByRole("button", { name: labels.approve }).click();

            await expect(main(page).getByText(labels.approved)).toBeVisible();
            await expect(main(page).getByText(labels.paid, { exact: true })).toBeVisible();
            const download = main(page).getByRole("link", { name: labels.download });
            await expect(download).toHaveAttribute("href", "/demo/shelfpix-sample.pdf");
            await expect(main(page).getByRole("button", { name: labels.approve })).toBeHidden();
            await expectNoAxeViolations(page);
        });

        test(`a declined payment can be retried until paid (${locale})`, async ({
            page,
            baseURL,
        }) => {
            await openOrder(page, baseURL ?? "", locale);
            await startPayment(page, locale);

            await main(page).getByRole("button", { name: labels.decline }).click();
            await expect(main(page).getByText(labels.declined)).toBeVisible();
            await expect(main(page).getByText(labels.failed, { exact: true })).toBeVisible();
            await expectNoAxeViolations(page);

            await main(page).getByRole("button", { name: labels.retry }).click();
            await expect(main(page).getByText(labels.pending)).toBeVisible();
            await expect(main(page).getByText(labels.attempt2)).toBeVisible();

            await main(page).getByRole("button", { name: labels.approve }).click();
            await expect(main(page).getByText(labels.paid, { exact: true })).toBeVisible();
        });
    }

    test("an expired payment fails and a cancelled one closes the order", async ({
        page,
        baseURL,
    }) => {
        const labels = LABELS.en;
        await openOrder(page, baseURL ?? "", "en");
        await startPayment(page, "en");
        await main(page).getByRole("button", { name: labels.expire }).click();
        await expect(main(page).getByText(labels.expired)).toBeVisible();
        await expect(main(page).getByRole("button", { name: labels.retry })).toBeVisible();

        await main(page).getByRole("button", { name: labels.retry }).click();
        await expect(main(page).getByText(labels.pending)).toBeVisible();
        await main(page).getByRole("button", { name: labels.cancel }).click();
        await expect(main(page).getByText(labels.cancelled)).toBeVisible();
        await expect(main(page).getByRole("button", { name: labels.retry })).toBeHidden();
    });

    test("the status follows a change made outside the page", async ({ page, baseURL }) => {
        await openOrder(page, baseURL ?? "", "en");
        await startPayment(page, "en");

        // Another tab approves the payment: polling picks the change up.
        const orderId = page.url().split("/").pop() ?? "";
        const order = await page.request.get(`/api/v1/orders/${orderId}`);
        const paymentId = ((await order.json()) as { order: { payments: { id: string }[] } }).order
            .payments[0]?.id;
        const simulate = await page.request.post(`/api/v1/payments/${paymentId}/simulate`, {
            headers: { Origin: new URL(baseURL ?? "").origin },
            data: { outcome: "approve" },
        });
        expect(simulate.status()).toBe(200);

        await expect(main(page).getByText(LABELS.en.approved)).toBeVisible({ timeout: 10_000 });
    });

    test("the payment panel fits a 320 px viewport", async ({ page, baseURL }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await openOrder(page, baseURL ?? "", "pt-BR");
        await startPayment(page, "pt-BR");

        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow).toBe(0);
    });
});
