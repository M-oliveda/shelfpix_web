import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const PASSWORD = "correct horse battery";
const BOOK = { slug: "pix-in-practice", title: "Pix in Practice" };
const OTHER_BOOK = { slug: "accessible-interfaces", title: "Accessible Interfaces" };

async function expectNoAxeViolations(page: Page): Promise<void> {
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations.map(({ id, nodes }) => ({ id, count: nodes.length }))).toEqual([]);
}

async function expectNoHorizontalScroll(page: Page): Promise<void> {
    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBe(0);
}

/** A fresh address per test: projects and workers run in parallel against one database. */
function uniqueEmail(): string {
    return `shop-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

/** The visible main landmark: Next.js keeps recently visited routes mounted but hidden. */
const main = (page: Page) => page.locator("main:visible");
const primaryNav = (page: Page, name: string) => page.getByRole("navigation", { name });

async function addToCart(page: Page, locale: string, slug: string, label: string): Promise<void> {
    await page.goto(`/${locale}/books/${slug}`);
    await main(page).getByRole("button", { name: label }).click();
    await expect(main(page).getByRole("status")).not.toBeEmpty();
}

test.describe("shop", () => {
    test.use({ reducedMotion: "reduce" });

    test("search the catalog, open a book and keep it in the cart", async ({ page }) => {
        await page.goto("/en");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Find your next read");
        await expectNoAxeViolations(page);

        await main(page).getByRole("searchbox", { name: "Search by title or author" }).fill("pix");
        await main(page).getByRole("button", { name: "Search" }).click();
        await expect(page).toHaveURL(/\/en\?q=pix$/);
        await expect(main(page).getByText(/for “pix”/)).toBeVisible();

        await main(page).getByRole("link", { name: BOOK.title }).click();
        await expect(page).toHaveURL(`/en/books/${BOOK.slug}`);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(BOOK.title);
        await expect(page).toHaveTitle(new RegExp(BOOK.title));
        await expectNoAxeViolations(page);

        await main(page).getByRole("button", { name: "Add to cart" }).click();
        await main(page).getByRole("button", { name: "Add to cart" }).click();
        await expect(main(page).getByRole("status")).toContainText("Added to your cart.");
        await expect(
            primaryNav(page, "Main").getByRole("link", { name: /^Cart\W+2 items$/ }),
        ).toBeVisible();

        await main(page).getByRole("link", { name: "View cart" }).click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your cart");
        await page.reload();
        await expect(
            main(page).getByRole("group", { name: `Quantity of ${BOOK.title}` }),
        ).toContainText("2");
        await expectNoAxeViolations(page);

        await main(page)
            .getByRole("button", { name: `Remove ${BOOK.title}` })
            .click();
        await expect(main(page).getByText("Your cart is empty")).toBeVisible();
        await expect(
            primaryNav(page, "Main").getByRole("link", { name: /^Cart\W+empty$/ }),
        ).toBeVisible();
    });

    test("an unknown book shows the 404 page", async ({ page }) => {
        await page.goto("/en/books/no-such-book");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            "We could not find that page",
        );
    });

    for (const { locale, labels } of [
        {
            locale: "en",
            labels: {
                add: "Add to cart",
                checkout: "Go to checkout",
                signUpLink: "Create an account",
                name: "Name",
                email: "Email",
                password: "Password",
                createAccount: "Create account",
                checkoutTitle: "Checkout",
                placeOrder: "Place order",
                orderTitle: "Order details",
                awaiting: "Awaiting payment",
                total: /R\$74\.80/,
            },
        },
        {
            locale: "pt-BR",
            labels: {
                add: "Adicionar ao carrinho",
                checkout: "Ir para o checkout",
                signUpLink: "Criar uma conta",
                name: "Nome",
                email: "E-mail",
                password: "Senha",
                createAccount: "Criar conta",
                checkoutTitle: "Checkout",
                placeOrder: "Fazer pedido",
                orderTitle: "Detalhes do pedido",
                awaiting: "Aguardando pagamento",
                total: /R\$\s74,80/,
            },
        },
    ]) {
        test(`a signed-in customer places a PENDING_PAYMENT order (${locale})`, async ({
            page,
        }) => {
            await addToCart(page, locale, BOOK.slug, labels.add);
            await addToCart(page, locale, OTHER_BOOK.slug, labels.add);

            await page.goto(`/${locale}/cart`);
            await main(page).getByRole("link", { name: labels.checkout }).click();

            // Checkout needs an account: sign-in comes first and returns to checkout.
            await expect(page).toHaveURL(`/${locale}/sign-in?next=%2Fcheckout`);
            await main(page).getByRole("link", { name: labels.signUpLink }).click();
            const form = page.locator("form:visible");
            await form.getByLabel(labels.name).fill("Shop Reader");
            await form.getByLabel(labels.email).fill(uniqueEmail());
            await form.getByLabel(labels.password).fill(PASSWORD);
            await form.getByRole("button", { name: labels.createAccount }).click();

            await expect(page).toHaveURL(`/${locale}/checkout`);
            await expect(page.getByRole("heading", { level: 1 })).toHaveText(labels.checkoutTitle);
            await expect(main(page).getByRole("list").getByRole("listitem")).toHaveCount(2);
            await expectNoAxeViolations(page);

            await main(page).getByRole("button", { name: labels.placeOrder }).click();

            await expect(page).toHaveURL(new RegExp(`/${locale}/orders/[0-9a-f-]{36}$`));
            await expect(page.getByRole("heading", { level: 1 })).toHaveText(labels.orderTitle);
            await expect(main(page).getByText(labels.awaiting, { exact: true })).toBeVisible();
            await expect(main(page)).toContainText(labels.total);
            await expectNoAxeViolations(page);

            const orderId = page.url().split("/").pop() ?? "";
            const response = await page.request.get(`/api/v1/orders/${orderId}`);
            expect(response.status()).toBe(200);
            expect((await response.json()).order).toMatchObject({
                status: "PENDING_PAYMENT",
                totalCents: 3990 + 3490,
            });
            // The cart is emptied once the order exists.
            expect(await page.evaluate(() => localStorage.getItem("shelfpix-cart"))).toContain(
                '"items":[]',
            );
        });
    }

    test("shop screens fit a 320 px viewport", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        for (const path of ["/en", `/en/books/${BOOK.slug}`, "/pt-BR/cart"]) {
            await page.goto(path);
            await expect(main(page)).toBeVisible();
            await expectNoHorizontalScroll(page);
        }
        await addToCart(page, "en", BOOK.slug, "Add to cart");
        await page.goto("/en/cart");
        await expect(main(page).getByRole("listitem")).toHaveCount(1);
        await expectNoHorizontalScroll(page);
    });
});
