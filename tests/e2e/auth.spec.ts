import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const PASSWORD = "correct horse battery";

async function expectNoAxeViolations(page: Page): Promise<void> {
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations.map(({ id, nodes }) => ({ id, count: nodes.length }))).toEqual([]);
}

/** A fresh address per test: projects and workers run in parallel against one database. */
function uniqueEmail(): string {
    return `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

/**
 * With Cache Components, Next.js keeps recently visited routes mounted but hidden (React
 * `<Activity>`), so an earlier form can still be in the DOM: always target the visible one.
 */
const form = (page: Page) => page.locator("form:visible");
const field = (page: Page, label: string) => form(page).getByLabel(label);
const formAlert = (page: Page) => form(page).getByRole("alert");
const account = (page: Page) => page.getByRole("navigation", { name: "Account" });

async function signUp(page: Page, email: string): Promise<void> {
    await page.goto("/en/sign-up");
    await field(page, "Name").fill("E2E Reader");
    await field(page, "Email").fill(email);
    await field(page, "Password").fill(PASSWORD);
    await form(page).getByRole("button", { name: "Create account" }).click();
}

test.describe("authentication", () => {
    test.use({ reducedMotion: "reduce" });

    test("sign up, sign out, and sign back in", async ({ page }) => {
        const email = uniqueEmail();

        await signUp(page, email);
        await expect(page).toHaveURL("/en");
        await expect(account(page).getByRole("button", { name: "Sign out" })).toBeVisible();

        const me = await page.request.get("/api/v1/auth/me");
        expect(me.status()).toBe(200);
        expect((await me.json()).user.email).toBe(email);

        await account(page).getByRole("button", { name: "Sign out" }).click();
        await expect(account(page).getByRole("link", { name: "Sign in" })).toBeVisible();
        expect((await page.request.get("/api/v1/auth/me")).status()).toBe(401);

        await account(page).getByRole("link", { name: "Sign in" }).click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in");
        await field(page, "Email").fill(email.toUpperCase());
        await field(page, "Password").fill(PASSWORD);
        await form(page).getByRole("button", { name: "Sign in" }).click();

        await expect(account(page).getByRole("button", { name: "Sign out" })).toBeVisible();
    });

    test("signing in returns to the requested page, never off-site", async ({ page }) => {
        const email = uniqueEmail();
        await signUp(page, email);
        await account(page).getByRole("button", { name: "Sign out" }).click();
        await expect(account(page).getByRole("link", { name: "Sign in" })).toBeVisible();

        await page.goto("/en/sign-in?next=%2F%3Ffrom%3De2e");
        await field(page, "Email").fill(email);
        await field(page, "Password").fill(PASSWORD);
        await form(page).getByRole("button", { name: "Sign in" }).click();
        await expect(page).toHaveURL("/en?from=e2e");

        // Already signed in: the sign-in page forwards straight on, ignoring an off-site target.
        await page.goto("/en/sign-in?next=%2F%2Fevil.example");
        await expect(page).toHaveURL("/en");
    });

    test("wrong credentials are announced and the form stays usable", async ({ page }) => {
        await page.goto("/en/sign-in");
        await field(page, "Email").fill(uniqueEmail());
        await field(page, "Password").fill("not the password");
        await form(page).getByRole("button", { name: "Sign in" }).click();

        await expect(formAlert(page)).toHaveText("Email or password is incorrect.");
        await expect(form(page).getByRole("button", { name: "Sign in" })).toBeEnabled();
        await expectNoAxeViolations(page);
    });

    test("an empty form focuses the first invalid field", async ({ page }) => {
        await page.goto("/en/sign-up");
        await form(page).getByRole("button", { name: "Create account" }).click();

        const name = field(page, "Name");
        await expect(name).toBeFocused();
        await expect(name).toHaveAttribute("aria-invalid", "true");
        await expect(field(page, "Password")).toHaveAccessibleDescription(
            "At least 12 characters. Use at least 12 characters.",
        );
        await expectNoAxeViolations(page);
    });

    test("a taken email is explained", async ({ page, browser }) => {
        const email = uniqueEmail();
        await signUp(page, email);
        await expect(page).toHaveURL("/en");

        const visitor = await browser.newPage();
        await signUp(visitor, email);
        await expect(formAlert(visitor)).toContainText("already exists");
        await visitor.close();
    });

    for (const path of ["/en/sign-in", "/en/sign-up"]) {
        test(`${path} has one h1 and no axe violations`, async ({ page }) => {
            await page.goto(path);

            await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
            await expect(
                page.getByRole("button", { name: /sign in|create account/i }),
            ).toBeVisible();
            await expectNoAxeViolations(page);
        });

        test(`${path} fits a 320 px screen without horizontal scrolling`, async ({ page }) => {
            await page.setViewportSize({ width: 320, height: 640 });
            await page.goto(path);
            await expect(form(page)).toBeVisible();

            const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth - window.innerWidth,
            );
            expect(overflow).toBe(0);
        });
    }
});
