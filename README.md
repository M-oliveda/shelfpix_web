# Shelfpix — E-Book Storefront with Pix (Juntos se Faz · Full Stack Internship Challenge)

**Shelfpix** is a full stack web application where users browse a catalog of e-books and PDF guides,
place an order, pay with **Pix** through the **Juntos Se Faz** test payment gateway, and track
payment status in real time. Both the front-end and API live inside a single **Next.js** app, data
is persisted in **PostgreSQL**, and the REST API is documented with **Swagger/OpenAPI**. The project
uses **English as its default language** across documentation, API specs, seed data, and UI, while
providing full **Brazilian Portuguese (`pt-BR`)** support in the interface (see
[Why English Is the Default Language](#why-english-is-the-default-language)).

Built as the technical challenge for the **Juntos se Faz Full Stack Internship** hiring process. The
goal is to demonstrate UI engineering, REST API design, relational data persistence, external
payment gateway integration, code organization, security, and error handling.

> **Sandbox Environment.** All payments use the Juntos Se Faz staging environment: no real money is
> charged and the displayed Pix code is not payable. Use the "Sandbox" panel on the order page to
> approve, decline, expire, or cancel a payment.

| Item                           | Link                                                |
| ------------------------------ | --------------------------------------------------- |
| Hosted application             | <https://shelfpix.moliveda.dev>                     |
| Hosted API                     | <https://shelfpix.moliveda.dev/api/v1>              |
| Swagger UI (hosted)            | <https://shelfpix.moliveda.dev/en/api-docs>         |
| OpenAPI specification (hosted) | <https://shelfpix.moliveda.dev/api/v1/openapi.json> |
| Swagger UI (local)             | `http://localhost:3000/en/api-docs`                 |
| OpenAPI specification (local)  | `http://localhost:3000/api/v1/openapi.json`         |
| Project blueprint              | [`MASTERPLAN.md`](./MASTERPLAN.md)                  |
| AI agent instructions          | [`AGENTS.md`](./AGENTS.md)                          |

## Table of Contents

- [Shelfpix — E-Book Storefront with Pix (Juntos se Faz · Full Stack Internship Challenge)](#shelfpix--e-book-storefront-with-pix-juntos-se-faz--full-stack-internship-challenge)
  - [Table of Contents](#table-of-contents)
  - [Features](#features)
  - [Tech Stack](#tech-stack)
  - [Architecture](#architecture)
  - [Project Structure](#project-structure)
  - [Running Locally](#running-locally)
    - [Prerequisites](#prerequisites)
    - [With Docker (Recommended)](#with-docker-recommended)
    - [Without Docker](#without-docker)
  - [Docker Operations](#docker-operations)
    - [1. Local Development (Hot Reload)](#1-local-development-hot-reload)
    - [2. Running Commands Inside the Container](#2-running-commands-inside-the-container)
    - [3. Hosted Environments](#3-hosted-environments)
  - [Database](#database)
  - [Environment Variables](#environment-variables)
  - [Payment Gateway and Flow](#payment-gateway-and-flow)
    - [Obtaining the Gateway Token](#obtaining-the-gateway-token)
    - [Front-End and Back-End Flow](#front-end-and-back-end-flow)
    - [Payment States](#payment-states)
    - [Why Our Database Is the Source of Truth](#why-our-database-is-the-source-of-truth)
  - [API Documentation (Swagger UI)](#api-documentation-swagger-ui)
    - [Testing the API via Swagger UI](#testing-the-api-via-swagger-ui)
    - [Webhook](#webhook)
    - [cURL Example](#curl-example)
  - [Testing](#testing)
  - [Scripts](#scripts)
  - [Environments and Deployment](#environments-and-deployment)
  - [Security](#security)
  - [Decisions and Known Limitations](#decisions-and-known-limitations)
    - [Why Next.js Instead of a Separate Express API](#why-nextjs-instead-of-a-separate-express-api)
    - [Design System: Origin UI](#design-system-origin-ui)
    - [Why English Is the Default Language](#why-english-is-the-default-language)
  - [Use of Artificial Intelligence](#use-of-artificial-intelligence)
    - [How I Approach AI-Assisted Development](#how-i-approach-ai-assisted-development)
    - [Tools and Stages](#tools-and-stages)
    - [Features or Snippets Developed with AI Assistance](#features-or-snippets-developed-with-ai-assistance)
    - [How Code Was Reviewed, Validated, and Tested](#how-code-was-reviewed-validated-and-tested)
  - [Git and Commits](#git-and-commits)
  - [License](#license)

## Features

- E-book catalog with search and product detail page.
- Shopping cart persisted in the browser.
- Customer sign-up, sign-in, and sign-out with secure cookie-based sessions.
- Order creation with server-side price recalculation.
- **Pix** payment via the Juntos Se Faz gateway (sandbox) with **idempotency**, a payment state
  machine, and an audit event timeline.
- Real-time payment status polling and an interactive simulation panel (approve, decline, expire,
  cancel).
- Order history (**My orders**) with status and date-range filters kept in the URL, and pagination.
- Admin area (**Transactions**) listing every payment attempt with filters (status, date range,
  customer email) and a confirmed refund action.
- Bilingual UI (`en` default / `pt-BR`), responsive and accessible.
- Versioned REST API (`/api/v1`) documented with OpenAPI 3.1 and Swagger UI.

_Screenshots: to be added in Phase 10._

## Tech Stack

| Layer             | Technologies                                                                                             |
| ----------------- | -------------------------------------------------------------------------------------------------------- |
| Runtime           | Node.js 26, npm                                                                                          |
| Framework         | Next.js 16 (App Router, route handlers), React 19, TypeScript                                            |
| UI                | Tailwind CSS v4, **Origin UI** design system (shadcn/ui `base-nova` on `@base-ui/react`), `lucide-react` |
| Forms & data      | React Hook Form, Zod, TanStack Query, TanStack Table, Zustand                                            |
| i18n              | `next-intl` (`en` default and `pt-BR`)                                                                   |
| Database          | PostgreSQL 18, Prisma ORM + Prisma Migrate                                                               |
| Authentication    | Custom sessions with argon2id password hashing and `httpOnly` cookies                                    |
| API documentation | OpenAPI 3.1 generated from Zod schemas (`@asteasolutions/zod-to-openapi`) + Swagger UI                   |
| Logging           | `winston` (structured JSON with _correlation ID_)                                                        |
| Code quality      | ESLint, Prettier, Husky, lint-staged                                                                     |
| Testing           | Vitest, React Testing Library, MSW, Playwright, axe                                                      |
| Motion            | `framer-motion` (respects `prefers-reduced-motion`)                                                      |
| Infrastructure    | Docker, Docker Compose, NGINX basic-auth gate, GitHub Actions, Google Cloud Run, Neon Postgres           |

## Architecture

A single Next.js application with responsibilities separated into clear server layers:

```mermaid
flowchart LR
    UI["UI<br/>(Server & Client Components)"] -->|"JSON + cookie"| API["Route handlers<br/>/api/v1"]
    API --> SVC["Services<br/>(business rules)"]
    SVC --> REPO["Repositories<br/>(Prisma)"] --> DB[("PostgreSQL")]
    SVC --> GW["IPaymentGateway"] -->|"HTTPS + Bearer"| JSF["Juntos Se Faz<br/>(staging)"]
```

- **Route handlers** validate inputs (Zod), authenticate/authorize requests, and map domain errors
  to HTTP status codes.
- **Services** own business rules: server-side pricing, state machine, idempotency, and database
  transactions.
- **Repositories** are the sole point of database access via Prisma.
- **`IPaymentGateway`** isolates the external provider; tests substitute a _fake_ implementation.
- **Zod schemas** are shared across forms, route handlers, and the OpenAPI specification.

Why the API lives inside Next.js instead of a separate Express service:
[Why Next.js Instead of a Separate Express API](#why-nextjs-instead-of-a-separate-express-api).

Full details, entity-relationship diagram, and state machine:
[`MASTERPLAN.md` §6](./MASTERPLAN.md#6-architecture).

## Project Structure

```text
prisma/            schema, migrations, and seed script
messages/          UI translations (en.json, pt-BR.json)
src/app/[locale]/  pages (catalog, cart, checkout, orders, admin, api-docs)
src/app/api/v1/    API route handlers
src/server/        services, repositories, payment gateway, auth, HTTP utilities
src/schemas/       shared Zod schemas
src/openapi/       OpenAPI document generation
src/components/    UI components
src/stores/        client state (shopping cart)
src/hooks/         reusable React hooks (focus trap, scroll lock)
src/config/        locale-independent constants (brand name, theme colour, source URL)
.claude/           Claude Code permissions (allow / ask / deny)
components.json    shadcn/ui config for Origin UI (base-nova)
src/lib/           env, logger, security headers, money formatting
tests/e2e/         Playwright end-to-end tests
```

_Full updated directory tree: to be filled in Phase 10._

## Running Locally

### Prerequisites

- **Docker** and **Docker Compose** (recommended), or
- **Node.js 26** (`nvm use`) and an accessible **PostgreSQL 18** instance.
- A **Juntos Se Faz gateway token** (see
  [Obtaining the Gateway Token](#obtaining-the-gateway-token)). Without a token, you can still run
  locally with `PAYMENT_GATEWAY=fake`.

### With Docker (Recommended)

_Confirmed in Phase 2: the commands below take an empty database to a seeded one, and the seed can
be re-run safely._

```bash
git clone https://github.com/M-oliveda/shelfpix_web.git
cd shelfpix_web
cp .env.example .env                                  # fill in JSF_API_TOKEN and ADMIN_*
docker compose up --build -d                          # app + PostgreSQL
docker compose exec web npx prisma migrate deploy     # create database tables
docker compose exec web npm run db:seed               # sample e-books + admin user
```

Open `http://localhost:3000`. Quick checks: `curl -i http://localhost:3000/health` (liveness) and
`curl -i http://localhost:3000/ready` (200 once PostgreSQL answers, 503 otherwise).

### Without Docker

_`npm ci` generates the Prisma Client (`postinstall`). Prisma 7 does not read `.env` itself, so
`prisma.config.ts` loads it for the CLI (variables already set take precedence)._

```bash
nvm use
npm ci
cp .env.example .env                                  # point DATABASE_URL to your PostgreSQL instance
npx prisma migrate deploy
npm run db:seed
npm run dev
```

## Docker Operations

### 1. Local Development (Hot Reload)

`docker-compose.yaml` is used **only for local development**: the `web` service (Next.js with _bind
mounts_ and hot reload on port `3000`) and the `db` service (PostgreSQL with a persistent volume).

- **Start (foreground):** `docker compose up --build`
- **Start (detached):** `docker compose up -d`
- **Restart a service:** `docker compose restart web`
- **Stop everything:** `docker compose down` (use `down -v` to also remove the database volume)
- **Password gate (optional):** set `BASIC_AUTH_USERNAME` and `BASIC_AUTH_PASSWORD` in `.env`, then
  `docker compose --profile gate up --build` and open `http://localhost:8080`. This is the same
  NGINX basic-auth gate that protects the hosted `develop` environment; `/health` and `/ready` stay
  open.
- **Follow logs:** `docker compose logs -f web`

### 2. Running Commands Inside the Container

```bash
docker compose exec web npx prisma migrate deploy   # apply migrations
docker compose exec web npm run db:seed             # seed sample data
docker compose exec web npm test                    # run tests
docker compose exec web sh                          # interactive shell (Alpine image)
```

### 3. Hosted Environments

Hosted environments run on **Google Cloud Run** backed by **Neon Postgres**, without Docker Compose.
The images are built by GitHub Actions and published on Docker Hub (`moliveda/shelfpix-web`,
`moliveda/shelfpix-web-gate`). See [Environments and Deployment](#environments-and-deployment).

## Database

- Local database: the Compose `db` service (**PostgreSQL 18.7**, `postgres:18.7-alpine3.25`) with a
  persistent `db-data` volume and a `pg_isready` healthcheck; `web` waits for it to be healthy. It
  is bound to `127.0.0.1:5432` so host tools (Prisma Studio, tests) can connect using the
  `DATABASE_URL` from `.env.example`.
- PostgreSQL with schema managed by **Prisma Migrate** (`prisma/migrations`, version-controlled).
- Tables: `users`, `sessions`, `products`, `orders`, `order_items`, `payments`, `payment_events`,
  `webhook_events`. All monetary values are stored in **integer cents**.
- Entity-relationship diagram: [`MASTERPLAN.md` §6.3](./MASTERPLAN.md#63-data-model).
- **Prisma ORM 7** with the `pg` driver adapter (`@prisma/adapter-pg`). The client is generated into
  `src/generated/prisma` (git-ignored) by `npm ci`, by the Docker build, and when the `web`
  container starts. Configuration lives in `prisma.config.ts`.
- Constraints Prisma's schema language cannot express (positive prices, totals, quantities, and
  amounts) are `CHECK` constraints in the initial migration.
- Payment idempotency keys are unique **per user**: `payments.user_id` is copied from the order so
  `(user_id, idempotency_key)` can be a plain unique index.

Run these inside the container (`docker compose exec web …`):

| Task                   | Command                                 |
| ---------------------- | --------------------------------------- |
| Apply migrations       | `npm run db:deploy`                     |
| Create migration (dev) | `npm run db:migrate -- --name <change>` |
| Seed sample data       | `npm run db:seed`                       |
| Regenerate the client  | `npm run db:generate`                   |
| Open Prisma Studio     | `npm run db:studio` (from the host)     |

**Seed.** `npm run db:seed` upserts 8 sample e-books (English titles, fictional authors, generated
SVG covers in `public/covers/`) and, when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set, an `ADMIN`
account with that email and password. There are no default admin credentials: you choose them in
`.env`. The password must be at least 12 characters; if only one of the two variables is set, or a
value is invalid, the seed stops and names the variable. With neither set, it seeds the catalog and
skips the admin with a warning. Re-running the seed is safe: products are matched by slug, and the
admin by email (a changed `ADMIN_PASSWORD` takes effect on the next run).

## Environment Variables

Copy `.env.example` to `.env`. The `.env` file is **never** committed, and no secret is ever exposed
to the browser (no secret variable uses the `NEXT_PUBLIC_` prefix). Variables are validated with Zod
at startup; if any required variable is missing, the app fails fast and reports **which** key is
missing (never its value).

| Variable                      | Required | Default                                        | Description                                                 |
| ----------------------------- | -------- | ---------------------------------------------- | ----------------------------------------------------------- |
| `APP_ENV`                     | yes      | `local`                                        | `local`, `develop`, or `production`                         |
| `NEXT_PUBLIC_SITE_URL`        | yes      | `http://localhost:3000`                        | Public canonical origin of the app                          |
| `PORT`                        | no       | `3000`                                         | HTTP port                                                   |
| `LOG_LEVEL`                   | no       | `info`                                         | Log level                                                   |
| `DATABASE_URL`                | yes      | —                                              | PostgreSQL connection string (Compose overrides it to `db`) |
| `DIRECT_DATABASE_URL`         | CI       | —                                              | Neon direct (non-pooled) URL used for migrations            |
| `POSTGRES_USER`               | local    | `shelfpix`                                     | Local Compose database user                                 |
| `POSTGRES_PASSWORD`           | local    | `shelfpix`                                     | Local Compose database password                             |
| `POSTGRES_DB`                 | local    | `shelfpix`                                     | Local Compose database name                                 |
| `DB_PORT`                     | no       | `5432`                                         | Host port for the database (`127.0.0.1`)                    |
| `PAYMENT_GATEWAY`             | no       | `juntos-se-faz`                                | `juntos-se-faz` or `fake`                                   |
| `JSF_API_BASE_URL`            | no       | `https://www.juntosefaz.com.br/gateway/api/v1` | Gateway base URL                                            |
| `JSF_API_TOKEN`               | yes\*    | —                                              | Gateway Bearer token                                        |
| `JSF_TIMEOUT_MS`              | no       | `8000`                                         | Timeout for gateway requests (ms)                           |
| `PAYMENTS_SIMULATION_ENABLED` | no       | `true`                                         | Enables the sandbox simulation panel                        |
| `WEBHOOK_SECRET`              | yes†     | —                                              | Webhook HMAC signing secret (32+ characters)                |
| `SESSION_TTL_DAYS`            | no       | `7`                                            | Session lifetime in days                                    |
| `AUTH_RATE_LIMIT_MAX`         | no       | `10`                                           | Login/sign-up attempts per window                           |
| `AUTH_RATE_LIMIT_WINDOW_MS`   | no       | `600000`                                       | Rate-limit window duration (ms)                             |
| `ADMIN_EMAIL`                 | seed     | —                                              | Admin email created by the seed script                      |
| `ADMIN_PASSWORD`              | seed     | —                                              | Admin password (min. 12 characters)                         |
| `BASIC_AUTH_USERNAME`         | gate     | —                                              | NGINX gate username                                         |
| `BASIC_AUTH_PASSWORD`         | gate     | —                                              | NGINX gate password (max. 72 chars)                         |
| `GATE_PORT`                   | no       | `8080`                                         | Host port of the local gate                                 |

\* Required when `PAYMENT_GATEWAY=juntos-se-faz`. † Required in `develop` and `production`; locally
the app boots without it and the webhook answers `503 WEBHOOK_NOT_CONFIGURED`. Generate one with
`openssl rand -hex 32`.

## Payment Gateway and Flow

**Selected gateway: Juntos Se Faz — test environment (staging).**

### Obtaining the Gateway Token

1. Create an account at `https://www.juntosefaz.com.br/gateway/conta?tab=cadastro`.
2. After account activation, copy the staging Bearer token.
3. Set `JSF_API_TOKEN` in your `.env` file.

_Cost: to be updated (no charges incurred so far)._

### Front-End and Back-End Flow

1. The customer checks out the cart; the UI sends `POST /api/v1/orders`. The server **recalculates
   all prices** from the database and creates a `PENDING_PAYMENT` order.
2. On the order page the customer chooses **Pay with Pix**: the UI calls
   `POST /api/v1/orders/{id}/payments` with a fresh **`Idempotency-Key`** (a UUID per click; a
   request that never got an answer is retried once with the same key). The back-end calls
   `POST /payments` on the gateway (amount, `BRL`, order reference, `pix` method), persists the
   `PENDING` payment, and returns the Pix code.
3. The order page shows the Pix code with a **copy button** and polls `GET /api/v1/payments/{id}`
   every 3 seconds (paused while the tab is hidden) until a final status. Each change is announced
   in a `role="status"` region, and an **event timeline** lists every attempt's status changes.
4. In the **Sandbox** panel, the customer approves, declines, expires, or cancels the payment. The
   back-end validates the transition through the state machine, triggers the matching gateway action
   (`/payments/{id}/approve`, `/decline`…), and updates the payment, order, and audit log **in a
   single transaction**. A declined, failed, or expired payment offers **Try again** with a new Pix
   code; a paid order shows a **demo download** link per book (every link serves the same sample
   PDF, `public/demo/shelfpix-sample.pdf`, since real file delivery is out of scope).
5. Customers follow their orders under **My orders** (`/orders`), filtered by status and date range
   (the filters live in the URL, so a link or a reload keeps them).
6. An administrator opens **Transactions** (`/admin/transactions`): every payment attempt across all
   customers, filtered by payment status, date range, and part of the customer's email. **Refund**
   on an approved payment asks for confirmation, calls `POST /api/v1/payments/{id}/refund`, and
   moves the payment and its order to `REFUNDED`. Customers who open the screen see an "admins only"
   notice, and the API answers them with `403`.

```mermaid
sequenceDiagram
    actor C as Customer
    participant UI as UI
    participant API as API /api/v1
    participant DB as PostgreSQL
    participant GW as Juntos Se Faz
    C->>UI: Checks out cart
    UI->>API: POST /orders
    API->>DB: creates order (DB prices)
    UI->>API: POST /orders/{id}/payments + Idempotency-Key
    API->>GW: POST /payments (pix)
    GW-->>API: 201 pending + pix_code
    API->>DB: saves PENDING payment
    API-->>UI: Pix code
    loop until terminal status
        UI->>API: GET /payments/{id}
    end
    C->>UI: Approve (sandbox)
    UI->>API: POST /payments/{id}/simulate
    API->>GW: POST /payments/{id}/approve
    API->>DB: APPROVED + order PAID
    API-->>UI: payment approved
```

### Payment States

| Status      | Meaning            | Order status      |
| ----------- | ------------------ | ----------------- |
| `PENDING`   | Awaiting payment   | `PENDING_PAYMENT` |
| `APPROVED`  | Paid               | `PAID`            |
| `DECLINED`  | Declined           | `PAYMENT_FAILED`  |
| `FAILED`    | Processing error   | `PAYMENT_FAILED`  |
| `EXPIRED`   | Pix window expired | `PAYMENT_FAILED`  |
| `CANCELLED` | Cancelled          | `CANCELLED`       |
| `REFUNDED`  | Refunded           | `REFUNDED`        |

### Why Our Database Is the Source of Truth

The Juntos Se Faz staging environment is a **stateless simulator**: it does not persist payments,
`GET /payments/:id` does not return historical status, actions do not check previous state, and
neither webhooks nor idempotency are provided. Because of this, Shelfpix persists payment state in
PostgreSQL, validates transitions before calling the gateway, and enforces idempotency locally. The
webhook receiver (`POST /api/v1/webhooks/juntos-se-faz`, with HMAC verification and deduplication)
is built and tested so the app is ready when the gateway emits real webhook events.

## API Documentation (Swagger UI)

- **Swagger UI:** `http://localhost:3000/en/api-docs` (or `/pt-BR/api-docs`)
- **OpenAPI 3.1 (JSON):** `http://localhost:3000/api/v1/openapi.json`

The specification is generated in English (`src/openapi/`) from the same Zod schemas that validate
incoming requests, and covers every endpoint: parameters, schemas, request and response examples,
every status code with its error codes, the `session` cookie scheme, the required `Idempotency-Key`
header, and the webhook signature scheme. A test validates it against the OpenAPI 3.1 rules and
checks that it lists exactly the routes the handlers implement, so a new endpoint cannot ship
undocumented. Swagger UI is served from our own origin (`swagger-ui-dist`, loaded only on that
page), so the Content Security Policy did not need to change; the page around it is translated,
while the reference itself is English, like the API.

### Testing the API via Swagger UI

1. Open Swagger UI (also linked in the footer of every page).
2. Execute `POST /api/v1/auth/register` (or `/auth/login` with the seeded admin) with **Try it
   out**. The response sets the `session` cookie, and the browser sends it with every later request:
   there is nothing to fill in under **Authorize** for these routes.
3. Continue with `GET /products` → `POST /orders` → `POST /orders/{id}/payments` (any 8–128
   character `Idempotency-Key`, for example a UUID) → `POST /payments/{id}/simulate` →
   `GET /payments/{id}`. Admin routes need the admin session.
4. For the webhook, see [Webhook](#webhook) below.

### Webhook

`POST /api/v1/webhooks/juntos-se-faz` receives payment status changes. The Juntos Se Faz sandbox
sends no webhooks today, so the receiver follows Shelfpix's own documented contract and is ready for
when it does:

- **Signature:** `X-Webhook-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">`,
  keyed with `WEBHOOK_SECRET`, compared in constant time over the raw bytes received. `t` must be
  within 5 minutes of the server clock (replay window). Several `v1` values may be sent while a
  secret is rotated.
- **Body:**
  `{ "eventId", "type": "payment.status_changed", "data": { "paymentId": "<gateway id>", "status": "approved" | … }, "occurredAt" }`.
- **Processing:** one transaction records `eventId` in `webhook_events` (deduplication) and moves
  the payment, its order and its audit trail (event source `WEBHOOK`) through the same state machine
  as every other change. Answers: `200` with `outcome` `applied`, `duplicate` (already processed) or
  `ignored` (unknown gateway payment, status already current, or a forbidden transition; logged as a
  warning); `400` invalid JSON or event (checked only after the signature); `401`
  `WEBHOOK_SIGNATURE_INVALID`; `409` when the payment changed at the same moment (retry); `413`,
  `415`; `503` `WEBHOOK_NOT_CONFIGURED` when no secret is set.

To send a signed event by hand, print a ready-made cURL command (the secret itself is never shown):

```bash
# <gateway payment id> is the payment's provider id (payments_…), not Shelfpix's id
docker compose exec web npm run webhook:sign -- <gateway payment id> approved
```

In Swagger UI, paste the printed signature under **Authorize → webhookSignature** and the printed
body, unchanged, as the request body; the signature is valid for 5 minutes.

### cURL Example

Authentication (Phase 3). The session lives in an `httpOnly` cookie, so keep a cookie jar between
calls. cURL sends no `Origin` header, which the CSRF check allows for non-browser clients
([Security](#security)).

```bash
# Create an account (201) and store the session cookie
curl -i -c cookies.txt -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Ada Lovelace","email":"ada@example.com","password":"correct horse battery"}'

# Sign in (200) · current user (200) · sign out (204)
curl -i -c cookies.txt -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"ada@example.com","password":"correct horse battery"}'
curl -i -b cookies.txt http://localhost:3000/api/v1/auth/me
curl -i -b cookies.txt -X POST http://localhost:3000/api/v1/auth/logout
```

Catalog and orders (Phase 4). Prices are integer cents (BRL). An order takes only product ids and
quantities (1–5 copies per book): the server reads every price from the database, so a price sent by
the client is ignored.

```bash
# Catalog: search by title or author, paginated (200) · one product (200, or 404)
curl -s "http://localhost:3000/api/v1/products?q=pix&page=1&pageSize=12"
curl -s http://localhost:3000/api/v1/products/pix-in-practice

# Create a PENDING_PAYMENT order from cart lines (201) — sign in first (cookies.txt)
curl -i -b cookies.txt -X POST http://localhost:3000/api/v1/orders \
  -H "Content-Type: application/json" \
  -d '{"items":[{"productId":"<product id>","quantity":2}]}'

# My orders, filtered and paginated (200) · one order with items and payments (200)
curl -s -b cookies.txt "http://localhost:3000/api/v1/orders?status=PENDING_PAYMENT&from=2026-12-01"
curl -s -b cookies.txt http://localhost:3000/api/v1/orders/<order id>
```

Pix payments (Phase 5). Only the order's owner starts or simulates a payment; refunds are for
admins. Repeating a request with the same `Idempotency-Key` returns the same payment (`200`).

```bash
# Start a Pix payment for an order (201; 200 when the key is repeated)
curl -i -b cookies.txt -X POST http://localhost:3000/api/v1/orders/<order id>/payments \
  -H "Idempotency-Key: $(uuidgen)"

# Current status, from our database (200) · sandbox outcome: approve | decline | expire | cancel
curl -s -b cookies.txt http://localhost:3000/api/v1/payments/<payment id>
curl -i -b cookies.txt -X POST http://localhost:3000/api/v1/payments/<payment id>/simulate \
  -H "Content-Type: application/json" -d '{"outcome":"approve"}'

# Refund an approved payment (admin session only)
curl -i -b admin-cookies.txt -X POST http://localhost:3000/api/v1/payments/<payment id>/refund
```

Admin area (Phase 6). Sign in with the seeded admin (`ADMIN_EMAIL`/`ADMIN_PASSWORD`) into its own
cookie jar; customers get `403`.

```bash
curl -i -c admin-cookies.txt -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" -d '{"email":"<ADMIN_EMAIL>","password":"<ADMIN_PASSWORD>"}'

# Every payment attempt (200): status, from/to (UTC calendar dates, both days included),
# part of the customer's email (case-insensitive), page and pageSize (max. 100)
curl -s -b admin-cookies.txt \
  "http://localhost:3000/api/v1/admin/transactions?status=APPROVED&from=2026-12-01&to=2026-12-31&email=ana"
```

Errors use one format, `{ "error": { "code", "message", "details?", "correlationId" } }`: `400`
(`VALIDATION_FAILED` with `details.fieldErrors`, `INVALID_JSON`, a missing or malformed
`Idempotency-Key`), `401` (`UNAUTHENTICATED`, `INVALID_CREDENTIALS`), `403` (`ORIGIN_NOT_ALLOWED`,
`FORBIDDEN` for another customer's order or payment, or a customer on an admin route), `404`
(`PRODUCT_NOT_FOUND`, `ORDER_NOT_FOUND`, `PAYMENT_NOT_FOUND`, `SIMULATION_DISABLED`), `409`
(`EMAIL_TAKEN`, `ORDER_ALREADY_PAID`, `ORDER_NOT_PAYABLE`, `PAYMENT_IN_PROGRESS`,
`PAYMENT_NOT_READY`, `IDEMPOTENCY_KEY_REUSED`, `PAYMENT_INVALID_TRANSITION` with
`details.from`/`details.to`), `413`, `415`, `422` (`ORDER_EMPTY`, `ORDER_INVALID_QUANTITY`,
`PRODUCT_UNAVAILABLE` with `details.productIds`), `429` (`RATE_LIMITED` with `Retry-After`), `502`
(`GATEWAY_ERROR`), and `503` (`GATEWAY_UNAVAILABLE`, `GATEWAY_NOT_CONFIGURED`). Swagger UI lists the
codes each endpoint can return. The webhook adds `WEBHOOK_SIGNATURE_INVALID` (`401`) and
`WEBHOOK_NOT_CONFIGURED` (`503`).

## Testing

Latest full run (2026-12-31): **1093 Vitest tests** in 135 files with **99.42% statements, 97.4%
branches, 99.29% functions, and 99.77% lines** (gate: 80% each), and **273 Playwright tests** passed
on all five browser projects (52 skipped by design, see below).

| Type                      | Command                                | Notes                                         |
| ------------------------- | -------------------------------------- | --------------------------------------------- |
| All Vitest tests          | `npm test`                             | Runs the `unit` and `integration` projects    |
| Unit and component        | `npx vitest run --project unit`        | Vitest + React Testing Library (jsdom)        |
| Integration (routes + DB) | `npx vitest run --project integration` | Real PostgreSQL; needs the Compose `db`       |
| Coverage (80% gate)       | `npm run test:cov`                     | Report written to `coverage/`                 |
| End-to-end                | `npm run test:e2e`                     | Playwright + axe; uses `PAYMENT_GATEWAY=fake` |

**Integration tests** (`*.int.test.ts`) run against a separate `<database>_test` database (for
example `shelfpix_test`) on the same server, so they never touch your dev data. The name is derived
from `DATABASE_URL` (or set `TEST_DATABASE_URL`). Without either, the tests use the Compose `db` on
`localhost:5432`. Before the run, Vitest creates the database if needed and applies the migrations.
Every table is emptied before each test, and the files run one at a time. As a safeguard, the run
refuses any database whose name does not end in `_test`.

**End-to-end tests** browse the seeded catalog, so run `npm run db:seed` on the database in
`DATABASE_URL` first (CI does this after `db:deploy`). Playwright starts the app with
`PAYMENT_GATEWAY=fake`, so the payment flows (paid, declined then retried, expired, cancelled, and a
change picked up by polling) never reach the real gateway. `purchase.spec.ts` walks the whole
journey through the UI in both locales: sign up, search, add to cart, check out, pay with Pix, then
approve (or decline) and find the order in "My orders". `viewports.spec.ts` opens every screen at
320, 768, and 1440 px in both locales and checks for sideways scrolling, a single level-1 heading,
and the skip link; it sets its own widths, so it runs on the `desktop` project only (the other
projects report it as skipped, like the WebKit keyboard walks). On Firefox the payment spec skips
its axe scans, because Playwright's Firefox build crashes the page when axe scans the payment panel;
Chromium and WebKit still scan every payment screen (`tests/e2e/browser-notes.ts`); the admin spec
does the same for its screen. Scans leave out Base UI's hidden dialog focus guards, which WebKit
exposes as unnamed buttons.

The **admin e2e flows** sign in as the seeded admin, read from `E2E_ADMIN_EMAIL` and
`E2E_ADMIN_PASSWORD`; without them those tests are skipped. Seed an admin with the same values
first, for example
`docker compose exec -e ADMIN_EMAIL=e2e-admin@example.test -e ADMIN_PASSWORD=e2e-admin-password web npm run db:seed`,
then run
`E2E_ADMIN_EMAIL=e2e-admin@example.test E2E_ADMIN_PASSWORD=e2e-admin-password npm run test:e2e`. CI
uses these same throwaway values.

## Scripts

| Script                 | What it does                                              |
| ---------------------- | --------------------------------------------------------- |
| `npm run dev`          | Next.js dev server with hot reload (Turbopack)            |
| `npm run build`        | Production build (`output: "standalone"`)                 |
| `npm start`            | Serves the production build                               |
| `npm run lint`         | ESLint with zero warnings allowed                         |
| `npm run format`       | Formats the codebase with Prettier                        |
| `npm run format:check` | Checks formatting without writing                         |
| `npm run typecheck`    | Generates route types and runs `tsc --noEmit`             |
| `npm test`             | Vitest unit, component, and integration tests             |
| `npm run test:watch`   | Vitest in watch mode                                      |
| `npm run test:cov`     | Vitest with coverage (fails below 80%)                    |
| `npm run test:e2e`     | Playwright end-to-end and axe tests on a production build |
| `npm run db:generate`  | Generates the Prisma Client (also runs on `npm install`)  |
| `npm run db:migrate`   | Creates and applies a migration (`prisma migrate dev`)    |
| `npm run db:deploy`    | Applies pending migrations (`prisma migrate deploy`)      |
| `npm run db:seed`      | Seeds the sample catalog and the admin user (idempotent)  |
| `npm run db:studio`    | Opens Prisma Studio                                       |
| `npm run webhook:sign` | Prints a signed cURL command for the payment webhook      |

## Environments and Deployment

Only two hosted environments exist, to keep cost low. Both scale to zero, so the first request after
a quiet period takes a few seconds (cold start).

| Environment  | Branch    | Runtime                                                                             | URL                                                             |
| ------------ | --------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `local`      | any       | Docker Compose                                                                      | `http://localhost:3000`                                         |
| `develop`    | `develop` | Cloud Run `shelfpix-web-develop` + Neon, behind the basic-auth gate (never indexed) | `https://shelfpix-web-develop-142167472193.us-central1.run.app` |
| `production` | `main`    | Cloud Run `shelfpix-web-production` + Neon                                          | `https://shelfpix.moliveda.dev`                                 |

**Pipeline (`.github/workflows/`).**

- `ci.yml` checks every pull request to `develop` and `main`: formatting, linting, type checking,
  tests with the 80% coverage gate, dependency audit, Docker build and smoke test, and Playwright.
  `CI passed` is the single required check. Pull requests never deploy.
- After `CI passed` on a **push** to `develop` or `main`, the reusable `build-push-deploy.yml`
  authenticates to Google Cloud with Workload Identity Federation (no stored keys), builds the image
  for that environment, pushes it to Docker Hub, runs `prisma migrate deploy` against the
  environment's Neon database, seeds the sample catalog (idempotent, see **Seed** above), deploys to
  Cloud Run by image digest, and smoke-tests the result.
- On `main`, `deploy-production.yml` also requires a new `package.json` version and, once the smoke
  test passes, creates the `v<version>` tag and its GitHub Release. `0.x` versions are published as
  pre-releases (`v0.9.0` proved the production pipeline and the custom domain); `v1.0.0`, from
  `release/1.0.0`, is the stable release and the final submission.
- Production is built for `https://shelfpix.moliveda.dev`, so state-changing requests (sign-in,
  checkout, payments) are accepted only there: the `run.app` URL rejects them with `403` by the
  `Origin` check. Use the custom domain for the demo.

**One-time setup (owner).**

1. Run `scripts/gcp-setup.sh develop` and `scripts/gcp-setup.sh production`. The idempotent script
   enables the APIs, creates the `shelfpix-web-runtime` service account, and lets this repository
   impersonate the existing `cicd-deployer-*` service account. It prints the GitHub variables to
   set.
2. In GitHub, add the repository secrets `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` (Docker Hub
   access token with read/write scope), and create the Environments `develop` (branch `develop`) and
   `production` (branch `main`) with the variables `GCP_PROJECT_ID`, `GCP_REGION`,
   `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_SERVICE_ACCOUNT` and the secrets `DATABASE_URL`,
   `DIRECT_DATABASE_URL`, `JSF_API_TOKEN`, `WEBHOOK_SECRET` (plus `BASIC_AUTH_USERNAME` and
   `BASIC_AUTH_PASSWORD` on `develop`). Optionally add `ADMIN_EMAIL` and `ADMIN_PASSWORD` so the
   deploy's seed step also creates the admin; without them it seeds only the catalog.
3. After the first production deploy, run `scripts/gcp-setup.sh production` again to map
   `shelfpix.moliveda.dev`, and add the DNS records it prints at the zone's DNS provider. For
   `moliveda.dev` that is Cloudflare (the registrar, Namecheap, delegates to it): a `CNAME`
   `shelfpix` → `ghs.googlehosted.com`, DNS only (not proxied), so Google can issue the certificate.

Full details: [`MASTERPLAN.md` §9](./MASTERPLAN.md#9-environments-and-pipeline).

## Security

- Server-only secrets: `.env` locally (excluded from Git), GitHub Environment secrets injected into
  Cloud Run at deploy time; GitHub Actions reaches Google Cloud through Workload Identity
  Federation, with no stored service account keys.
- Passwords hashed with argon2id (12–128 characters for new accounts). Sign-in verifies against a
  dummy hash when the email is unknown, so timing does not reveal which emails have accounts, and
  both failures return the same `INVALID_CREDENTIALS`.
- Sessions: 32 random bytes in an `httpOnly`, `SameSite=Lax` cookie (`Secure` outside local), only
  the SHA-256 hash stored, 7-day TTL; expired sessions are deleted on sight and logout deletes the
  session.
- CSRF: state-changing requests must come from the site's own `Origin`; without `Origin`, a
  cross-site `Sec-Fetch-Site` is rejected; clients sending neither (cURL) hold no victim cookie and
  are allowed. Server-side authorization by resource owner and role (`requireUser`, `requireRole`).
- Zod validation on both front-end and back-end (shared schemas in `src/schemas/`); JSON bodies are
  capped at 16 KiB and must be `application/json`; order prices are always recalculated on the
  server.
- Post-sign-in `?next=` redirects only accept same-site paths (no open redirects).
- Rate limiting on authentication (per endpoint and client IP) and payment creation endpoints.
- Webhook: HMAC-SHA256 signature over the raw body, constant-time comparison, 5-minute timestamp
  window against replays, deduplication by event id in the same transaction as the status change,
  and the payload is parsed only after the signature passes.
- Security headers (CSP, HSTS, `X-Frame-Options`…); non-root container users.
- NGINX basic-auth gate in front of non-production deployments (never indexed by search engines).
- Structured JSON logs with no passwords, tokens, cookies, or personal data.

## Decisions and Known Limitations

_To be expanded throughout development._ Initial owner decisions are recorded in
[`MASTERPLAN.md` §3](./MASTERPLAN.md#3-owner-decisions).

Known limitations so far:

- **Rate limiting is in-memory and per instance**, keyed on the first `X-Forwarded-For` address,
  which clients can spoof; Cloud Run instances count separately.
- **The `Origin` check compares against `NEXT_PUBLIC_SITE_URL`**: open the app on that exact origin.
  The local basic-auth gate (`http://localhost:8080`) serves a different origin, so browser sign-in
  through it needs `NEXT_PUBLIC_SITE_URL=http://localhost:8080`.
- **The cart lives in one browser** (`localStorage`, synced across its tabs), not in the account:
  signing in on another device starts with an empty cart. Its prices are a display snapshot; the
  order total always comes from the server.
- **Catalog search matches title and author only** (case-insensitive `contains`), not descriptions.
- **Origin UI's `PaginationLink` renders anchors with `role="button"`** (it wraps them in Base UI's
  `Button`). Shelfpix keeps the copy unchanged and paginates with `Link` + `buttonVariants` instead;
  the fix belongs upstream.
- **Date filters use UTC days** (owner decision): `to=2026-12-31` covers up to 23:59:59.999 UTC,
  while dates on screen are shown in São Paulo time, so an order placed late in the evening in
  Brazil can fall on the next UTC day.
- **A customer on the admin screen gets an "admins only" notice with HTTP 200**: the check runs
  inside a streamed Suspense boundary, and Next.js' `forbidden()` is still experimental. The API
  behind the screen answers `403`.
- **Swagger UI is third-party markup.** The e2e axe scans cover the page around it but exclude the
  reference itself, whose own markup has known findings; Shelfpix only turns Swagger UI's extra
  `<main>` elements into plain groups and its `<h1>` title into a level-2 heading
  (`aria-level="2"`), so the page keeps a single main landmark and a single level-1 heading.
- **The webhook contract is Shelfpix's own**, because the gateway sends no webhooks yet. Events for
  a gateway payment Shelfpix does not know are acknowledged as `ignored` and not recorded, so a
  later redelivery can still apply.
- **Error red is darker than Origin UI's**: `--destructive` uses red-700 because the design system's
  `#EF4444` reaches only ~3.8:1 on white, below WCAG AA for error text (see `globals.css`).

### Why Next.js Instead of a Separate Express API

I chose to build the back-end as **Next.js route handlers** (`src/app/api/v1`) inside the same app
as the UI, rather than as a separate Express service. The main reason is **development time**: the
challenge has a two-day window, and a single app removes a whole category of setup and maintenance
work without lowering the quality bar of the API.

- **One project instead of two**: one `package.json`, one TypeScript/ESLint/Prettier/Vitest setup,
  one Dockerfile, one CI pipeline, and one deployed service.
- **Shared schemas and types**: the same Zod schemas validate forms, validate API requests, and
  generate the OpenAPI document, so the front-end and back-end cannot drift apart.
- **No CORS or cross-origin cookie setup**: UI and API share an origin, so the `httpOnly` session
  cookie works with `SameSite=Lax` out of the box.
- **Still a real, separable back-end**: a versioned REST API documented in Swagger UI, with thin
  route handlers over services and repositories that do not depend on Next.js. Moving them behind an
  Express server later would only replace the route handlers.

Trade-offs accepted: UI and API scale and deploy together, and long-running jobs or WebSockets would
need a separate worker (none are needed; payment status uses polling). Details in
[`MASTERPLAN.md` §6.9](./MASTERPLAN.md#69-why-nextjs-route-handlers-instead-of-a-separate-express-api).

### Design System: Origin UI

The interface is built with **[Origin UI](https://github.com/M-oliveda/origin-ui_web)**, my own
design system: shadcn/ui components in the `base-nova` style on top of **`@base-ui/react`**,
documented with live previews, design tokens (brand palette, semantic colors, typography, radius),
and a machine-readable `design-spec.md`. Like shadcn/ui, it is copy-owned: Shelfpix copies only the
components its screens need into `src/components/ui/` and the tokens into `globals.css`, so there is
no runtime dependency on the design system repository. Copied so far: alert, badge, button, card,
empty, field, input, label, pagination, separator, skeleton, and textarea. Reusing it keeps the UI
consistent and accessible while spending the challenge time on the payment flow.

### Why English Is the Default Language

I chose **English as the default language across the entire project** — repository documentation
(`README.md`, `MASTERPLAN.md`, `AGENTS.md`), OpenAPI/Swagger descriptions, seeded e-book catalog
content, source code, commit messages, UI/API routes, API error messages, and the default UI locale
(`en`), while keeping **Brazilian Portuguese (`pt-BR`)** fully supported as a secondary UI locale.

Key reasons for this decision:

- **International engineering standard.** English is the universal language of software engineering,
  open-source repositories, and technical portfolios. Because `M-oliveda/shelfpix_web` is a public
  product repository, authoring documentation and specifications in English makes the codebase
  immediately readable to any engineer or reviewer worldwide.
- **End-to-end consistency.** Code, Git history, routes, API error codes and messages, OpenAPI
  schemas, seeded catalog data, repository docs, and the default UI all share one language, with
  `messages/en.json` as the single reference file for UI translation keys.
- **Global product readiness.** A digital e-book store has no physical borders. Defaulting to
  English gives the most widely understood fallback for visitors using unsupported browser locales
  and keeps the architecture ready for future languages without refactoring routes or message keys.
- **Seamless experience for Brazilian evaluators and users.** Defaulting to English only applies
  when no supported preference is present: `/` checks the locale cookie first and the
  `Accept-Language` header second, so Portuguese-speaking browsers land on `/pt-BR/...`
  automatically, and a language switcher is always visible in the header.

Accepted trade-offs:

- **Pix** and **BRL (`R$`)** are Brazilian concepts and remain untranslated in English copy.

Further details are documented in
[`MASTERPLAN.md` §6.8](./MASTERPLAN.md#68-why-english-is-the-default-language).

## Use of Artificial Intelligence

AI assistance is permitted by the challenge brief and is documented transparently below.

### How I Approach AI-Assisted Development

I treat the AI as a pair programmer that works inside rules I write first, in this order:

1. **`MASTERPLAN.md` first.** Before any code, I write the project blueprint: objective and
   evaluation targets, scope, owner decisions (D1–D15), architecture, API contract, data model,
   security, testing plan, and the phase-by-phase task list, including the planned atomic commit for
   each setup step. It is the source of truth for _what_ to build, in what order, and why.
2. **Then `AGENTS.md`, with `CLAUDE.md` as a symlink to it.** `AGENTS.md` is the single instruction
   file for every AI agent (Claude Code, Codex, Cursor, Copilot…): how to start a session, the
   architecture rules, code conventions, Git workflow, quality gates, and the Definition of Done.
   `CLAUDE.md` is a symbolic link to it, so Claude Code reads the same rules as other agents and the
   instructions can never drift apart.
3. **Then guardrails in `.claude/settings.json`.** Claude Code permissions mirror `AGENTS.md`:
   read-only and quality-gate commands are allowed, Git writes, dependency installs, migrations, and
   cloud commands always ask first, and reading secrets, force pushes, hook bypasses, and
   destructive resets are denied.
4. **Then work in small, verified steps.** Each task is sized and planned against the MASTERPLAN,
   library APIs are checked in current documentation, every change passes the hooks and tests, and I
   review and confirm every commit myself; the AI never commits or pushes on its own.

### Tools and Stages

| Tool                    | Stage                       | Usage                                                                                                                                                 |
| ----------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code (Anthropic) | Planning and documentation  | Reading the brief, researching payment gateway docs, drafting `MASTERPLAN.md`, `README.md`, and `AGENTS.md`.                                          |
| Cursor AI               | Documentation & i18n policy | Translating all planning/repository docs to English and aligning Decision D7 across `MASTERPLAN.md`, `README.md`, and `AGENTS.md`.                    |
| Claude Code (Anthropic) | Repository setup            | Cleaning the Phase 1 tooling, adopting the Origin UI design system, Docker/Compose (PostgreSQL, NGINX gate), CI, and `.claude/settings.json`.         |
| Claude Code (Anthropic) | Deployment pipeline         | Deploy workflows and `scripts/gcp-setup.sh`, adapted from my earlier Cloud Run pipeline after read-only `gcloud` inspection of the existing projects. |
| _To be filled_          | Implementation              | _To be filled across phases._                                                                                                                         |

### Features or Snippets Developed with AI Assistance

_To be filled across phases._

### How Code Was Reviewed, Validated, and Tested

_To be filled in Phase 10._ Guiding principles from day one:

- Every scope, architecture, and technology decision was made by the author; AI proposed options.
- Every change passes Git hooks (lint, formatting, typecheck), automated tests, and manual review
  before committing.
- Library APIs are verified against official documentation for the installed versions.

## Git and Commits

- **GitFlow**: `main` (releases), `develop` (integration), `feature/*`, `release/*`, `hotfix/*`.
- **Conventional Commits + gitmoji**, enforced by a Git hook:
  `feat(payments): :sparkles: add payment endpoint`, `fix: :bug: validate payment amount`,
  `docs: :memo: update setup instructions`.
- Semantic Versioning; final submission is tag `v1.0.0`.

## License

Licensed under the **GNU Affero General Public License v3.0** — see [`LICENSE`](./LICENSE).
