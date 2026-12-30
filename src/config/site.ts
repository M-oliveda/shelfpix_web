/**
 * Static site copy used by the app shell until `next-intl` lands (MASTERPLAN §12, Phase 4), when
 * every visible string moves to `messages/en.json` and `messages/pt-BR.json`.
 */
export type NavLink = {
    label: string;
    href: string;
};

export type StatusPageContent = {
    eyebrow: string;
    title: string;
    description: string;
    home: NavLink;
};

export type SiteContent = {
    name: string;
    title: string;
    description: string;
    /** Browser UI colour; the page background (Origin UI `brand-50`). */
    themeColor: string;
    skipLink: string;
    /** Copy for the 404 page (`app/not-found.tsx`) and the error boundary (`app/error.tsx`). */
    statusPages: {
        notFound: StatusPageContent;
        error: StatusPageContent & { retry: string; reference: string };
    };
};

export const site: SiteContent = {
    name: "Shelfpix",
    title: "Shelfpix — E-books and PDF guides, paid with Pix",
    description: "Browse e-books and PDF guides and pay with Pix in a sandbox environment.",
    themeColor: "#ffffff",
    skipLink: "Skip to main content",
    statusPages: {
        notFound: {
            eyebrow: "Error 404",
            title: "We could not find that page",
            description:
                "The link may be broken or the page may have moved. Everything Shelfpix offers starts on the home page.",
            home: { label: "Back to the home page", href: "/" },
        },
        error: {
            eyebrow: "Something went wrong",
            title: "This page did not load properly",
            description:
                "It is probably a temporary problem on our side. Try again, or go back to the home page.",
            retry: "Try again",
            home: { label: "Back to the home page", href: "/" },
            reference: "Reference",
        },
    },
};
