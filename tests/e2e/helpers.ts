import AxeBuilder from "@axe-core/playwright";
import { expect, type APIRequestContext, type Page, test } from "@playwright/test";

import { BASE_UI_FOCUS_GUARD } from "./browser-notes";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const PASSWORD = "correct horse battery";
const BOOK_TITLE = "Pix in Practice";

/**
 * Scans the page with axe and expects no violations of the WCAG 2.2 AA tags. Base UI's hidden
 * dialog focus guards are left out ({@link BASE_UI_FOCUS_GUARD}). With `skipOnFirefox`, the scan
 * is skipped on Firefox for the given reason and the test goes on without it.
 */
export async function expectNoAxeViolations(
    page: Page,
    { skipOnFirefox }: { skipOnFirefox?: string } = {},
): Promise<void> {
    if (skipOnFirefox && test.info().project.name === "firefox") {
        test.info().annotations.push({ type: "skip-axe", description: skipOnFirefox });
        return;
    }
    const results = await new AxeBuilder({ page })
        .withTags(AXE_TAGS)
        .exclude(BASE_UI_FOCUS_GUARD)
        .analyze();
    expect(results.violations.map(({ id, nodes }) => ({ id, count: nodes.length }))).toEqual([]);
}

/** The visible main landmark: Next.js keeps recently visited routes mounted but hidden. */
export const main = (page: Page) => page.locator("main:visible");

/** Horizontal overflow of the page in pixels; 0 when nothing scrolls sideways. */
export function horizontalOverflow(page: Page): Promise<number> {
    return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

const originHeader = (baseURL: string) => ({ Origin: new URL(baseURL).origin });

/**
 * A new customer, signed in on `request` (a page's `page.request` shares its cookies). Returns
 * the customer's name and email.
 */
export async function registerCustomer(
    request: APIRequestContext,
    baseURL: string,
    name = "Order Reader",
): Promise<{ name: string; email: string }> {
    const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
    const response = await request.post("/api/v1/auth/register", {
        headers: originHeader(baseURL),
        data: { name, email, password: PASSWORD },
    });
    expect(response.status()).toBe(201);
    return { name, email };
}

/** A `PENDING_PAYMENT` order for one copy of a seeded book; returns the order id. */
export async function createOrder(request: APIRequestContext, baseURL: string): Promise<string> {
    const products = await request.get("/api/v1/products?q=pix");
    const { items } = (await products.json()) as { items: { id: string; title: string }[] };
    const book = items.find(({ title }) => title === BOOK_TITLE);
    expect(book).toBeDefined();

    const response = await request.post("/api/v1/orders", {
        headers: originHeader(baseURL),
        data: { items: [{ productId: book?.id, quantity: 1 }] },
    });
    expect(response.status()).toBe(201);
    return ((await response.json()) as { order: { id: string } }).order.id;
}

/** Starts a Pix payment for the order and lets the sandbox answer `outcome`; returns its id. */
export async function payOrder(
    request: APIRequestContext,
    baseURL: string,
    orderId: string,
    outcome: "approve" | "decline",
): Promise<string> {
    const started = await request.post(`/api/v1/orders/${orderId}/payments`, {
        headers: { ...originHeader(baseURL), "Idempotency-Key": crypto.randomUUID() },
    });
    expect(started.status()).toBe(201);
    const paymentId = ((await started.json()) as { payment: { id: string } }).payment.id;

    const simulated = await request.post(`/api/v1/payments/${paymentId}/simulate`, {
        headers: originHeader(baseURL),
        data: { outcome },
    });
    expect(simulated.status()).toBe(200);
    return paymentId;
}

/**
 * The seeded admin's credentials (`ADMIN_EMAIL`/`ADMIN_PASSWORD` given to `npm run db:seed`),
 * passed to Playwright as `E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD`. Skips the test without them.
 */
export function adminCredentials(): { email: string; password: string } {
    const email = process.env.E2E_ADMIN_EMAIL ?? "";
    const password = process.env.E2E_ADMIN_PASSWORD ?? "";
    test.skip(
        email === "" || password === "",
        "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to the admin created by the seed",
    );
    return { email, password };
}

/** Signs the admin in on `request`. */
export async function signInAdmin(request: APIRequestContext, baseURL: string): Promise<void> {
    const { email, password } = adminCredentials();
    const response = await request.post("/api/v1/auth/login", {
        headers: originHeader(baseURL),
        data: { email, password },
    });
    expect(response.status()).toBe(200);
}
