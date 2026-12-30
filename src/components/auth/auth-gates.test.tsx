import { render, screen } from "@testing-library/react";

import { authCopy } from "@/config/auth";

import { SignInGate, SignUpGate } from "./auth-gates";
import { AuthFormFallback, AuthPageShell } from "./auth-page-shell";

const mocks = vi.hoisted(() => ({
    getCurrentUser: vi.fn(),
    redirect: vi.fn((path: string) => {
        throw new Error(`NEXT_REDIRECT ${path}`);
    }),
}));

vi.mock("@/server/auth/guards", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("next/navigation", () => ({
    redirect: mocks.redirect,
    useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));

const params = (value: Record<string, string | string[] | undefined>) => Promise.resolve(value);

describe("SignInGate", () => {
    it("shows the form and a sign-up link that keeps `next`", async () => {
        mocks.getCurrentUser.mockResolvedValue(null);

        render(await SignInGate({ searchParams: params({ next: "/orders" }) }));

        expect(screen.getByRole("button", { name: authCopy.signIn.submit })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: authCopy.signIn.switchLink })).toHaveAttribute(
            "href",
            "/sign-up?next=%2Forders",
        );
    });

    it("sends a signed-in visitor to the validated `next`", async () => {
        mocks.getCurrentUser.mockResolvedValue({ id: "u1" });

        await expect(
            SignInGate({ searchParams: params({ next: "//evil.example" }) }),
        ).rejects.toThrow("NEXT_REDIRECT /");
        expect(mocks.redirect).toHaveBeenCalledWith("/");
    });
});

describe("SignUpGate", () => {
    it("shows the form with a plain sign-in link by default", async () => {
        mocks.getCurrentUser.mockResolvedValue(null);

        render(await SignUpGate({ searchParams: params({}) }));

        expect(screen.getByRole("button", { name: authCopy.signUp.submit })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: authCopy.signUp.switchLink })).toHaveAttribute(
            "href",
            "/sign-in",
        );
    });

    it("redirects a signed-in visitor", async () => {
        mocks.getCurrentUser.mockResolvedValue({ id: "u1" });

        await expect(SignUpGate({ searchParams: params({ next: "/cart" }) })).rejects.toThrow(
            "NEXT_REDIRECT /cart",
        );
    });
});

describe("AuthPageShell", () => {
    it("renders one h1, the description and a loading status", () => {
        render(
            <AuthPageShell title="Sign in" description="Welcome back.">
                <AuthFormFallback label={authCopy.loading} />
            </AuthPageShell>,
        );

        expect(screen.getByRole("main")).toHaveAttribute("id", "main");
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
        expect(screen.getByText("Welcome back.")).toBeInTheDocument();
        expect(screen.getByRole("status")).toHaveTextContent(authCopy.loading);
    });
});
