import { screen } from "@testing-library/react";

import { renderWithIntl, translator } from "@/test/intl";

import { SignInGate, SignUpGate } from "./auth-gates";
import { AuthFormFallback, AuthPageShell } from "./auth-page-shell";

const mocks = vi.hoisted(() => ({
    getCurrentUser: vi.fn(),
    redirect: vi.fn((path: string) => {
        throw new Error(`NEXT_REDIRECT ${path}`);
    }),
}));

vi.mock("@/server/auth/guards", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("next/navigation", async (importOriginal) => ({
    ...(await importOriginal<typeof import("next/navigation")>()),
    redirect: mocks.redirect,
    useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));

const signIn = translator("auth.signIn");
const signUp = translator("auth.signUp");

const params = (value: Record<string, string | string[] | undefined>) => Promise.resolve(value);

describe("SignInGate", () => {
    it("shows the form and a sign-up link that keeps `next`", async () => {
        mocks.getCurrentUser.mockResolvedValue(null);

        renderWithIntl(await SignInGate({ searchParams: params({ next: "/orders" }) }));

        expect(screen.getByRole("button", { name: signIn("submit") })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: signIn("switchLink") })).toHaveAttribute(
            "href",
            "/en/sign-up?next=%2Forders",
        );
    });

    it("sends a signed-in visitor to the validated `next`", async () => {
        mocks.getCurrentUser.mockResolvedValue({ id: "u1" });

        await expect(
            SignInGate({ searchParams: params({ next: "//evil.example" }) }),
        ).rejects.toThrow("NEXT_REDIRECT /en");
        expect(mocks.redirect).toHaveBeenCalledWith("/en");
    });
});

describe("SignUpGate", () => {
    it("shows the form with a plain sign-in link by default", async () => {
        mocks.getCurrentUser.mockResolvedValue(null);

        renderWithIntl(await SignUpGate({ searchParams: params({}) }));

        expect(screen.getByRole("button", { name: signUp("submit") })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: signUp("switchLink") })).toHaveAttribute(
            "href",
            "/en/sign-in",
        );
    });

    it("redirects a signed-in visitor", async () => {
        mocks.getCurrentUser.mockResolvedValue({ id: "u1" });

        await expect(SignUpGate({ searchParams: params({ next: "/cart" }) })).rejects.toThrow(
            "NEXT_REDIRECT /en/cart",
        );
    });
});

describe("AuthPageShell", () => {
    it("renders one h1, the description and a loading status", () => {
        renderWithIntl(
            <AuthPageShell title="Sign in" description="Welcome back.">
                <AuthFormFallback label={translator("common")("loading")} />
            </AuthPageShell>,
        );

        expect(screen.getByRole("main")).toHaveAttribute("id", "main");
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
        expect(screen.getByText("Welcome back.")).toBeInTheDocument();
        expect(screen.getByRole("status")).toHaveTextContent(translator("common")("loading"));
    });
});
