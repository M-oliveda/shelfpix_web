import { expect, type Page, test } from "@playwright/test";

import { FIREFOX_AXE_CRASH } from "./browser-notes";
import { expectNoAxeViolations, main } from "./helpers";

const PASSWORD = "correct horse battery";
const BOOK = { slug: "pix-in-practice", title: "Pix in Practice" };
const AXE_OPTIONS = { skipOnFirefox: FIREFOX_AXE_CRASH };

const LABELS = {
    en: {
        signUp: "Sign up",
        signUpTitle: "Create an account",
        name: "Name",
        email: "Email",
        password: "Password",
        createAccount: "Create account",
        catalogTitle: "Find your next read",
        search: "Search by title or author",
        searchSubmit: "Search",
        add: "Add to cart",
        added: "Added to your cart.",
        viewCart: "View cart",
        cartTitle: "Your cart",
        checkout: "Go to checkout",
        checkoutTitle: "Checkout",
        placeOrder: "Place order",
        orderTitle: "Order details",
        awaiting: "Awaiting payment",
        pay: "Pay with Pix",
        pending: "Waiting for your Pix payment.",
        approve: "Approve",
        decline: "Decline",
        approved: "Payment approved.",
        declined: "Payment declined.",
        retry: "Try again with a new Pix code",
        paid: "Paid",
        failed: "Payment failed",
        download: `Download ${BOOK.title} (demo)`,
        myOrders: "My orders",
        oneOrder: "1 order",
    },
    "pt-BR": {
        signUp: "Cadastrar",
        signUpTitle: "Criar uma conta",
        name: "Nome",
        email: "E-mail",
        password: "Senha",
        createAccount: "Criar conta",
        catalogTitle: "Encontre sua próxima leitura",
        search: "Buscar por título ou autor",
        searchSubmit: "Buscar",
        add: "Adicionar ao carrinho",
        added: "Adicionado ao seu carrinho.",
        viewCart: "Ver carrinho",
        cartTitle: "Seu carrinho",
        checkout: "Ir para o checkout",
        checkoutTitle: "Checkout",
        placeOrder: "Fazer pedido",
        orderTitle: "Detalhes do pedido",
        awaiting: "Aguardando pagamento",
        pay: "Pagar com Pix",
        pending: "Aguardando seu pagamento Pix.",
        approve: "Aprovar",
        decline: "Recusar",
        approved: "Pagamento aprovado.",
        declined: "Pagamento recusado.",
        retry: "Tentar de novo com um novo código Pix",
        paid: "Pago",
        failed: "Pagamento falhou",
        download: `Baixar ${BOOK.title} (demo)`,
        myOrders: "Meus pedidos",
        oneOrder: "1 pedido",
    },
} as const;

type Locale = keyof typeof LABELS;

/** A fresh address per test: projects and workers run in parallel against one database. */
function uniqueEmail(): string {
    return `buy-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

const account = (page: Page, locale: Locale) =>
    page.getByRole("navigation", { name: locale === "en" ? "Account" : "Conta" });

/**
 * Everything a first-time customer does before paying, through the UI only: sign up from the
 * header, search the catalog, add a book, check out, and place the order. Ends on the order page.
 */
async function signUpAndPlaceOrder(page: Page, locale: Locale): Promise<void> {
    const labels = LABELS[locale];

    await page.goto(`/${locale}`);
    await account(page, locale).getByRole("link", { name: labels.signUp }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(labels.signUpTitle);
    const form = page.locator("form:visible");
    await form.getByLabel(labels.name).fill("Journey Reader");
    await form.getByLabel(labels.email).fill(uniqueEmail());
    await form.getByLabel(labels.password).fill(PASSWORD);
    await form.getByRole("button", { name: labels.createAccount }).click();

    await expect(page).toHaveURL(`/${locale}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(labels.catalogTitle);
    await main(page).getByRole("searchbox", { name: labels.search }).fill("pix");
    await main(page).getByRole("button", { name: labels.searchSubmit }).click();
    await main(page).getByRole("link", { name: BOOK.title }).click();

    await expect(page).toHaveURL(`/${locale}/books/${BOOK.slug}`);
    await main(page).getByRole("button", { name: labels.add }).click();
    await expect(main(page).getByRole("status")).toContainText(labels.added);
    await main(page).getByRole("link", { name: labels.viewCart }).click();

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(labels.cartTitle);
    await main(page).getByRole("link", { name: labels.checkout }).click();

    // Already signed in: checkout opens directly, without the sign-in detour.
    await expect(page).toHaveURL(`/${locale}/checkout`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(labels.checkoutTitle);
    await main(page).getByRole("button", { name: labels.placeOrder }).click();

    await expect(page).toHaveURL(new RegExp(`/${locale}/orders/[0-9a-f-]{36}$`, "u"));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(labels.orderTitle);
    await expect(main(page).getByText(labels.awaiting, { exact: true })).toBeVisible();
}

async function startPayment(page: Page, locale: Locale): Promise<void> {
    const labels = LABELS[locale];
    await main(page).getByRole("button", { name: labels.pay }).click();
    await expect(main(page).getByText(labels.pending)).toBeVisible();
    await expect(main(page).getByText(/^SIMULATED_PIX_NOT_PAYABLE_/u)).toBeVisible();
}

/** Opens "My orders" from the header and expects the single order there with `status`. */
async function expectOrderInHistory(page: Page, locale: Locale, status: string): Promise<void> {
    const labels = LABELS[locale];
    await account(page, locale).getByRole("link", { name: labels.myOrders }).click();
    await expect(page.getByRole("heading", { level: 1, name: labels.myOrders })).toBeVisible();
    await expect(main(page).getByText(labels.oneOrder)).toBeVisible();
    const list = main(page)
        .getByRole("list")
        .filter({ has: page.getByRole("link") });
    await expect(list.getByText(status, { exact: true })).toBeVisible();
}

test.describe("purchase journey", () => {
    test.use({ reducedMotion: "reduce" });

    for (const locale of ["en", "pt-BR"] as const) {
        const labels = LABELS[locale];

        test(`a new customer signs up, buys a book with Pix and finds it paid (${locale})`, async ({
            page,
        }) => {
            await signUpAndPlaceOrder(page, locale);
            await expectNoAxeViolations(page, AXE_OPTIONS);

            await startPayment(page, locale);
            await main(page).getByRole("button", { name: labels.approve }).click();

            await expect(main(page).getByText(labels.approved)).toBeVisible();
            await expect(main(page).getByText(labels.paid, { exact: true })).toBeVisible();
            await expect(main(page).getByRole("link", { name: labels.download })).toBeVisible();
            await expectNoAxeViolations(page, AXE_OPTIONS);

            await expectOrderInHistory(page, locale, labels.paid);
            await expectNoAxeViolations(page);
        });

        test(`a declined Pix payment leaves the order failed and retryable (${locale})`, async ({
            page,
        }) => {
            await signUpAndPlaceOrder(page, locale);
            await startPayment(page, locale);
            await main(page).getByRole("button", { name: labels.decline }).click();

            await expect(main(page).getByText(labels.declined)).toBeVisible();
            await expect(main(page).getByText(labels.failed, { exact: true })).toBeVisible();
            await expect(main(page).getByRole("button", { name: labels.retry })).toBeVisible();
            await expect(main(page).getByRole("link", { name: labels.download })).toBeHidden();
            await expectNoAxeViolations(page, AXE_OPTIONS);

            await expectOrderInHistory(page, locale, labels.failed);
        });
    }
});
