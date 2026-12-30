import type { ProductInput } from "@/server/repositories/product.repository";

/**
 * Sample catalog in English (MASTERPLAN D7). Titles and authors are fictional; covers are generated
 * SVGs in `public/covers/`. Prices are BRL cents. Slugs are the seed's upsert key: renaming one
 * creates a new product instead of updating the old one.
 */
export const SEED_CATALOG: readonly ProductInput[] = [
    {
        slug: "pix-in-practice",
        title: "Pix in Practice",
        author: "Marina Duarte",
        description:
            "How instant payments work end to end: QR codes, copy-and-paste codes, settlement, and the edge cases every checkout has to handle.",
        priceCents: 3990,
        coverUrl: "/covers/pix-in-practice.svg",
        pages: 184,
    },
    {
        slug: "typescript-from-zero",
        title: "TypeScript from Zero to Production",
        author: "Leo Andrade",
        description:
            "A hands-on path from the type system's basics to strict, maintainable codebases, with patterns for APIs, forms, and tests.",
        priceCents: 4990,
        coverUrl: "/covers/typescript-from-zero.svg",
        pages: 312,
    },
    {
        slug: "postgres-for-app-developers",
        title: "PostgreSQL for Application Developers",
        author: "Clara Menezes",
        description:
            "Schema design, indexes, transactions, and migrations explained for people who write the application, not just the queries.",
        priceCents: 5490,
        coverUrl: "/covers/postgres-for-app-developers.svg",
        pages: 276,
    },
    {
        slug: "accessible-interfaces",
        title: "Accessible Interfaces",
        author: "Rafael Costa",
        description:
            "A practical WCAG 2.2 guide: keyboard flows, focus, contrast, forms, and live regions, with checklists you can use in code review.",
        priceCents: 3490,
        coverUrl: "/covers/accessible-interfaces.svg",
        pages: 158,
    },
    {
        slug: "designing-clean-rest-apis",
        title: "Designing Clean REST APIs",
        author: "Beatriz Lima",
        description:
            "Resources, status codes, idempotency, pagination, and error formats that API consumers can rely on, documented with OpenAPI.",
        priceCents: 4490,
        coverUrl: "/covers/designing-clean-rest-apis.svg",
        pages: 224,
    },
    {
        slug: "testing-with-confidence",
        title: "Testing with Confidence",
        author: "Thiago Nunes",
        description:
            "Unit, integration, and end-to-end tests that catch real bugs: what to test, what to fake, and how to keep the suite fast.",
        priceCents: 3990,
        coverUrl: "/covers/testing-with-confidence.svg",
        pages: 196,
    },
    {
        slug: "personal-finance-for-freelancers",
        title: "Personal Finance for Freelancers",
        author: "Ana Ribeiro",
        description:
            "Budgeting with irregular income, emergency funds, taxes, and simple investing, written for people who work for themselves.",
        priceCents: 2990,
        coverUrl: "/covers/personal-finance-for-freelancers.svg",
        pages: 132,
    },
    {
        slug: "remote-work-playbook",
        title: "The Remote Work Playbook",
        author: "Diego Faria",
        description:
            "Async communication, focused schedules, and team rituals that keep distributed teams productive without burning out.",
        priceCents: 2490,
        coverUrl: "/covers/remote-work-playbook.svg",
        pages: 118,
    },
];
