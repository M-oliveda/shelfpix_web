import { render, screen } from "@testing-library/react";

import { authCopy } from "@/config/auth";

import SignInPage, { metadata as signInMetadata } from "./sign-in/page";
import SignUpPage, { metadata as signUpMetadata } from "./sign-up/page";

// The gates are async Server Components (tested in auth-gates.test.tsx); jsdom renders on the
// client, so synchronous stand-ins take their place here.
vi.mock("@/components/auth/auth-gates", () => ({
    SignInGate: () => <p>sign-in gate</p>,
    SignUpGate: () => <p>sign-up gate</p>,
}));

const searchParams = Promise.resolve({});

describe("auth pages", () => {
    it.each([
        ["sign-in", SignInPage, authCopy.signIn, signInMetadata],
        ["sign-up", SignUpPage, authCopy.signUp, signUpMetadata],
    ] as const)(
        "%s renders one h1 around its gate and sets a title",
        (name, Page, copy, metadata) => {
            render(<Page params={Promise.resolve({})} searchParams={searchParams} />);

            expect(screen.getByRole("main")).toHaveAttribute("id", "main");
            expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
            expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(copy.title);
            expect(screen.getByText(`${name} gate`)).toBeInTheDocument();
            expect(metadata.title).toBe(copy.metaTitle);
        },
    );
});
