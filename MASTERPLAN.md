# MASTERPLAN — Juntos se Faz · Full Stack Internship Challenge

> The architectural blueprint for this project. `README.md` explains to readers **how to run** the
> project; this file tells the team (and AI agents) **what to build, in what order, and why**.

| Field           | Value                                                                     |
| --------------- | ------------------------------------------------------------------------- |
| Project         | Juntos se Faz — Full Stack Internship technical challenge                 |
| Product         | **Shelfpix** — e-book and PDF guide storefront with Pix payment (sandbox) |
| Repository      | `M-oliveda/shelfpix_web` (public)                                         |
| Product type    | `web` (front-end + API in the same Next.js app)                           |
| Owner           | Mauricio Oliveda                                                          |
| Submission due  | **2026-12-31 at 23:59 (Brasília Time / BRT)**                             |
| Payment gateway | Juntos Se Faz — test environment (staging/simulator)                      |
| Production URL  | `https://shelfpix.moliveda.dev` (live once Phase 9 is done)               |

> **Shelfpix** = _shelf_ (bookshelf) + **Pix**: states what the product is, works in both languages,
> and does not depend on the evaluating company's name. Chosen by the owner on 2026-12-28 (D11).

---

## Table of Contents

1. [Objective and Success Criteria](#1-objective-and-success-criteria)
2. [Scope](#2-scope)
3. [Owner Decisions](#3-owner-decisions)
4. [Tech Stack](#4-tech-stack)
5. [Juntos Se Faz Gateway](#5-juntos-se-faz-gateway)
6. [Architecture](#6-architecture)
7. [API](#7-api)
8. [Conventions](#8-conventions)
9. [Environments and Pipeline](#9-environments-and-pipeline)
10. [Security](#10-security)
11. [Quality Gates and Testing Plan](#11-quality-gates-and-testing-plan)
12. [Phases, Tasks, and Schedule](#12-phases-tasks-and-schedule)
13. [Appendix A — Environment Variables](#appendix-a--environment-variables)
14. [Appendix B — Owner Actions](#appendix-b--owner-actions)

---

## 1. Objective and Success Criteria

Deliver a **simple, functional, secure, and well-documented full stack web application**: a user
browses an e-book catalog, creates an order, pays with **Pix** through the Juntos Se Faz test
gateway, and tracks the outcome via an API built by us.

The challenge brief makes clear that **a simple, complete solution is worth more than a complex,
incomplete one**. Each target below maps directly to an evaluation criterion.

| Criterion (weight)                             | Measurable target                                                                                                                                    |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Functionality and UI experience (20%)          | Complete catalog → cart → order → Pix → status flow, responsive from 320 px to 1920 px, loading/empty/error/success states on every screen.          |
| Gateway integration and payment flow (20%)     | Payment created in the gateway, persisted, with state machine, idempotency, approve/decline/expire, and refund wired to the UI.                      |
| Front-end quality and organization (15%)       | Small, typed components, Server Components by default, React Hook Form + Zod, TanStack Query, en/pt-BR i18n.                                         |
| Back-end/API quality and organization (15%)    | Route handler → service → repository layers, gateway adapter behind an interface, versioned `/api/v1` API, standardized error responses.             |
| Security, validation, and error handling (10%) | Zod on client **and** server, proper HTTP status codes, server-only secrets, secure sessions, rate limiting, CSP, logs free of sensitive data.       |
| Data modeling and persistence (10%)            | PostgreSQL with Prisma Migrate, foreign keys, indexes, integer cents for money, payment audit trail.                                                 |
| Git, documentation, and ease of setup (10%)    | Small commits (Conventional Commits + gitmoji), GitFlow, complete README, `.env.example`, `docker compose up` starts everything, working Swagger UI. |

Cross-cutting targets: test coverage **≥ 80%**, zero axe violations on core screens (Playwright +
axe in CI).

## 2. Scope

### 2.1 In Scope

**Mandatory core (must be present at delivery):**

- E-book catalog with detail page; cart persisted in the browser.
- Customer sign-up, sign-in, and sign-out (`httpOnly` cookie session).
- Order creation with server-side price recalculation.
- Pix payment via the Juntos Se Faz gateway (sandbox), order page displaying the Pix code and status
  updated via _polling_, plus a simulation panel (approve, decline, expire, cancel).
- PostgreSQL persistence for users, products, orders, payments, and payment events.
- OpenAPI 3.1 API documentation in English with Swagger UI ("Try it out").
- Bilingual UI in **English (default) and pt-BR** (rationale in §6.8).
- Docker + Docker Compose (app + PostgreSQL) for local execution.
- Complete English `README.md` covering every item required in section 10 of the challenge brief,
  including AI usage and the rationale for adopting English as the default language (§6.8).

**Differentiators (in priority order; the last ones are cut first if time runs short):**

1. Order history with filters (status, date range).
2. Automated API, UI, and integration tests (unit, route, e2e).
3. Admin area: all transactions with filters and refund action.
4. Structured logs with _correlation ID_ and security headers.
5. Webhook receiver with HMAC signature verification and idempotency.
6. Deployment to hosted environments (Cloud Run + Neon) with CI/CD.

### 2.2 Out of Scope

- Real payments, credit card, or boleto (the gateway only documents simulated Pix).
- Real PDF file delivery (paid order pages show a demo download link).
- Password recovery via email, social login, 2FA.
- Catalog management through the UI (products come from the seed script).
- `preview` and `staging` environments (see §9).

## 3. Owner Decisions

Recorded on 2026-12-28 (D7 updated by the owner on the same day: English is the default language
across the entire project — UI, documentation, OpenAPI/Swagger, and seeded catalog — while keeping
`pt-BR` as a secondary UI locale). D12–D19 recorded on 2026-12-29. **Do not reopen without the
owner's request.**

| #   | Topic            | Decision                                                                                                                                                                             | Rationale                                                                                                                                            |
| --- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Payment gateway  | **Juntos Se Faz** (staging/simulator)                                                                                                                                                | Self-service sign-up and simple API; Pagsmile requires sales contact, a contract, and KYC.                                                           |
| D2  | Product          | **Digital e-book store**                                                                                                                                                             | Compact domain, easy to demonstrate, close to Juntos se Faz's business.                                                                              |
| D3  | Authentication   | **Customer accounts + `ADMIN` role**                                                                                                                                                 | Covers both authentication **and** authorization differentiators.                                                                                    |
| D4  | Database         | **PostgreSQL + Prisma**                                                                                                                                                              | Relational, transactional, versioned migrations; Neon in cloud deployments.                                                                          |
| D5  | Deployment       | **Google Cloud Run + Neon Postgres**; `local`, `develop`, `production` environments                                                                                                  | Container-native, scales to zero, deployed with `gcloud` + GitHub Actions; Neon offers a free tier.                                                  |
| D6  | Commits          | **Conventional Commits + gitmoji**: `feat: :sparkles: add payment endpoint`                                                                                                          | Meets the standard requested in the brief while preserving the owner's gitmoji workflow.                                                             |
| D7  | Language         | **English as the default language everywhere** (repository docs, Swagger/OpenAPI, seeded catalog, code, routes, API messages, default UI), with **`pt-BR` as a secondary UI locale** | International engineering standard, end-to-end consistency, and portfolio readiness; Portuguese browsers still land on `pt-BR` automatically (§6.8). |
| D8  | Repository       | **`M-oliveda/shelfpix_web`, public**                                                                                                                                                 | Direct access for evaluators without permission requests.                                                                                            |
| D9  | Architecture     | **Single Next.js app** (UI + route handlers in `src/app/api/v1`)                                                                                                                     | Less infrastructure; TypeScript types and Zod schemas shared between front-end and back-end.                                                         |
| D10 | Source of truth  | **Our database** is the source of truth for payment status                                                                                                                           | The gateway does not persist data or send webhooks (§5.2).                                                                                           |
| D11 | Product name     | **Shelfpix**; repository `shelfpix-web`                                                                                                                                              | Real product name in English matching the default UI; the repo represents the product, not the hiring process.                                       |
| D12 | Back-end runtime | **Next.js route handlers** instead of a separate Express API service                                                                                                                 | Cuts development time for a 2-day delivery without giving up a layered, documented REST API (§6.9).                                                  |
| D13 | License          | **GNU AGPL-3.0**                                                                                                                                                                     | Public source; anyone who runs a modified version as a network service must share its source.                                                        |
| D14 | Infrastructure   | **One idempotent `scripts/gcp-setup.sh`** plus GitHub Actions; no infrastructure-as-code tooling                                                                                     | Simplest setup for two hosted environments within the deadline.                                                                                      |
| D15 | Design system    | **Origin UI** — the owner's shadcn/ui (`base-nova`, `@base-ui/react`) design system: [`M-oliveda/origin-ui_web`](https://github.com/M-oliveda/origin-ui_web)                         | Consistent, documented, accessible components and tokens without designing a UI kit from scratch (§6.6).                                             |
| D16 | Image registry   | **Docker Hub, public repositories** `moliveda/shelfpix-web` and `moliveda/shelfpix-web-gate`; no Artifact Registry                                                                   | Images hold no secrets and the source is public anyway; Cloud Run pulls public Docker Hub images directly, so no registry to provision or pay for.   |
| D17 | Runtime secrets  | **GitHub Environment secrets** (`develop`, `production`) passed to Cloud Run at deploy time, instead of Secret Manager                                                               | Simplest setup within the deadline: one place for every value, no per-secret IAM grants. Trade-off in §10.                                           |
| D18 | Releases         | A push to `main` deploys production and, after the smoke test, **creates the `v<package.json version>` tag and GitHub Release**                                                      | A tag always marks a release that is live; a forgotten version bump fails before anything is deployed.                                               |
| D19 | Production URL   | **`https://shelfpix.moliveda.dev`** (Cloud Run domain mapping), `min-instances 0` in both environments                                                                               | Stable link for evaluators at no idle cost; the first request after idle pays a cold start of a few seconds.                                         |

## 4. Tech Stack

Exact versions live in `package.json` (`.npmrc` with `save-exact`) and are verified against official
documentation before use.

| Layer             | Choice                                                                                                                                        |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime           | Node.js 26 (`.nvmrc`, `engines`, `engine-strict`), npm                                                                                        |
| Framework         | Next.js 16 (App Router in `src/app`, Turbopack, `output: "standalone"`), React 19, TypeScript 5.9 `strict`                                    |
| Styling           | Tailwind CSS v4 + **Origin UI** design system (shadcn/ui `base-nova` on `@base-ui/react`, `cva`, `cn`), `lucide-react`, Space Grotesk         |
| Motion            | `framer-motion` (`LazyMotion` + `domAnimation`, `MotionConfig reducedMotion="user"`): reveals, status transitions, count-ups                  |
| Forms             | React Hook Form + `@hookform/resolvers` + Zod 4 (same schemas on client and server)                                                           |
| Client data       | TanStack Query (status polling, order history), TanStack Table (admin), Zustand (cart, `stores/` folder)                                      |
| i18n              | `next-intl` (`/en/...` (default) and `/pt-BR/...` routes, `proxy.ts`)                                                                         |
| Database & ORM    | PostgreSQL 18 (local Docker, Neon in cloud), Prisma ORM + Prisma Migrate                                                                      |
| Authentication    | Custom sessions: passwords with **argon2id** (`@node-rs/argon2`), random token stored as SHA-256 hash in DB, `httpOnly` cookie                |
| API documentation | `@asteasolutions/zod-to-openapi` (OpenAPI 3.1 generated from Zod schemas) + Swagger UI (`swagger-ui-dist`, same origin)                       |
| Logging           | `winston` (JSON on stdout, `correlationId`)                                                                                                   |
| Code quality      | ESLint 9 (flat config), Prettier 3 + Tailwind plugin, Husky 9, lint-staged, `commit-msg` hook                                                 |
| Testing           | Vitest + React Testing Library + jsdom, MSW, route tests against real PostgreSQL, Playwright + `@axe-core/playwright`                         |
| Delivery          | Multi-stage Docker (`app` + NGINX basic-auth `gate`), Docker Compose (local only), GitHub Actions, Docker Hub, Cloud Run, GitHub Environments |

## 5. Juntos Se Faz Gateway

Source: `https://www.juntosefaz.com.br/gateway/docs` (read on 2026-12-28).

### 5.1 What the API Offers

| Item              | Value                                                                                                                                        |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Base URL          | `https://www.juntosefaz.com.br/gateway/api/v1`                                                                                               |
| Authentication    | `Authorization: Bearer <token>` + `Content-Type: application/json`                                                                           |
| Credentials       | Sign up at `/gateway/conta?tab=cadastro`; token issued after activation (owner action, Appendix B)                                           |
| Create payment    | `POST /payments` with `amount` (number > 0, in BRL reais), `currency: "BRL"`, `reference`, `method: "pix"`, `status?` → **201**              |
| Creation response | `id`, `type`, `status: "pending"`, `pix_code` (`SIMULATED_PIX_NOT_PAYABLE_...`), `environment: "staging"`, `simulated: true`, `created_at`   |
| Actions           | `POST /payments/:id/{approve,decline,cancel,capture,refund,expire,retry,confirm}` (optional body `{ "reason" }`) → **200** with new `status` |
| Lookup            | `GET /payments/:id` → **200**, but **echoes the provided ID without querying previous records**                                              |
| Limits            | 120 requests per minute per IP; max payload size 32 KB                                                                                       |
| Errors            | `400 request_error`, `401 invalid_token`, `404 endpoint_not_found`, `413`, `422 invalid_amount`, `429`, `500`, `503 sandbox_unavailable`     |

### 5.2 Limitations and Mitigations

| Gateway limitation                                  | How our project compensates                                                                                                                                                                               |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nothing is persisted; lookup does not reflect state | Our database is the source of truth (D10). Every status comes from `payments`/`payment_events`.                                                                                                           |
| Actions do not validate the previous state          | Custom state machine (§6.4) validates each transition **before** calling the gateway; invalid transition → **409**.                                                                                       |
| No idempotency                                      | Required `Idempotency-Key` header on `POST /orders/{id}/payments`, unique key in DB; retries return the same payment.                                                                                     |
| No webhooks                                         | Status updates happen via actions called by our back-end; UI uses _polling_. HMAC webhook receiver is implemented and tested with signed events, documented as ready for when the gateway emits webhooks. |
| Non-payable Pix code                                | UI clearly indicates the sandbox environment and provides the simulation panel.                                                                                                                           |
| 120 req/min rate limit                              | Timeout via `AbortSignal.timeout`, one retry with _backoff_ on network/5xx/429 failure; gateway 429/503 maps to **503** for clients.                                                                      |
| Amount in reais (decimal number)                    | Stored as integer cents; `cents / 100` conversion happens only inside the gateway adapter.                                                                                                                |

### 5.3 Status Mapping

| Gateway (`status`)                  | Local `PaymentStatus` | Resulting `OrderStatus` |
| ----------------------------------- | --------------------- | ----------------------- |
| `pending`                           | `PENDING`             | `PENDING_PAYMENT`       |
| `approved`, `confirmed`, `captured` | `APPROVED`            | `PAID`                  |
| `declined`                          | `DECLINED`            | `PAYMENT_FAILED`        |
| `failed`                            | `FAILED`              | `PAYMENT_FAILED`        |
| `cancelled`                         | `CANCELLED`           | `CANCELLED`             |
| `expired`                           | `EXPIRED`             | `PAYMENT_FAILED`        |
| `refunded`                          | `REFUNDED`            | `REFUNDED`              |

An order in `PAYMENT_FAILED` can spawn a **new** payment attempt (with a new `Idempotency-Key`).

## 6. Architecture

### 6.1 Overview

A single Next.js app with three server layers and a gateway adapter:

```mermaid
flowchart LR
    UI["UI (React Server/Client Components)<br/>next-intl · RHF + Zod · TanStack Query"]
    RH["Route handlers /api/v1<br/>validation · auth · HTTP mapping"]
    SV["Services<br/>business rules · transactions"]
    RP["Repositories<br/>Prisma"]
    DB[("PostgreSQL")]
    GW["IPaymentGateway<br/>JuntosSeFazClient"]
    JSF["Juntos Se Faz Gateway<br/>(staging)"]

    UI -- "fetch JSON + session cookie" --> RH
    RH --> SV
    SV --> RP --> DB
    SV --> GW -- "HTTPS + Bearer token" --> JSF
```

Rules:

- **Route handlers are thin**: read the request, validate with Zod, authenticate/authorize, call a
  service, and map the result (or domain error) to an HTTP response. No business logic.
- **Services** hold business rules (pricing, state transitions, idempotency) and open transactions
  (`$transaction`).
- **Repositories** are the only layer that touches Prisma Client.
- **The gateway is accessed only through `IPaymentGateway`**: tests swap in a _fake_ implementation,
  and replacing the provider never touches services.
- Server modules import `server-only`; no secret can leak into the browser bundle.
- Server Components read data by calling **services** directly (no internal HTTP hop); Client
  Components call `/api/v1` via TanStack Query.

### 6.2 Folder Structure

```text
.
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.mts                      # `prisma db seed` entry → src/server/seed (catalog + admin user)
├── messages/
│   ├── en.json                       # UI copy (default, reference for all keys)
│   └── pt-BR.json                    # Brazilian Portuguese UI copy
├── src/
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── layout.tsx            # <html lang>, providers, header with language switcher
│   │   │   ├── page.tsx              # catalog
│   │   │   ├── books/[slug]/         # e-book detail
│   │   │   ├── cart/                 # shopping cart
│   │   │   ├── checkout/             # order review and creation
│   │   │   ├── orders/               # my orders (filters)
│   │   │   ├── orders/[id]/          # order + Pix payment + sandbox panel + event timeline
│   │   │   ├── sign-in/ · sign-up/   # login / registration
│   │   │   ├── admin/transactions/   # ADMIN: transactions, filters, refund
│   │   │   ├── api-docs/             # Swagger UI
│   │   │   ├── error.tsx · loading.tsx · not-found.tsx
│   │   ├── api/v1/                   # route handlers (see §7)
│   │   ├── health/ · ready/          # probes (liveness / readiness with DB check)
│   │   └── globals.css               # design tokens (Tailwind v4)
│   ├── server/
│   │   ├── services/                 # auth, catalog, order, payment, admin
│   │   ├── repositories/             # user, session, product, order, payment
│   │   ├── payments/                 # gateway.ts (interface), juntos-se-faz.client.ts,
│   │   │                             # state-machine.ts, status-map.ts, webhook-signature.ts
│   │   ├── auth/                     # password.ts, session.ts, guards.ts
│   │   ├── http/                     # route wrapper, error → HTTP, origin check, idempotency header
│   │   ├── seed/                     # sample catalog + idempotent seedDatabase()
│   │   └── db.ts                     # Prisma Client singleton (pg driver adapter)
│   ├── generated/prisma/             # Prisma Client output (git-ignored, `prisma generate`)
│   ├── schemas/                      # shared Zod schemas (UI, routes, OpenAPI)
│   ├── openapi/                      # zod-to-openapi registry and document generator
│   ├── components/
│   │   ├── ui/                       # Origin UI components (button, input, card, badge, dialog, table…)
│   │   ├── layout/                   # container, header, footer, locale switcher, skip link, status page
│   │   └── catalog/ · cart/ · checkout/ · orders/ · payments/ · admin/ · api-docs/
│   ├── config/                       # site.ts: brand name, theme colour, source URL (never translated)
│   ├── hooks/                        # focus trap, body scroll lock
│   ├── stores/                       # Zustand (cart)
│   ├── i18n/                         # routing.ts, request.ts, navigation.ts (next-intl)
│   ├── lib/                          # env, logger, correlation-id, rate-limit, security-headers, money, cn, button-variants
│   ├── proxy.ts                      # next-intl (locale detection and prefixing)
│   └── test/                         # test helpers (MSW, factories, test DB)
├── tests/e2e/                        # Playwright
├── .github/workflows/                # ci.yml, build-push-deploy.yml, deploy-develop.yml, deploy-production.yml
├── scripts/                          # gcp-setup.sh, sign-webhook.mts (`npm run webhook:sign`)
├── Dockerfile · docker-compose.yaml
├── .claude/settings.json             # Claude Code permissions (allow / ask / deny)
├── components.json                   # shadcn/ui config (Origin UI, base-nova)
├── AGENTS.md · CLAUDE.md -> AGENTS.md
├── MASTERPLAN.md · README.md · LICENSE
└── .env.example
```

### 6.3 Data Model

Plural `snake_case` table names (`@@map`), PascalCase models, UPPERCASE enums, monetary amounts in
**integer cents**, UUID primary keys, and `created_at`/`updated_at` on all business tables.

```mermaid
erDiagram
    users ||--o{ sessions : "owns"
    users ||--o{ orders : "places"
    orders ||--|{ order_items : "contains"
    products ||--o{ order_items : "sold_in"
    orders ||--o{ payments : "paid_by"
    payments ||--o{ payment_events : "records"

    users {
        uuid id PK
        string name
        string email UK
        string password_hash
        enum role "CUSTOMER | ADMIN"
        timestamptz created_at
        timestamptz updated_at
    }
    sessions {
        uuid id PK
        uuid user_id FK
        string token_hash UK "SHA-256 of token"
        timestamptz expires_at
        timestamptz created_at
    }
    products {
        uuid id PK
        string slug UK
        string title
        string author
        text description
        int price_cents "CHECK > 0"
        string cover_url
        int pages
        boolean is_active
    }
    orders {
        uuid id PK
        uuid user_id FK
        enum status "PENDING_PAYMENT | PAID | PAYMENT_FAILED | CANCELLED | REFUNDED"
        int total_cents
        timestamptz created_at
        timestamptz updated_at
    }
    order_items {
        uuid id PK
        uuid order_id FK
        uuid product_id FK
        int unit_price_cents "price frozen at checkout"
        int quantity
    }
    payments {
        uuid id PK
        uuid order_id FK
        enum provider "JUNTOS_SE_FAZ"
        string provider_payment_id UK
        enum method "PIX"
        enum status "PENDING | APPROVED | DECLINED | FAILED | CANCELLED | EXPIRED | REFUNDED"
        int amount_cents
        text pix_code
        string idempotency_key UK "unique per user"
        string failure_reason
        timestamptz created_at
        timestamptz updated_at
    }
    payment_events {
        uuid id PK
        uuid payment_id FK
        enum from_status
        enum to_status
        enum source "GATEWAY | SIMULATION | WEBHOOK | ADMIN"
        string correlation_id
        timestamptz created_at
    }
    webhook_events {
        string event_id PK "deduplication"
        jsonb payload
        timestamptz processed_at
    }
```

Indexes: `orders (user_id, created_at desc)`, `orders (status)`, `payments (order_id)`,
`payments (status, created_at desc)`, `payment_events (payment_id, created_at)`,
`sessions (expires_at)`. Composite unique key `payments (user_id, idempotency_key)` through a
**denormalized `payments.user_id`** column (decided in Phase 2: Prisma models it as a plain
`@@unique`, while a partial index would live outside the schema). `provider_payment_id` is nullable
(known only after the gateway answers), and `order_items (order_id, product_id)` is unique. `CHECK`
constraints in the initial migration keep `price_cents`, `pages`, `total_cents`, `unit_price_cents`,
`quantity`, and `amount_cents` positive.

### 6.4 Payment State Machine

```mermaid
stateDiagram-v2
    [*] --> PENDING : POST /orders/{id}/payments
    PENDING --> APPROVED : approve
    PENDING --> DECLINED : decline
    PENDING --> FAILED : gateway error
    PENDING --> EXPIRED : expire
    PENDING --> CANCELLED : cancel
    APPROVED --> REFUNDED : refund (ADMIN)
    DECLINED --> [*]
    FAILED --> [*]
    EXPIRED --> [*]
    CANCELLED --> [*]
    REFUNDED --> [*]
```

`state-machine.ts` is a pure `{ from → to[] }` lookup table covered by unit tests for every
combination. Each transition updates `payments`, `orders`, and `payment_events` **in the same
transaction**.

### 6.5 Payment Flow

```mermaid
sequenceDiagram
    actor C as Customer
    participant UI as UI (Next.js)
    participant API as API /api/v1
    participant DB as PostgreSQL
    participant GW as Juntos Se Faz

    C->>UI: Checks out cart
    UI->>API: POST /orders {items}
    API->>DB: recalculates prices, creates order + items (transaction)
    API-->>UI: 201 {order}
    UI->>API: POST /orders/{id}/payments (Idempotency-Key)
    API->>DB: key already used? returns existing payment (200)
    API->>GW: POST /payments {amount, currency, reference, method: pix}
    GW-->>API: 201 {id, status: pending, pix_code}
    API->>DB: payment PENDING + payment_event
    API-->>UI: 201 {payment, pixCode}
    loop every 3 s until terminal status
        UI->>API: GET /payments/{id}
        API->>DB: reads status
        API-->>UI: 200 {status}
    end
    C->>UI: "Approve (sandbox)"
    UI->>API: POST /payments/{id}/simulate {outcome: approve}
    API->>API: validates transition (409 if invalid)
    API->>GW: POST /payments/{gatewayId}/approve
    GW-->>API: 200 {status: approved}
    API->>DB: payment APPROVED, order PAID, payment_event (transaction)
    API-->>UI: 200 {payment}
    UI-->>C: Order paid + demo download link
```

### 6.6 Front-End

- **Server Components by default**; `"use client"` only for forms, cart, polling, admin table, and
  locale switcher, always wrapped in `Suspense` with a _fallback_.
- Explicit **loading, empty, error, and success** states on every data-driven screen.
- Forms: React Hook Form + the **same Zod schema** as the API route; field-level errors with
  `aria-invalid`/`aria-describedby`; submit button disabled while submitting.
- API errors follow `{ error: { code, message, details?, correlationId } }`; the UI translates
  `code` with `next-intl` and displays `correlationId` for unexpected errors to aid debugging.
- **Design system: Origin UI** (D15) — the owner's design system, built as shadcn/ui with the
  `base-nova` style on **`@base-ui/react`** (not Radix). Source:
  [`M-oliveda/origin-ui_web`](https://github.com/M-oliveda/origin-ui_web); token reference in its
  `design-spec.md`. It is copy-owned like shadcn/ui (no registry or npm package): only the
  components a screen needs are copied into `src/components/ui/`, unchanged except for imports, and
  the tokens (brand palette, semantic colors, radius scale, Space Grotesk) live in `globals.css`.
  Adopted in Phase 1 (button, badge, card, field, input, label, separator, textarea; tokens and
  Space Grotesk); further components are copied as screens need them. Origin UI's default focus ring
  (`ring-ring/50`, `brand-300` at 50%) is about 1.5:1 on white, below the 3:1 of WCAG 1.4.11, so
  Shelfpix-owned interactive elements add a solid `outline-primary` focus outline (see the skip
  link) until the ring is fixed upstream in Origin UI. Shelfpix-specific compositions go in feature
  folders (`components/catalog/`, `orders/`…), never in `ui/`. Light theme only for the challenge;
  dark mode tokens are kept but not exposed.
- Accessibility: semantic HTML, one `h1` per page, _skip link_, visible focus indicator, touch
  targets ≥ 44 px, WCAG 2.2 AA contrast, `role="status"` for payment status changes.
- _Mobile-first_ responsive layout from 320 px to 1920 px.

### 6.7 Internationalization

- `next-intl` with `locales: ["en", "pt-BR"]`, `defaultLocale: "en"`, always-visible locale prefix
  (`/en/...`, `/pt-BR/...`); `/` redirects based on the locale cookie first, then `Accept-Language`;
  if no locale matches, it falls back to `/en/...` (rationale in §6.8).
- All UI copy comes from `messages/*.json`; no hardcoded visible strings in components.
- Monetary values in BRL and dates formatted with `Intl.NumberFormat`/`Intl.DateTimeFormat` for the
  active locale (currency is always BRL).
- Metadata (`generateMetadata`) and `<html lang>` are localized.
- The API is locale-agnostic: it returns stable error **codes**; the `message` field is in
  **English** for direct API consumers (Swagger, cURL) and is never displayed directly in the UI,
  which translates `code`.
- A unit test verifies that `pt-BR.json` has **the exact same keys** as `en.json` (reference file).
- UI routes stay in English across both locales (`/en/orders/123`, `/pt-BR/orders/123`), matching
  `src/app/[locale]/` folder names and API resources; localized pathnames (`next-intl` `pathnames`)
  are out of scope.
- Seeded product catalog content (title, description) is authored in **English** in the database to
  match the English-first policy (D7); multi-language catalog translation is out of scope.

### 6.8 Why English Is the Default Language

By decision of the project owner (D7), **English is the default language across the entire project**
— repository documentation (`README.md`, `MASTERPLAN.md`, `AGENTS.md`), OpenAPI/Swagger
descriptions, seeded e-book catalog content, source code, commit messages, UI/API routes, API error
messages, and the default UI locale (`defaultLocale: "en"`), while **`pt-BR` remains fully supported
as a secondary UI locale**.

Reasons for this decision:

- **International engineering standard.** English is the lingua franca of software development,
  open-source repositories, and technical portfolios. Because `M-oliveda/shelfpix_web` is a public
  product repository, writing all documentation and specifications in English makes the project
  immediately accessible to any engineer worldwide.
- **End-to-end consistency.** Source code, Git commits, UI and API routes, API error codes and
  messages, OpenAPI schemas, seeded catalog records, repository documentation, and the default UI
  all share a single language, with `messages/en.json` acting as the canonical reference for all UI
  translation keys. This eliminates language switching between code, docs, and product copy.
- **Global product readiness.** A digital e-book storefront has no geographic borders. Starting from
  English provides the most broadly understood fallback for visitors whose browsers use an
  unsupported locale (Spanish, French, German, etc.) and allows future expansion without changing
  routes or message structures.
- **Zero friction for Brazilian evaluators and users.** The default locale only applies when no
  supported preference is detected: `/` checks the locale cookie first and the `Accept-Language`
  header second, so anyone browsing in Portuguese (including the evaluation team) automatically
  lands on `/pt-BR/...`, and a language switcher is always visible in the header.

Accepted trade-offs:

- **Pix and BRL (`R$`)** are Brazilian domain concepts and remain untranslated in English copy and
  documentation.

### 6.9 Why Next.js Route Handlers Instead of a Separate Express API

By decision of the project owner (D12), the back-end is implemented as **Next.js route handlers**
(`src/app/api/v1`) inside the same app as the UI, instead of a separate Express (or Fastify/NestJS)
service. The main driver is **development time**: the challenge has a two-day window, and a single
app removes a whole category of work without lowering the quality bar of the API.

What a single Next.js app saves:

- **One project to set up and maintain**: one `package.json`, one TypeScript/ESLint/Prettier/Vitest
  configuration, one Dockerfile, one CI pipeline, and one Cloud Run service instead of two of each.
- **Shared code without packaging**: the same Zod schemas validate forms, validate API requests, and
  generate the OpenAPI document; types flow from services to UI with no client SDK or monorepo
  tooling.
- **No cross-origin setup**: the UI and API share an origin, so there is no CORS configuration and
  the `httpOnly` session cookie works with `SameSite=Lax` out of the box.
- **Server Components call services directly**, avoiding an internal HTTP hop for server-rendered
  pages, while Client Components and external consumers (Swagger UI, cURL) use the public REST API.

What keeps it a real back-end (the brief evaluates front-end and back-end separately):

- A versioned REST API (`/api/v1`) with standard HTTP semantics, documented with OpenAPI 3.1 and
  executable from Swagger UI.
- Strict layering — route handler → service → repository, gateway behind `IPaymentGateway` (§6.1) —
  with no business logic in route handlers or components and `server-only` guarding server modules.
- Because services and repositories do not depend on Next.js, they could move behind an Express
  server later by replacing only the thin route handlers.

Accepted trade-offs:

- UI and API scale and deploy together; acceptable for this workload.
- Route handlers suit request/response work; long-running jobs or persistent connections (queues,
  WebSockets) would need a separate worker. None are in scope: status updates use polling.
- Coupling to the Next.js runtime (e.g., `proxy.ts`, Cache Components) is limited to the HTTP edge
  of the app.

## 7. API

Base path: `/api/v1`. JSON in all responses; `X-Correlation-ID` accepted or generated and echoed
back. Authentication uses the `session` cookie (`httpOnly`, `Secure`, `SameSite=Lax`).

| Method | Path                                  | Access          | Description                                                    | Success | Main errors                       |
| ------ | ------------------------------------- | --------------- | -------------------------------------------------------------- | ------- | --------------------------------- |
| POST   | `/auth/register`                      | public          | Creates an account and starts a session                        | 201     | 400, 409, 429                     |
| POST   | `/auth/login`                         | public          | Starts a session                                               | 200     | 400, 401, 429                     |
| POST   | `/auth/logout`                        | authenticated   | Ends the session                                               | 204     | 401                               |
| GET    | `/auth/me`                            | authenticated   | Current user                                                   | 200     | 401                               |
| GET    | `/products`                           | public          | Lists active products (`q`, `page`, `pageSize`)                | 200     | 400                               |
| GET    | `/products/{slug}`                    | public          | Product details                                                | 200     | 404                               |
| POST   | `/orders`                             | customer        | Creates an order from cart items                               | 201     | 400, 401, 422                     |
| GET    | `/orders`                             | customer        | My orders (`status`, `from`, `to`, pagination)                 | 200     | 400, 401                          |
| GET    | `/orders/{id}`                        | owner or admin  | Order with items, payments, and events                         | 200     | 401, 403, 404                     |
| POST   | `/orders/{id}/payments`               | owner           | Creates a Pix payment (`Idempotency-Key` required)             | 201/200 | 400, 401, 403, 404, 409, 502, 503 |
| GET    | `/payments/{id}`                      | owner or admin  | Current payment status                                         | 200     | 401, 403, 404                     |
| POST   | `/payments/{id}/simulate`             | owner (sandbox) | `{ outcome: approve \| decline \| expire \| cancel }`          | 200     | 400, 401, 403, 404, 409, 502, 503 |
| POST   | `/payments/{id}/refund`               | admin           | Refunds an approved payment                                    | 200     | 401, 403, 404, 409, 502           |
| GET    | `/admin/transactions`                 | admin           | All transactions (`status`, `from`, `to`, `email`, pagination) | 200     | 400, 401, 403                     |
| POST   | `/webhooks/juntos-se-faz`             | HMAC signature  | Receives payment events (idempotent)                           | 200     | 400, 401, 409, 413, 415, 503      |
| GET    | `/openapi.json`                       | public          | OpenAPI 3.1 document                                           | 200     | —                                 |
| GET    | `/health` · `/ready` (outside `/api`) | public          | Liveness · readiness (database check)                          | 200     | 503 (`/ready`)                    |

Error format and HTTP status codes:

```json
{
  "error": {
    "code": "PAYMENT_INVALID_TRANSITION",
    "message": "Payment cannot transition from APPROVED to DECLINED.",
    "details": { "from": "APPROVED", "to": "DECLINED" },
    "correlationId": "4f1c2b8e-..."
  }
}
```

| HTTP | When                                                                                |
| ---- | ----------------------------------------------------------------------------------- |
| 400  | Invalid JSON or Zod validation failure (`details.fieldErrors`)                      |
| 401  | Missing/invalid session, wrong credentials, invalid webhook signature               |
| 403  | Authenticated, but not the resource owner or not `ADMIN`; disallowed `Origin`       |
| 404  | Resource does not exist (or inaccessible without leaking existence when applicable) |
| 409  | Email already registered, invalid state transition, order already paid              |
| 413  | Request body exceeds size limit                                                     |
| 415  | `Content-Type` is not `application/json`                                            |
| 422  | Business rule violation: empty cart, inactive product, invalid quantity             |
| 429  | Rate limit exceeded (`Retry-After`)                                                 |
| 502  | Gateway returned an unexpected error                                                |
| 503  | Gateway unavailable, missing token, or gateway rate-limited; webhook secret unset   |

**Webhook contract** (Phase 7). The gateway sends no webhooks (§5.2), so
`POST /webhooks/juntos-se-faz` follows Shelfpix's own contract:
`X-Webhook-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">` keyed with
`WEBHOOK_SECRET`, `t` within 300 s, several `v1` values accepted during a rotation. Body:
`{ eventId, type: "payment.status_changed", data: { paymentId: <gateway id>, status: <gateway status> }, occurredAt }`.
One transaction records `eventId` in `webhook_events` and applies the change through the state
machine (event source `WEBHOOK`). Every handled event answers `200` with `outcome`: `applied`,
`duplicate`, or `ignored` (unknown gateway payment, not recorded so a redelivery can still apply;
status already current; or a forbidden transition). `401` `WEBHOOK_SIGNATURE_INVALID`, `409` when
the payment changed concurrently (retry), `503` `WEBHOOK_NOT_CONFIGURED`. `npm run webhook:sign`
prints a signed cURL command for manual tests.

## 8. Conventions

### 8.1 Git

- **GitFlow**: `main` (released versions), `develop` (integration), `feature/<topic>`,
  `release/<x.y.z>`, `hotfix/<topic>`. Nothing is committed directly to `main`.
- **Conventional Commits + gitmoji** (D6), enforced by the `commit-msg` hook:

  ```text
  <type>(<optional scope>)!?: :<gitmoji>: <lowercase imperative English description, no trailing period>
  ```

  - Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`,
    `revert`. First line ≤ 72 characters. Messages in English, as requested in the brief.
  - Examples: `feat(payments): :sparkles: add payment endpoint`,
    `fix(payments): :bug: validate payment amount`,
    `test(payments): :white_check_mark: cover payment failures`,
    `docs: :memo: update setup instructions`, `build: :whale: add docker compose with postgres`,
    `ci: :construction_worker: add ci workflow`.
  - Git-generated messages (`Merge`, `Revert`, `fixup!`) are allowed.

- Small, cohesive commits; one topic per PR; `--no-ff` merges into `develop` and `main`.
- **Semantic Versioning**; final delivery is tag `v1.0.0`.

### 8.2 Code

- TypeScript `strict` + `noUncheckedIndexedAccess`; no `any`; path alias `@/*` → `src/*`.
- Interfaces prefixed with `I` (`IPaymentGateway`), component props suffixed with `Props`, errors
  suffixed with `Error`, exported constants in `UPPER_SNAKE_CASE`, booleans prefixed with
  `is/has/can`.
- Named exports (except where Next.js requires `default`: `page`, `layout`, `error`…).
- Files and folders in `kebab-case`; React components as named functions.
- Prettier per `.prettierrc.json` (4 spaces, double quotes, `printWidth` 100, Tailwind plugin; 2
  spaces for Markdown/JSON/YAML).
- Domain errors are classes (`NotFoundError`, `ForbiddenError`, `InvalidTransitionError`,
  `GatewayError`…) mapped to HTTP in a single place (`server/http`).
- TSDoc on public APIs and non-obvious logic; no commented-out code.

### 8.3 Database

- Every schema change goes through `prisma migrate dev` with a versioned migration.
- Explicit `select` over broad `include`; transactions for multi-table writes.
- Idempotent seed (`upsert`).

## 9. Environments and Pipeline

| Environment  | Source                       | Runtime                                                              | Database                          | Pix simulation |
| ------------ | ---------------------------- | -------------------------------------------------------------------- | --------------------------------- | -------------- |
| `local`      | working tree                 | Docker Compose (`web` + `db`)                                        | PostgreSQL in Compose             | enabled        |
| `develop`    | `develop` branch             | Cloud Run `shelfpix-web-develop` (`moliveda-gcloudprojects-dev`)     | Neon `shelfpix`, branch `develop` | enabled        |
| `production` | `main` branch (`vX.Y.Z` tag) | Cloud Run `shelfpix-web-production` (`moliveda-gcloudprojects-prod`) | Neon `shelfpix`, branch `main`    | enabled¹       |

¹ "Production" for this challenge is the live demo environment for evaluators and uses the staging
gateway, so the simulation panel stays enabled and the UI shows a "sandbox environment" notice.
`preview` and `staging` were omitted due to the timeline (Decision D5).

**NGINX basic-auth gate.** The `gate` Docker target (NGINX, unprivileged image) sits in front of the
app as a Cloud Run sidecar on `develop`, so work-in-progress deployments are never public or indexed
(`X-Robots-Tag: noindex`). It hashes `BASIC_AUTH_PASSWORD` with bcrypt at start, refuses to start
without credentials, strips the `Authorization` header before proxying, and exempts `/health` and
`/ready` so probes keep working. `production` runs without the gate so evaluators can open the live
demo directly. Locally it is opt-in: `docker compose --profile gate up --build` →
`http://localhost:8080`.

**Pipeline (GitHub Actions):**

1. `ci.yml` on every PR to `develop`/`main` and on pushes to `main`, `develop`, `release/**`,
   `hotfix/**`: Prettier, ESLint, `tsc`, Vitest with ≥ 80% coverage, `npm audit --omit=dev`, Docker
   build + `/health` smoke test, Playwright (Chromium). A PostgreSQL 18 service container backs the
   integration tests (quality job) and the e2e job, which applies migrations first. The aggregate
   `CI passed` job is the single required status check. Pull requests never deploy.
2. After `CI passed`, a **push** to `develop` calls `deploy-develop.yml` and a push to `main` calls
   `deploy-production.yml`. Both use the reusable `build-push-deploy.yml`, which:
   1. authenticates to GCP through **Workload Identity Federation** (no static keys) and to Docker
      Hub with an access token;
   2. builds the `app` image with the environment's `APP_ENV` and `NEXT_PUBLIC_SITE_URL` (inlined at
      build time, so each environment gets its own image) and, on `develop`, the `gate` image, and
      pushes them to Docker Hub (D16) as `moliveda/shelfpix-web:<env>-<sha>` (+ moving `<env>`) and
      `moliveda/shelfpix-web-gate:<sha>` (+ `latest`);
   3. runs `prisma migrate deploy` against the environment's Neon database (`DIRECT_DATABASE_URL`,
      falling back to `DATABASE_URL`), active since Phase 2 added `prisma/schema.prisma`, then the
      idempotent `npm run db:seed` (catalog upserted by slug; the admin only when `ADMIN_EMAIL` and
      `ADMIN_PASSWORD` are set in the environment);
   4. `gcloud run deploy` by **image digest** with the runtime service account
      `shelfpix-web-runtime` (no project roles); env vars and secrets (D17) go through a temporary
      `--env-vars-file`, never the command line; `develop` adds the `gate` sidecar;
   5. smoke-tests the run.app URL: `/health` and `/ready` 200; on `develop`, `/` returns 401 without
      credentials, 200 with them, and carries `X-Robots-Tag`; on `production`, `/` returns 200.
3. `deploy-production.yml` first checks that `v<package.json version>` is a new tag and, after the
   deploy and smoke test, creates the tag and the GitHub Release (D18; `0.x` versions are marked as
   pre-releases, `1.0.0` and later as latest). It reports, without failing, whether
   `https://shelfpix.moliveda.dev` already serves (DNS/certificate).
4. CI runs on `main` and `develop` are never cancelled by a newer push, so a deployment cannot stop
   between its migrations and its rollout; each Cloud Run service also has its own deploy
   concurrency group.

**Google Cloud layout.** One existing project per environment, region `us-central1`. The owner's
shared Workload Identity pool `github-pool`, provider `github-provider` (restricted to
`repository_owner == 'M-oliveda'`) and the `cicd-deployer-<suffix>` service accounts (already
holding `roles/run.admin` and `roles/iam.serviceAccountUser`) are reused, not created.
`scripts/gcp-setup.sh <develop|production>` (D14, run by the owner) enables the APIs, creates
`shelfpix-web-runtime`, binds `attribute.repository/M-oliveda/shelfpix_web` to the deployer with
`roles/iam.workloadIdentityUser`, and, for production, maps `shelfpix.moliveda.dev` and prints the
DNS records. There is no Artifact Registry (D16) and no Secret Manager (D17).

**Neon.** One Free-plan project, `shelfpix` (`plain-haze-49000436`), in `aws-us-east-2` (Ohio, the
Neon region closest to Cloud Run's `us-central1`), PostgreSQL 18, database `shelfpix`. The default
branch `main` serves production and its copy-on-write child `develop` serves develop, so develop
migrations and test data never touch the demo. The app uses each branch's pooled URL
(`DATABASE_URL`, `-pooler` host) and `prisma migrate deploy` the direct one (`DIRECT_DATABASE_URL`).
Computes scale to zero after 5 idle minutes (Free plan default).

| GitHub Environment | GCP project (number)                             | Deployer service account                                                  | Cloud Run service         |
| ------------------ | ------------------------------------------------ | ------------------------------------------------------------------------- | ------------------------- |
| `develop`          | `moliveda-gcloudprojects-dev` (`142167472193`)   | `cicd-deployer-dev@moliveda-gcloudprojects-dev.iam.gserviceaccount.com`   | `shelfpix-web-develop`    |
| `production`       | `moliveda-gcloudprojects-prod` (`1034574533717`) | `cicd-deployer-prod@moliveda-gcloudprojects-prod.iam.gserviceaccount.com` | `shelfpix-web-production` |

Each GitHub Environment holds the variables `GCP_PROJECT_ID`, `GCP_REGION` (`us-central1`),
`GCP_WORKLOAD_IDENTITY_PROVIDER`
(`projects/<number>/locations/global/workloadIdentityPools/github-pool/providers/github-provider`)
and `GCP_SERVICE_ACCOUNT` (all printed by `gcp-setup.sh`), plus the runtime secrets of Appendix A;
deployment branch rules restrict `develop` to the `develop` branch and `production` to `main`.
`DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` (a Docker Hub access token with read/write scope) are
repository secrets. Both services scale to zero (`min-instances 0`; max 2 on `develop`, 3 on
`production`).

## 10. Security

- **Secrets** (`JSF_API_TOKEN`, `DATABASE_URL`, `WEBHOOK_SECRET`, `ADMIN_PASSWORD`) live strictly in
  server-side environment variables: local `.env` (gitignored); for hosted environments, GitHub
  Environment secrets injected as Cloud Run environment variables at deploy time (D17). Never
  prefixed with `NEXT_PUBLIC_`. `src/lib/env.ts` validates everything with Zod at startup and fails
  closed. Accepted trade-off: Cloud Run shows env var values in plain text to principals with
  `run.services.get` on the project (owners and the deployers); moving to Secret Manager later only
  changes `--env-vars-file` to `--set-secrets` in `build-push-deploy.yml`.
- **Passwords** hashed with argon2id; never logged or returned by the API.
- **Sessions**: 32-byte random token in the cookie, only its SHA-256 hash stored in the database,
  7-day TTL, logout deletes the session; cookie is `httpOnly`, `Secure` (outside local),
  `SameSite=Lax`.
- **CSRF**: `SameSite=Lax` + `Origin` header verification on every state-mutating request.
- **Authorization** enforced server-side on every non-public route; **resource ownership** checks on
  orders and payments; role never comes from the client.
- **Validation**: Zod validation on body, query, and route params; request body size limit;
  `Content-Type` enforcement.
- **Pricing** always recalculated on the server; client-submitted totals are ignored.
- **Rate limiting** on `/auth/*` and payment creation (in-memory per instance, documented as a known
  limitation).
- **Security headers**: CSP, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, HSTS,
  `Permissions-Policy` (`src/lib/security-headers.ts`).
- **Webhooks**: HMAC-SHA256 over the raw body, constant-time comparison, timestamp tolerance window,
  deduplication by `event_id`. The payload is parsed only after the signature passes;
  `WEBHOOK_SECRET` has at least 32 characters and is required outside `local`.
- **Logs**: structured JSON with no passwords, tokens, cookies, full Pix codes, or email addresses;
  IDs and metadata only.
- **Container**: non-root user (`app` and `gate`); basic-auth gate on non-production (§9);
  `npm audit` in CI; `pre-commit` hook blocks `.env*` and private keys.
- The challenge brief (HTML/PDF) stays outside the repository (`.gitignore` + `pre-commit` blocker).

## 11. Quality Gates and Testing Plan

### 11.1 Local (Husky)

- `pre-commit`: secret file blocker → `lint-staged` (ESLint `--fix`, Prettier) →
  `npm run typecheck`.
- `commit-msg`: Conventional Commits + gitmoji format (§8.1).
- `pre-push`: Vitest on affected tests (full suite when there is no upstream branch).

### 11.2 Testing Pyramid

| Level       | Tool                     | Coverage                                                                                                                                             |
| ----------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit        | Vitest                   | State machine, status mapping, money formatting, Zod schemas, webhook signature, env validation, rate limiter, i18n key parity.                      |
| Component   | Vitest + RTL + MSW       | Forms (validation, submission, errors), cart, payment status (pending → approved → declined), filters.                                               |
| Integration | Vitest + real PostgreSQL | Route handlers with real `Request`: 400/401/403/404/409/422, idempotency, transactions, ownership; gateway replaced with a _fake_ `IPaymentGateway`. |
| Contract    | Vitest + MSW             | `JuntosSeFazClient`: outgoing payload, headers, mapping of 201/401/422/429/503, timeout, and retry behavior.                                         |
| End-to-end  | Playwright + axe         | Sign-up → purchase → Pix → approve → `PAID`; decline flow; admin transaction filters; locale switch; axe accessibility scan.                         |

Target: **coverage ≥ 80%** (lines, functions, branches, statements); any exclusion in
`vitest.config.mts` requires an inline justification comment. E2E runs against the _fake_ gateway by
default (`PAYMENT_GATEWAY=fake`) to stay network-independent; an optional `@sandbox`-tagged test
exercises the real gateway when a token is present.

### 11.3 Definition of Done

A task is only marked `[x]` when: new tests pass and coverage remains ≥ 80%; `format:check`, `lint`,
and `typecheck` pass; the app boots in Docker and `/health` returns 200; changed screens were
verified by keyboard and at 320/768/1440 px in both locales; `README.md` and this file are updated.

## 12. Phases, Tasks, and Schedule

Status: `[x]` done and verified · `[ ]` open.

| Phase | Name                             |
| ----- | -------------------------------- |
| 0     | Planning and documentation       |
| 1     | Repository, tooling, and Docker  |
| 2     | Data layer                       |
| 3     | Authentication                   |
| 4     | Catalog, cart, orders, and i18n  |
| 5     | Payment integration              |
| 6     | Order history and admin area     |
| 7     | OpenAPI, Swagger UI, and webhook |
| 8     | Testing to the coverage gate     |
| 9     | Deployment                       |
| 10    | Final README and submission      |

### Phase 0 — Planning and Documentation

- [x] Read the challenge brief.
- [x] Research payment gateways (Juntos Se Faz and Pagsmile) and record owner decisions (§3).
- [x] Draft `MASTERPLAN.md`, `README.md` (skeleton), `AGENTS.md`, and the `CLAUDE.md` symlink.
- [x] Standardize on English as the default language across the entire project (D7, §6.8): translate
      `MASTERPLAN.md`, `README.md`, and `AGENTS.md` to English, set English for OpenAPI, seeded
      catalog, UI routes, API `message`, and default UI (`en`), while retaining `pt-BR` as a
      secondary UI locale (§6.2, §6.7, §7).
- [x] Record D12 (Next.js route handlers instead of Express, §6.9), D13 (AGPL-3.0 license), and D14
      (`gcloud` setup script, no infrastructure-as-code tooling).
- [x] Review and approval of these documents by the owner.

### Phase 1 — Repository, Tooling, and Docker

The repository history is evaluated, so Phase 1 is delivered as **one atomic commit per setup
step**, in the order below, so the log reads as the story of how the project was configured. Each
step lists its files and the proposed commit message (§8.1). `package.json` and `package-lock.json`
are introduced in step 2 with every Phase 1 dependency; later steps add only their configuration,
scripts, and source files. Every commit waits for the owner's explicit confirmation (AGENTS.md §7).

Status (2026-12-30): all 19 steps are committed and pushed to `M-oliveda/shelfpix_web` (public). The
history departs from the table in three places: the hooks (step 6) and the CI, deploy, and
`gcp-setup.sh` commits landed before the scaffold; steps 16–18 are a single commit (`96f432c`); and
the steps were committed straight to `develop` rather than through a `feature/tooling` merge. `main`
holds only the initial docs and license commits. Exit-criterion check from a fresh clone of
`develop` (Docker): `docker compose up --build -d` started `web` and `db`; `/health`, `/ready`, and
`/` returned 200; `npm run test:cov` passed 184 tests in 25 files with 100% coverage. On the host
(Node 26.13.1), `format:check`, `lint`, and `typecheck` passed. `ci.yml` is green on `develop`
(including the `app`/`gate` image builds and Playwright).

| #   | Commit message                                                          | Files                                                                                                                                                                                                                         |
| --- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `chore: :tada: initialize repository with project docs`                 | `README.md`, `MASTERPLAN.md`, `AGENTS.md`, `CLAUDE.md` (symlink), `.claude/settings.json` (agent permissions), `LICENSE` (AGPL-3.0), `.gitignore`, `.editorconfig`                                                            |
| 2   | `build: :sparkles: scaffold next.js app with typescript and tailwind`   | `package.json`, `package-lock.json`, `.nvmrc`, `.npmrc`, `tsconfig.json`, `next.config.ts` (base), `src/app/globals.css`, `src/app/favicon.ico`, `src/app/icon.svg`, `src/app/apple-icon.png`, `public/.gitkeep`              |
| 3   | `build: :art: add prettier configuration`                               | `.prettierrc.json`, `.prettierignore`                                                                                                                                                                                         |
| 4   | `build: :rotating_light: add eslint flat configuration`                 | `eslint.config.mjs`                                                                                                                                                                                                           |
| 5   | `test: :white_check_mark: set up vitest with testing library and msw`   | `vitest.config.mts`, `vitest.setup.ts`, `src/test/*`, `src/lib/cn.ts` + test                                                                                                                                                  |
| 6   | `build: :wrench: add husky hooks and lint-staged`                       | `.husky/pre-commit`, `.husky/commit-msg`, `.husky/pre-push` (from here on, every commit passes the hooks)                                                                                                                     |
| 7   | `feat(config): :closed_lock_with_key: validate environment with zod`    | `src/lib/env.ts` + test, `src/instrumentation.ts`, `src/instrumentation.node.ts`, `.env.example`                                                                                                                              |
| 8   | `feat(logging): :loud_sound: add structured logger with correlation id` | `src/lib/logger.ts`, `src/lib/correlation-id.ts` + tests                                                                                                                                                                      |
| 9   | `feat(security): :lock: add security headers and csp`                   | `src/lib/security-headers.ts` + test, `next.config.ts` (headers)                                                                                                                                                              |
| 10  | `feat(security): :lock: add in-memory rate limiter and domain errors`   | `src/lib/rate-limit.ts`, `src/lib/errors.ts` + tests                                                                                                                                                                          |
| 11  | `feat(ui): :sparkles: adopt origin ui design system`                    | `components.json` (`base-nova`), `src/app/globals.css` (Origin UI tokens), `src/lib/button-variants.ts`, `src/components/ui/*` (button, badge, card, field, input, label, separator, textarea) + tests, `src/hooks/*` + tests |
| 12  | `feat(ui): :dizzy: add framer-motion provider and motion primitives`    | `src/components/motion/*` (provider, reveal, count-up) + tests                                                                                                                                                                |
| 13  | `feat(app): :sparkles: add app shell with skip link and status pages`   | `src/config/site.ts`, `src/app/layout.tsx` (Space Grotesk), `page.tsx`, `error.tsx`, `not-found.tsx`, `src/components/layout/*` + tests                                                                                       |
| 14  | `feat(health): :stethoscope: add liveness and readiness probes`         | `src/lib/health.ts`, `src/app/health/`, `src/app/ready/`, `src/app/probes.test.ts`                                                                                                                                            |
| 15  | `test(e2e): :white_check_mark: set up playwright with axe`              | `playwright.config.ts`, `tests/e2e/*`                                                                                                                                                                                         |
| 16  | `build: :whale: add multi-stage dockerfile and compose`                 | `Dockerfile` (`base` → `deps` → `dev` → `builder` → `app`), `.dockerignore`, `docker-compose.yaml` (`web`)                                                                                                                    |
| 17  | `build: :lock: add nginx basic-auth gate`                               | `docker/nginx/*`, `Dockerfile` (`gate` stage), `docker-compose.yaml` (`gate` profile), `.env.example` (`BASIC_AUTH_*`)                                                                                                        |
| 18  | `build: :whale: add postgres service to docker compose`                 | `docker-compose.yaml` (`db`: PostgreSQL 18, volume, healthcheck), `.env.example` (`DATABASE_URL`)                                                                                                                             |
| 19  | `ci: :construction_worker: add ci workflow`                             | `.github/workflows/ci.yml`                                                                                                                                                                                                    |

- [x] Create the public repository `M-oliveda/shelfpix_web` with `main` and `develop`, and push both
      branches (owner action B3). Done: steps landed directly on `develop` with no `feature/tooling`
      merge (see the status note above).
- [x] Commits 1–19. Done: steps 16–18 are combined into `96f432c`, and the order differs.
- [x] Protect `main` and `develop` (PR required, `CI passed` status check). Done: repository
      rulesets "Protect main", "Protect develop", and "Protect release tags" (`v*`).
- [x] Green `ci.yml` on GitHub (run 52797227778 on `develop`, 2026-12-30).
- **Exit criterion:** clean clone → `docker compose up --build` starts app + DB; `/health` returns
  200; hooks run on commit; CI is green.

### Phase 2 — Data Layer

Status (2026-12-30): delivered on `feature/data-layer`. Prisma is pinned to **7.10.1** across
`prisma`, `@prisma/client`, and `@prisma/adapter-pg`: the CLI's 8.0.1 has no matching client or
adapter. Scoped npm `overrides` (`effect`, `mysql2`, `cross-spawn`) clear the advisories that the
Prisma CLI's dependencies brought into `npm audit --omit=dev`. `password.ts` (argon2id) moved here
from Phase 3 because the seed hashes the admin password. Added dependencies: `server-only` (required
by §6.1) and `tsx` (dev; runs the seed with the `@/*` aliases).

- [x] Prisma: `schema.prisma` (§6.3), enums, indexes, `snake_case` `@@map`; initial migration. Done:
      `20261230175334_init` plus `CHECK` constraints; idempotency via `payments.user_id`.
- [x] `/ready` checks the database connection (503 when unreachable) with tests. Done:
      `health.service.ts` (`SELECT 1` with a 2 s timeout, logs only the error name); verified live
      in Docker (200 → 503 with `db` stopped → 200).
- [x] `server/db.ts` (singleton) and repositories (user, session, product, order, payment). Done:
      plus `health.repository.ts`; payments use compare-and-set `transitionPaymentStatus`.
- [x] `prisma/seed.mts`: 8 English e-books with generated SVG covers (`public/covers/`), admin user
      from `ADMIN_EMAIL`/`ADMIN_PASSWORD` (≥ 12 characters, both or neither); `db:seed` script.
- [x] Integration testing infrastructure (test DB, cleanup between tests, factories). Done: Vitest
      `unit`/`integration` projects, `<db>_test` database guarded by name, `TRUNCATE` before each
      test, `src/test/factories.ts`; Postgres service in `ci.yml`.
- **Exit criterion:** `docker compose exec web npx prisma migrate deploy && npm run db:seed`
  succeeds on an empty database and is idempotent on repeat runs. Verified 2026-12-30 in Docker on a
  scratch database: two seed runs left 8 products with identical ids and prices and 1 admin.

### Phase 3 — Authentication

Status (2026-12-30): delivered on `feature/complete-phase-3`. Owner choices for this phase: screens
live at `/sign-in` and `/sign-up` with copy in `src/config/auth.ts` until `next-intl` moves them
under `[locale]` (Phase 4); the forms call the API through a small `fetch` client, and TanStack
Query arrives with polling in Phase 4/5; passwords need 12–128 characters; requests without `Origin`
fall back to `Sec-Fetch-Site` and are allowed when neither header is present (non-browser clients).
The shared HTTP layer (`src/server/http/`: route wrapper, error mapping, JSON body parsing, origin
check, auth rate limits) is in place for every later endpoint. No dependencies added. The light
`--destructive` token was darkened to red-700 because Origin UI's `#EF4444` fails WCAG AA for error
text (found by axe in the new e2e test).

- [x] `password.ts` (argon2id, done in Phase 2), `session.ts` (create, validate, revoke),
      `requireUser` and `requireRole("ADMIN")` guards, `Origin` check. Done: also `getCurrentUser()`
      for Server Components (behind `Suspense`, with `connection()` for Cache Components); 403 from
      `requireRole` is covered by integration tests until admin routes land in Phase 6.
- [x] Routes `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me` with rate limiting and
      tests (400/401/409/429). Done: route tests against real PostgreSQL also cover 403 (origin),
      413, 415, and 500; login checks against a dummy hash when the email is unknown, so timing does
      not reveal which emails exist.
- [x] Sign-up and sign-in screens (RHF + Zod), post-login redirect, user menu. Done: `?next=` is
      limited to same-site paths; header with account menu streams behind `Suspense` and falls back
      to signed-out if the database is unreachable; Playwright `tests/e2e/auth.spec.ts` (sign-up →
      sign-out → sign-in, redirect, errors, axe, 320 px) on desktop and mobile.
- **Verified 2026-12-30:** `test:cov` in Docker (60 files, 100% lines/branches/functions/
  statements); `format:check`, `lint`, `typecheck` on the host (Node 26.13.1); Playwright desktop
  - mobile (36 passed); `docker build --target app` answers `/health` 200; cURL against the Compose
    dev server for 201/409/200/401/403/204. Keyboard use is covered by the e2e focus tests; a manual
    keyboard pass is still open for the owner.
- **Exit criterion:** sign-up, sign-in, and sign-out work in the UI; protected routes return
  401/403.

### Phase 4 — Catalog, Cart, Orders, and i18n

Status (2026-12-30): delivered on `feature/complete-phase-4`. Owner choices for this phase: up to
**5 copies per book** (quantity outside 1–5 is a 422), **no toast library** (`sonner` skipped;
confirmations use inline `role="status"` messages). The `next-intl` wiring landed earlier in PR #5.
No dependencies added. Business-rule failures use a new `UnprocessableError` (422) whose `details`
carry ids only; the shared `parseQuery`/`parsePathParam` helpers validate query strings and path ids
(a malformed id is a 404). The cart persists in `localStorage` (`shelfpix-cart`, version 1) with
`skipHydration`, validates what it reads back, and syncs across tabs. CI now seeds the catalog
before Playwright.

- [x] `next-intl` (`[locale]` routes, `proxy.ts`, `messages/en.json` and `pt-BR.json`), locale
      switcher, key parity test. Done: in `49cc6b4` (PR #5).
- [x] Copy the further Origin UI components the screens need (e.g. dialog, select, table, sonner,
      skeleton) into `src/components/ui/` with their tests. Done: skeleton, empty, alert, pagination
      (+ the `shimmer` keyframes); Origin UI ships no tests for alert and pagination, so Shelfpix
      wrote them. `native-select` was skipped (32 px touch target); dialog, select, and table wait
      for Phases 5–6.
- [x] Layout: header, footer, _skip link_, "sandbox environment" banner. Done: primary nav (catalog,
      cart with item count), the banner inside the `banner` landmark, footer with source link.
- [x] Catalog (search, pagination) and e-book detail page (Server Components). Done: GET search form
      (works without JavaScript), previous/next pagination, `GET /products` and
      `GET /products/{slug}`.
- [x] Persisted Zustand cart; cart page.
- [x] `POST/GET /orders`, `GET /orders/{id}` with recalculated pricing and ownership checks;
      checkout screen. Done: checkout requires sign-in (`?next=/checkout`), sends only ids and
      quantities, offers to remove unavailable items on 422, and opens a minimal order page
      (`noindex`) that Phase 5 extends with Pix.
- **Verified 2026-12-30:** `test:cov` in Docker (all files pass; 99.5% lines, 99% branches);
  `format:check`, `lint`, `typecheck` on the host (Node 26.13.1); Playwright desktop + mobile (50
  passed) and Firefox + WebKit (48 passed, 2 WebKit keyboard-walk tests skipped as before),
  including the shop flow in both locales with axe and 320 px checks; `docker build --target app`
  answers `/health` 200; cURL against the Compose dev server for 200/201/400/401/403/404/422.
  Screens reviewed in screenshots at 320/768/1440 px; a manual keyboard pass is still open for the
  owner.
- **Exit criterion:** signed-in customer creates a `PENDING_PAYMENT` order through the UI in both
  locales.

### Phase 5 — Payment Integration

Status (2026-12-30): back-end merged in PR #7 (`feature/complete-phase-5`); order page on
`feature/order-payment-ui`. Owner choices for this phase: payment starts from an explicit **"Pay
with Pix"** button (a page load never creates a charge), and paid orders link every book to **one
static sample PDF** (`public/demo/shelfpix-sample.pdf`). No dependencies added. Order payloads now
type payment and event statuses and event sources as enums. Origin UI's `success` badge measured
2.35:1 on its tint, so the `PAID` order badge writes its text in the foreground colour (same
approach as the focus outline, §6.6). Playwright runs with `PAYMENT_GATEWAY=fake`.

- [x] `IPaymentGateway`, `JuntosSeFazClient` (timeout, retry, error mapping), and
      `FakePaymentGateway`; contract tests with MSW. Done: in `f3961d0` and `4f98842` (PR #7).
- [x] `state-machine.ts`, `status-map.ts` with tests for all transitions. Done: in `7b08028`.
- [x] `PaymentService`: idempotent creation, simulation, refund, events recorded in the same
      transaction. Done: in `644719a`, with integration tests against PostgreSQL.
- [x] Routes `POST /orders/{id}/payments`, `GET /payments/{id}`, `POST /payments/{id}/simulate`,
      `POST /payments/{id}/refund` with tests. Done: in `675f27b`.
- [x] Order page: Pix code with copy button, polled status (`role="status"`), sandbox panel, event
      timeline, retry after failure, demo download link once paid. Done: `OrderPayment` polls
      `GET /payments/{id}` every 3 s while `PENDING` (paused in hidden tabs) and refreshes the
      server-rendered badge when the order status moves; each click sends a fresh `Idempotency-Key`,
      and only a request without an answer is retried, with the same key. Admins see status and
      history without payment actions.
- [x] Validate the full flow against the real staging gateway using the owner's token. Done
      2026-12-30 in Compose (`PAYMENT_GATEWAY=juntos-se-faz`), driven through the UI: order A
      pending → approved → `PAID`; order B declined → `PAYMENT_FAILED` → retried with a new key →
      approved → `PAID`. Three charges with gateway ids (`payments_…`), two events each, six gateway
      calls, no gateway warnings in the logs.
- **Verified 2026-12-30:** `test:cov` in Docker (892 tests, 112 files; 99.4% statements, 98.0%
  branches, 99.1% functions, 99.7% lines); `format:check`, `lint`, `typecheck` on the host (Node
  26.13.1); Playwright on all six projects (156 passed, 4 WebKit keyboard-walk tests skipped as
  before), including the payment flows in both locales with axe (skipped on Firefox only, see
  `tests/e2e/browser-notes.ts`) and a 320 px check; `docker build --target app` answers `/health`
  200 and serves the sample PDF. Payment screens reviewed in screenshots at 320/768/1440 px in both
  locales; a manual keyboard pass is still open for the owner.
- **Exit criterion:** an order reaches both `PAID` and `PAYMENT_FAILED` via the UI against the real
  gateway. Met on 2026-12-30 (orders above).

### Phase 6 — Order History and Admin Area

Status (2026-12-31): delivered on `feature/complete-phase-6`. Owner choices for this phase:
**TanStack Table 9.3.8** (v9 API: `useTable`, `tableFeatures`, `table.FlexRender`; Origin UI's
`data-table` targets v8, so it was not copied), **UTC calendar days** for date filters, an in-page
"admins only" notice for customers (no experimental `forbidden()`), a throwaway e2e admin seeded in
CI, and a **native select** sized to 44 px for status filters (Origin UI's `native-select`). Added
dependency: `@tanstack/react-table` 9.3.8 (`npm audit --omit=dev` clean). A calendar-date `to` used
to mean 00:00 UTC and dropped the rest of that day; the shared `src/schemas/date-range.ts` now reads
it as the end of the day for both lists. Order references now use the **last** 8 characters of the
UUIDv7 id: the first 8 are a timestamp that orders placed together share.

- [x] "My orders" with status and date-range filters (URL state) and pagination. Done:
      `/[locale]/orders` (Server Component calling `listMyOrders`), a GET filter form that works
      without JavaScript and checks the range with the shared Zod schema when it can, hand-edited
      URLs fall back to every order with a notice, generic `ListPagination` shared with the catalog,
      and "My orders" in the account menu and on the order page.
- [x] `GET /admin/transactions` and admin screen with TanStack Table, filters (status, date range,
      email), and refund action. Done: route → `admin.service` → `listTransactions` (no Pix codes in
      the payload); `/[locale]/admin/transactions` with React Hook Form filters held in the URL,
      TanStack Query, loading/empty/error/success states, rows stacked as labelled cards below 1024
      px, and a confirmed refund (Origin UI `alert-dialog`) announced in a live region. Origin UI
      `table`, `alert-dialog`, and `native-select` copied with Shelfpix-written tests (Origin UI
      ships none).
- **Verified 2026-12-31:** `test:cov` in Docker (988 tests, 125 files; 99.46% statements, 97.49%
  branches, 99.23% functions, 99.74% lines); `format:check`, `lint`, `typecheck` on the host (Node
  26.13.1); Playwright on all six projects (211 passed, the 4 WebKit keyboard-walk tests skipped as
  before), including order history and admin flows in both locales with axe and 320 px checks (admin
  axe scans skipped on Firefox, `tests/e2e/browser-notes.ts`); `docker build --target app` answers
  `/health` 200. Both screens reviewed in screenshots at 320/768/1440 px in both locales; a manual
  keyboard pass is still open for the owner. OpenAPI registration of the new endpoint follows in
  Phase 7.
- **Exit criterion:** admin views and filters all transactions; regular customers receive 403. Met:
  `route.int.test.ts` and `tests/e2e/admin.spec.ts` (403 from the API, "admins only" notice on the
  screen).

### Phase 7 — OpenAPI, Swagger UI, and Webhook

Status (2026-12-31): delivered on `feature/complete-phase-7`. Owner choices for this phase:
**`swagger-ui-dist`** served from our own origin and wrapped in a Shelfpix component (not
`swagger-ui-react`), **`@apidevtools/swagger-parser`** to validate the document, `WEBHOOK_SECRET`
**required outside `local` only** (locally the webhook answers 503), a Stripe-style `t=…,v1=…`
signature with a 300 s window and `200 ignored` for events that cannot apply, axe scans that
**exclude only the Swagger UI subtree**, and a **`npm run webhook:sign`** helper. Added
dependencies: `@asteasolutions/zod-to-openapi` 9.3.0 and `swagger-ui-dist` 5.36.0; dev
`@apidevtools/swagger-parser` 13.1.1 and `openapi-types` 13.1.1 (`npm audit --omit=dev` clean).
zod-to-openapi's `extendZodWithOpenApi` patches a different Zod copy than the app's (its CJS build),
so components are named with Zod's own `.meta({ id })`, which it reads natively; `src/schemas`
stayed free of OpenAPI calls. `applyTransition` moved to `services/payment-transition.ts` so the
webhook can record its event and the status change in one transaction.

- [x] `zod-to-openapi` registry in English covering all endpoints, parameters, schemas, examples,
      status codes, cookie security scheme, and `Idempotency-Key` header; `GET /openapi.json`. Done:
      `src/openapi/` (one file per area), 17 operations including `/health`, `/ready` and the
      document itself; every error status lists its codes; examples are typed against the DTOs.
- [x] Swagger UI page at `/{locale}/api-docs` with "Try it out" (CSP updated); test validating the
      generated specification. Done: translated page with a footer link; no CSP change was needed
      (same-origin assets, `validatorUrl: null`, no violations observed). Swagger UI's own `<main>`
      elements become groups so the page keeps one main landmark. `document.test.ts` validates
      against OpenAPI 3.1 and checks that the document lists exactly the exported route handlers.
- [x] `POST /webhooks/juntos-se-faz`: HMAC verification, timestamp tolerance, deduplication, tests
      with signed payloads. Done: contract in §7; signature checked over the raw body before
      parsing; deduplication with `ON CONFLICT DO NOTHING` inside the status-change transaction
      (concurrent deliveries apply once); unit, service and route tests with signed payloads.
- **Verified 2026-12-31:** `test:cov` in Docker (1092 tests, 135 files; 99.42% statements, 97.4%
  branches, 99.29% functions, 99.77% lines); `format:check`, `lint`, `typecheck` on the host (Node
  26.13.1); Playwright on all six projects (241 passed, the 4 WebKit keyboard-walk tests skipped as
  before), including `api-docs.spec.ts` in both locales with axe and a 320 px check;
  `docker build --target app` answers `/health`, `/api/v1/openapi.json` and both `/api-docs` pages
  with 200. In the browser, Try it out ran `GET /products`, sign-up then `GET /auth/me`, and a
  webhook signed with `webhook:sign` (pasted under Authorize). A manual keyboard pass and a 768 px
  review of the page are still open for the owner.
- **Exit criterion:** every endpoint appears in Swagger UI and can be executed interactively. Met:
  the document test ties Swagger UI to the route handlers, and Playwright executes public and
  cookie-protected operations from it; the webhook runs from Swagger with a signature from
  `npm run webhook:sign`.

### Phase 8 — Testing to the Coverage Gate

Status (2026-12-31): delivered on `feature/complete-phase-8`, with the owner's scope cut to a
full-journey spec and a viewport matrix (no shared axe helper refactor, mid-flow locale test, or
extra keyboard walk). No new dependencies.

- [x] Coverage ≥ 80% in `test:cov`. Done: 1093 tests in 135 files; 99.42% statements, 97.4%
      branches, 99.29% functions, 99.77% lines. The `vitest.config.mts` exclusions are unchanged and
      each still carries its justification.
- [x] Playwright: approved purchase, declined purchase, admin flow, locale switching, zero axe
      violations (desktop and mobile). Done: `purchase.spec.ts` covers sign-up → search → cart →
      checkout → Pix → approve → `PAID` in "My orders", and the declined variant, entirely through
      the UI in both locales with axe scans; the admin flow (`admin.spec.ts`) and locale switching
      (`smoke.spec.ts`) were already covered.
- [ ] Manual keyboard navigation check and viewport verification at 320/768/1440 px.
  - Done: `viewports.spec.ts` opens every screen (catalog, book, cart, checkout, sign-in, sign-up,
    order list, order with a pending Pix payment, admin transactions, API docs, 404) at 320, 768 and
    1440 px in both locales: no sideways scroll, one level-1 heading, a skip link to `#main`. It
    found a second `h1` on `/api-docs` (Swagger UI's title), now `aria-level="2"` like its `<main>`
    elements (Chromium's accessibility tree confirms level 2).
  - Open: the manual keyboard pass and viewport review by the owner, including the `/api-docs`
    review left from Phase 7.
- **Verified 2026-12-31:** `test:cov` in Docker (figures above); `format:check`, `lint`, `typecheck`
  on the host (Node 26.13.1); Playwright on all five projects with the e2e admin (273 passed, 52
  skipped by design: the matrix outside `desktop` and the 4 WebKit keyboard walks);
  `docker build --target app` answers `/health` and `/en/api-docs` with 200.

### Phase 9 — Deployment

- [x] Neon: project with `develop` and `main` branches (owner action B4).
  - Done (2026-12-30, with the owner's approval): project `shelfpix` (`plain-haze-49000436`, Free
    plan, `aws-us-east-2`, PostgreSQL 18), database `shelfpix` owned by `shelfpix_owner`; default
    branch `main` (production) and its child `develop`. Pooled and direct connection strings were
    piped from `neon connection-string` into the GitHub Environment secrets without being printed.
- [x] GCP: `scripts/gcp-setup.sh develop` and `scripts/gcp-setup.sh production` (owner action B5).
  - Done (2026-12-30, run with the owner's approval): APIs enabled, `shelfpix-web-runtime` present
    with no project roles in both projects, `M-oliveda/shelfpix_web` bound to `cicd-deployer-dev`
    and `cicd-deployer-prod`; a second run reports no changes.
- [x] GitHub Environments (owner action B8).
  - Done (2026-12-30): `develop` (branch rule `develop`) and `production` (branch rule `main`) with
    `GCP_PROJECT_ID`, `GCP_REGION`, `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_SERVICE_ACCOUNT`.
  - Done (2026-12-30): every secret in §9 and Appendix A is set (names checked with
    `gh secret list`; values never displayed).
- [x] Deploy workflows (`develop` → develop, `main` → production) running `prisma migrate deploy`.
  - Done (2026-12-29): `build-push-deploy.yml`, `deploy-develop.yml`, `deploy-production.yml`,
    deploy jobs in `ci.yml`, `scripts/gcp-setup.sh` (D16–D19). Verified locally: `actionlint`,
    `shellcheck`, Prettier; `app` (production build args) and `gate` images build; the `app`
    container answers `/health`, `/ready`, and `/` with 200; the script's binding check matches an
    existing principal (read-only `gcloud`).
  - Done (2026-12-31): first green develop deploy after the Phase 6 merge (`/health` and `/ready`
    200, `/` 401 behind the gate).
  - Done (2026-12-31): fixed the develop image build, broken since Phase 7 made `WEBHOOK_SECRET`
    required outside `local`: `next build` validates the environment, so the Dockerfile's `builder`
    stage now sets a build-only placeholder (it never reaches the `app` image). The CI Docker job
    now builds the image as `production`, so this class of failure is caught on the pull request.
    Hosted databases are seeded by the deploy (§9, step 3); the owner chose pipeline seeding.
  - Done (2026-12-31): green develop deploy with these fixes (CI run on the PR #12 merge: every job,
    the develop deploy, and its smoke test passed).
  - Done (2026-12-31): `release/0.9.0` opened against `main` with the version bump; `0.x` releases
    are published as GitHub pre-releases (owner decision 2026-12-31).
  - Done (2026-12-31): first production deploy on the PR #13 merge (every job, the deploy, its smoke
    test, and the `v0.9.0` pre-release passed).
- [x] Custom domain `shelfpix.moliveda.dev`: re-run `gcp-setup.sh production` after the first
      production deploy and add the printed DNS records (owner action B9).
  - Done (2026-12-31): Cloud Run domain mapping created; `moliveda.dev` DNS is served by Cloudflare
    (not the Namecheap registrar), so the CNAME `shelfpix` → `ghs.googlehosted.com` was added there,
    DNS only (not proxied, so Google can issue the certificate). Certificate issued; `/health` and
    `/ready` return 200 on the custom domain.
- [x] Smoke test of published URLs (`/health`, end-to-end purchase flow). Production is built for
      `https://shelfpix.moliveda.dev`, so its purchase flow can only be tested there: the `run.app`
      URL rejects state-changing requests with `403` (`Origin` check, §10).

### Phase 10 — Final README and Submission

- [x] Complete `README.md` (all items from section 10 of the challenge brief), including AI usage
      and live links.
- [x] Merge `develop` → `main` via `release/1.0.0`, tag `v1.0.0`.
  - Done (2026-12-31): `release/1.0.0` cut from `main`, which already contains all of `develop` plus
    the 0.9.0 release commits, with the version bump; README live links and release notes updated.
  - Open: merge into `main` (deploy, `v1.0.0` tag and latest release) and into `develop`.
- [x] Final owner review; draft submission email (subject and fields from the brief, including any
      gateway charges if applicable).

## Appendix A — Environment Variables

| Variable                      | Required  | Default                                        | Description                                                         |
| ----------------------------- | --------- | ---------------------------------------------- | ------------------------------------------------------------------- |
| `APP_ENV`                     | yes       | `local`                                        | `local`, `develop`, or `production`                                 |
| `NEXT_PUBLIC_SITE_URL`        | yes       | `http://localhost:3000`                        | Canonical origin (also used for `Origin` header validation)         |
| `PORT`                        | no        | `3000`                                         | HTTP port                                                           |
| `LOG_LEVEL`                   | no        | `info`                                         | Winston log level                                                   |
| `DATABASE_URL`                | yes       | —                                              | PostgreSQL connection string (secret); Compose `web` points to `db` |
| `DIRECT_DATABASE_URL`         | CI only   | —                                              | Neon direct (non-pooled) URL for `prisma migrate deploy` (secret)   |
| `POSTGRES_USER`               | local     | `shelfpix`                                     | Compose `db` user (local only)                                      |
| `POSTGRES_PASSWORD`           | local     | `shelfpix`                                     | Compose `db` password (local only)                                  |
| `POSTGRES_DB`                 | local     | `shelfpix`                                     | Compose `db` database name                                          |
| `DB_PORT`                     | no        | `5432`                                         | Host port for `db`, bound to `127.0.0.1`                            |
| `PAYMENT_GATEWAY`             | no        | `juntos-se-faz`                                | `juntos-se-faz` or `fake` (e2e/offline testing)                     |
| `JSF_API_BASE_URL`            | no        | `https://www.juntosefaz.com.br/gateway/api/v1` | Gateway base URL                                                    |
| `JSF_API_TOKEN`               | yes¹      | —                                              | Gateway Bearer token (secret)                                       |
| `JSF_TIMEOUT_MS`              | no        | `8000`                                         | Timeout per gateway request (ms)                                    |
| `PAYMENTS_SIMULATION_ENABLED` | no        | `true`                                         | Enables the sandbox simulation panel and route                      |
| `WEBHOOK_SECRET`              | yes²      | —                                              | Webhook HMAC secret (secret)                                        |
| `SESSION_TTL_DAYS`            | no        | `7`                                            | Session lifetime in days                                            |
| `AUTH_RATE_LIMIT_MAX`         | no        | `10`                                           | Max attempts per window on `/auth/*`                                |
| `AUTH_RATE_LIMIT_WINDOW_MS`   | no        | `600000`                                       | Rate-limit window duration (ms)                                     |
| `ADMIN_EMAIL`                 | seed only | —                                              | Admin email created by the seed script                              |
| `ADMIN_PASSWORD`              | seed only | —                                              | Admin password created by the seed script (secret, ≥ 12 characters) |
| `BASIC_AUTH_USERNAME`         | gate only | —                                              | NGINX gate username (no `:`)                                        |
| `BASIC_AUTH_PASSWORD`         | gate only | —                                              | NGINX gate password (secret, ≤ 72 characters)                       |
| `GATE_PORT`                   | no        | `8080`                                         | Host port of the local gate (`--profile gate`)                      |

¹ Required when `PAYMENT_GATEWAY=juntos-se-faz`. ² Required in `develop` and `production` (at least
32 characters); locally the app boots without it and the webhook answers
`503 WEBHOOK_NOT_CONFIGURED`.

Hosted environments get `APP_ENV` and `NEXT_PUBLIC_SITE_URL` from the deploy workflow, and
`DATABASE_URL`, `JSF_API_TOKEN`, and `WEBHOOK_SECRET` from GitHub Environment secrets (D17); unset
secrets are not passed. The basic-auth gate on `develop` reads `BASIC_AUTH_USERNAME` and
`BASIC_AUTH_PASSWORD` from the same environment. The deploy's seed step also reads the optional
`ADMIN_EMAIL` and `ADMIN_PASSWORD` Environment secrets; without them it seeds only the catalog.
Deployment-only settings (§9):

| Name                             | Where                       | Description                                                     |
| -------------------------------- | --------------------------- | --------------------------------------------------------------- |
| `GCP_PROJECT_ID`                 | GitHub Environment variable | `moliveda-gcloudprojects-dev` or `moliveda-gcloudprojects-prod` |
| `GCP_REGION`                     | GitHub Environment variable | `us-central1`                                                   |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | GitHub Environment variable | Full resource name of `github-provider` in that project         |
| `GCP_SERVICE_ACCOUNT`            | GitHub Environment variable | `cicd-deployer-<dev\|prod>@…` email                             |
| `DOCKERHUB_USERNAME`             | Repository secret           | Docker Hub user that pushes the images (`moliveda`)             |
| `DOCKERHUB_TOKEN`                | Repository secret           | Docker Hub access token (read/write)                            |

## Appendix B — Owner Actions

Items that only the owner can perform; agents remind the owner but never execute them alone.

| #   | Action                                                                                                                  | Needed for |
| --- | ----------------------------------------------------------------------------------------------------------------------- | ---------- |
| B1  | Review and approve `MASTERPLAN.md`, `README.md`, and `AGENTS.md`                                                        | Phase 1    |
| B2  | Create an account at `juntosefaz.com.br/gateway/conta`, activate it, add the token to `.env`, and note any charge       | Phase 5    |
| B3  | Authorize creation of the public GitHub repository and every push                                                       | Phase 1    |
| B4  | Create the Neon account and database project                                                                            | Phase 9    |
| B5  | Run `scripts/gcp-setup.sh develop` and `scripts/gcp-setup.sh production` (billing-enabled projects)                     | Phase 9    |
| B7  | Create a Docker Hub access token (read/write) and add `DOCKERHUB_USERNAME`/`DOCKERHUB_TOKEN` as repository secrets      | Phase 9    |
| B8  | Create GitHub Environments `develop` and `production` with branch rules, variables, and secrets (§9, Appendix A)        | Phase 9    |
| B9  | After the first production deploy, re-run `gcp-setup.sh production` and add the DNS records for `shelfpix.moliveda.dev` | Phase 9    |
| B6  | Final README review and sending the submission email                                                                    | Phase 10   |
