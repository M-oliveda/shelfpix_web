import { expect, test } from "@playwright/test";

import { FIREFOX_AXE_CRASH_ADMIN } from "./browser-notes";
import {
    createOrder,
    expectNoAxeViolations,
    horizontalOverflow,
    main,
    payOrder,
    registerCustomer,
    signInAdmin,
} from "./helpers";

const AXE_OPTIONS = { skipOnFirefox: FIREFOX_AXE_CRASH_ADMIN };

test.describe("admin transactions", () => {
    test.use({ reducedMotion: "reduce" });

    test("an admin filters transactions and refunds an approved payment", async ({
        page,
        playwright,
        baseURL,
    }) => {
        const base = baseURL ?? "";
        // The customer pays in their own session; the page belongs to the admin.
        const customer = await playwright.request.newContext({ baseURL: base });
        const { name, email } = await registerCustomer(customer, base, "Refund Reader");
        const approvedOrder = await createOrder(customer, base);
        await payOrder(customer, base, approvedOrder, "approve");
        const declinedOrder = await createOrder(customer, base);
        await payOrder(customer, base, declinedOrder, "decline");
        await customer.dispose();

        await signInAdmin(page.request, base);
        await page.goto("/en/admin/transactions");
        await expect(page.getByRole("heading", { level: 1, name: "Transactions" })).toBeVisible();
        await expect(main(page).getByRole("table")).toBeVisible();
        await expectNoAxeViolations(page, AXE_OPTIONS);

        await main(page).getByLabel("Customer email").fill(email);
        await main(page).getByRole("button", { name: "Apply filters" }).click();
        await expect(page).toHaveURL(/email=/u);
        await expect(main(page).getByRole("heading", { name: "2 transactions" })).toBeVisible();

        await main(page).getByLabel("Payment status").selectOption("APPROVED");
        await main(page).getByRole("button", { name: "Apply filters" }).click();
        await expect(main(page).getByRole("heading", { name: "1 transaction" })).toBeVisible();
        const row = main(page).getByRole("row").filter({ hasText: name });
        await expect(row.getByText("Approved", { exact: true })).toBeVisible();

        await row.getByRole("button", { name: new RegExp(`^Refund .+ to ${name}$`, "u") }).click();
        const dialog = page.getByRole("alertdialog", { name: "Refund this payment?" });
        await expect(dialog).toBeVisible();
        await expectNoAxeViolations(page, AXE_OPTIONS);
        await dialog.getByRole("button", { name: "Refund payment" }).click();

        await expect(dialog).toBeHidden();
        await expect(
            page.getByRole("status").filter({ hasText: `refunded to ${name}` }),
        ).toHaveText(new RegExp(`refunded to ${name}\\.$`, "u"));
        // Still filtered by APPROVED: the refunded payment leaves the list.
        await expect(main(page).getByText("No transactions match these filters")).toBeVisible();

        await main(page).getByLabel("Payment status").selectOption("REFUNDED");
        await main(page).getByRole("button", { name: "Apply filters" }).click();
        await expect(row.getByText("Refunded", { exact: true }).first()).toBeVisible();
        await expect(row.getByRole("button")).toHaveCount(0);
    });

    test("the screen is translated and fits 320 px (pt-BR)", async ({ page, baseURL }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await signInAdmin(page.request, baseURL ?? "");

        await page.goto("/pt-BR/admin/transactions");

        await expect(page.getByRole("heading", { level: 1, name: "Transações" })).toBeVisible();
        await expect(main(page).getByLabel("Status do pagamento")).toBeVisible();
        // The table scrolls inside its own container; the page itself does not.
        expect(await horizontalOverflow(page)).toBe(0);
        await expectNoAxeViolations(page, AXE_OPTIONS);
    });

    test("customers get the admins-only notice and a 403 from the API", async ({
        page,
        baseURL,
    }) => {
        await registerCustomer(page.request, baseURL ?? "");

        await page.goto("/en/admin/transactions");

        await expect(main(page).getByText("Admins only")).toBeVisible();
        await expect(main(page).getByRole("table")).toBeHidden();
        await expectNoAxeViolations(page, AXE_OPTIONS);
        const response = await page.request.get("/api/v1/admin/transactions");
        expect(response.status()).toBe(403);
    });

    test("visitors are sent to sign-in and back", async ({ page }) => {
        await page.goto("/en/admin/transactions");

        await expect(page).toHaveURL(/\/en\/sign-in\?next=%2Fadmin%2Ftransactions$/u);
    });
});
