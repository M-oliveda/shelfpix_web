import { expect, test } from "@playwright/test";

import {
    createOrder,
    expectNoAxeViolations,
    horizontalOverflow,
    main,
    payOrder,
    registerCustomer,
} from "./helpers";

const LABELS = {
    en: {
        title: "My orders",
        status: "Status",
        apply: "Apply filters",
        clear: "Clear filters",
        from: "From",
        to: "To",
        paid: "Paid",
        awaiting: "Awaiting payment",
        two: "2 orders",
        one: "1 order",
        noMatches: "No orders match these filters",
        rangeError: "The end date must be on or after the start date.",
    },
    "pt-BR": {
        title: "Meus pedidos",
        status: "Status",
        apply: "Aplicar filtros",
        clear: "Limpar filtros",
        from: "De",
        to: "Até",
        paid: "Pago",
        awaiting: "Aguardando pagamento",
        two: "2 pedidos",
        one: "1 pedido",
        noMatches: "Nenhum pedido corresponde a esses filtros",
        rangeError: "A data final deve ser igual ou posterior à data inicial.",
    },
} as const;

test.describe("order history", () => {
    test.use({ reducedMotion: "reduce" });

    test("visitors are sent to sign-in and back", async ({ page }) => {
        await page.goto("/en/orders");

        await expect(page).toHaveURL(/\/en\/sign-in\?next=%2Forders$/u);
    });

    for (const locale of ["en", "pt-BR"] as const) {
        const labels = LABELS[locale];

        test(`a customer filters their orders by status (${locale})`, async ({ page, baseURL }) => {
            const base = baseURL ?? "";
            await registerCustomer(page.request, base);
            const paidId = await createOrder(page.request, base);
            await payOrder(page.request, base, paidId, "approve");
            await createOrder(page.request, base);

            await page.goto(`/${locale}/orders`);
            await expect(page.getByRole("heading", { level: 1, name: labels.title })).toBeVisible();
            await expect(main(page).getByText(labels.two)).toBeVisible();
            await expectNoAxeViolations(page);

            await main(page).getByLabel(labels.status).selectOption("PAID");
            await main(page).getByRole("button", { name: labels.apply }).click();

            await expect(page).toHaveURL(new RegExp(`/${locale}/orders\\?status=PAID$`, "u"));
            await expect(main(page).getByText(labels.one)).toBeVisible();
            const list = main(page)
                .getByRole("list")
                .filter({ has: page.getByRole("link") });
            await expect(list.getByText(labels.paid, { exact: true })).toBeVisible();
            await expect(list.getByText(labels.awaiting, { exact: true })).toBeHidden();

            // The filters live in the URL: a reload keeps them.
            await page.reload();
            await expect(main(page).getByLabel(labels.status)).toHaveValue("PAID");
            await expect(main(page).getByText(labels.one)).toBeVisible();

            await main(page).getByRole("link", { name: labels.clear }).click();
            await expect(page).toHaveURL(new RegExp(`/${locale}/orders$`, "u"));
            await expect(main(page).getByText(labels.two)).toBeVisible();
        });

        test(`a reversed date range is rejected on the end date (${locale})`, async ({
            page,
            baseURL,
        }) => {
            await registerCustomer(page.request, baseURL ?? "");
            await page.goto(`/${locale}/orders`);

            await main(page).getByLabel(labels.from).fill("2026-12-31");
            await main(page).getByLabel(labels.to).fill("2026-12-01");
            await main(page).getByRole("button", { name: labels.apply }).click();

            const to = main(page).getByLabel(labels.to);
            await expect(to).toHaveAttribute("aria-invalid", "true");
            await expect(to).toBeFocused();
            await expect(main(page).getByText(labels.rangeError)).toBeVisible();
            await expect(page).toHaveURL(new RegExp(`/${locale}/orders$`, "u"));
            await expectNoAxeViolations(page);
        });
    }

    test("filters that match nothing offer to clear them", async ({ page, baseURL }) => {
        await registerCustomer(page.request, baseURL ?? "");
        await createOrder(page.request, baseURL ?? "");

        await page.goto("/en/orders?status=REFUNDED");

        await expect(main(page).getByText(LABELS.en.noMatches)).toBeVisible();
        await expectNoAxeViolations(page);
    });

    test("the order list fits a 320 px viewport", async ({ page, baseURL }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await registerCustomer(page.request, baseURL ?? "");
        await createOrder(page.request, baseURL ?? "");

        await page.goto("/pt-BR/orders");
        await expect(main(page).getByText(LABELS["pt-BR"].one)).toBeVisible();

        expect(await horizontalOverflow(page)).toBe(0);
    });
});
