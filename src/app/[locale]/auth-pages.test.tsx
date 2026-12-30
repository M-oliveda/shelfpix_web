import { screen } from "@testing-library/react";

import { renderWithIntl, translator } from "@/test/intl";

import SignInPage, { generateMetadata as signInMetadata } from "./sign-in/page";
import SignUpPage, { generateMetadata as signUpMetadata } from "./sign-up/page";

// The gates are async Server Components (tested in auth-gates.test.tsx); jsdom renders on the
// client, so synchronous stand-ins take their place here.
vi.mock("@/components/auth/auth-gates", () => ({
    SignInGate: () => <p>sign-in gate</p>,
    SignUpGate: () => <p>sign-up gate</p>,
}));

const params = Promise.resolve({ locale: "en" });
const searchParams = Promise.resolve({});

describe("auth pages", () => {
    it.each([
        ["sign-in", SignInPage, "auth.signIn", signInMetadata],
        ["sign-up", SignUpPage, "auth.signUp", signUpMetadata],
    ] as const)(
        "%s renders one h1 around its gate and sets a title",
        async (name, Page, namespace, generateMetadata) => {
            const t = translator(namespace);
            renderWithIntl(<Page params={params} searchParams={searchParams} />);

            expect(screen.getByRole("main")).toHaveAttribute("id", "main");
            expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
            expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(t("title"));
            expect(screen.getByText(`${name} gate`)).toBeInTheDocument();
            expect((await generateMetadata()).title).toBe(t("metaTitle"));
        },
    );
});
