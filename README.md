# BorrowBase

BorrowBase is an equipment lending system built for CPE 334. Borrowers find and request equipment, and Custodians manage checkout, returns and inventory. The demo models a KMUTT Computer Engineering lab using synthetic accounts and equipment data.

## Assessed release

- [BorrowBase demo](https://borrowbase-fniy3qjctq-as.a.run.app)
- Application commit `87e04e5272f2e7213c345b8663ab52d931c4eb72`, Cloud Run revision `borrowbase-00011-jnz`, deployed 12 December 2026 in [release run 48923199642](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/48923199642).
- Use locally seeded accounts or request synthetic demo account access privately from Team MT. [Independent UAT](docs/sprints/sprint-3/evidence/independent-uat.md) · [Traceability](docs/traceability.md) · [Product DoD](docs/sprints/sprint-3/evidence/wp08-acceptance-handoff.md#product-definition-of-done).

## Features

| Feature | What it does |
|---|---|
| F-01 · Authentication and access control | Sign in and out with database-backed sessions. The API enforces Borrower and Custodian permissions and record ownership. |
| F-02 · Equipment catalog and availability | Browse physical Assets and see availability derived from serviceability and active Loans. |
| F-03 · Borrowing requests | Submit and track requests, reject duplicate Pending requests for the same Borrower and Asset, and cancel your own Pending requests. |
| F-04 · Custodian checkout | Check out an eligible Asset, fulfill the selected request and create one active Loan in a single transaction. |
| F-05 · Equipment returns | Record the return time and receiving Custodian, then recalculate availability from the Asset's serviceability. |
| F-06 · Due dates and overdue status | Set the due time 168 hours after checkout, display it in Bangkok time and mark active Loans overdue after the deadline. |
| F-07 · Inventory administration | Manage equipment models, physical Assets and serviceability while preserving Asset codes and historical references. |
| F-08 · Catalog search and filtering | Search by Asset code or model name and combine category and availability filters. |
| F-09 · Completed borrowing history | Retrieve completed Loans, timestamps and recorded Custodian attribution. Borrowers see their own history and Custodians see department history. |
| F-10 · Inventory reporting | Give Custodians inventory, availability and active/overdue Loan summaries from a consistent database snapshot. |

## Borrowing lifecycle

1. The Borrower signs in, finds an available Asset and submits a request. The request is Pending and does not reserve the Asset. The Borrower can cancel it while it is Pending.
2. A Custodian checks out the Asset after the API rechecks eligibility. Checkout fulfills the selected request, creates an active Loan and makes the Asset unavailable. Competing requests remain Pending.
3. The Borrower can view the active Loan and its due time in Bangkok time. The Loan becomes overdue once that time has passed.
4. A Custodian records the return. The Loan leaves the active list and the Asset becomes available again if it is Serviceable.
5. The Borrower can retrieve the completed Loan in their own history. Custodians can view department history and reconcile inventory and Loan counts in Reports.

## Technology stack

- **Frontend** — React and TypeScript, built with Vite.
- **Backend** — Node.js and Express with TypeScript, Argon2id password hashing and database-backed sessions.
- **Data** — PostgreSQL and Prisma, with committed migrations and synthetic seed data.
- **Verification** — Vitest, Supertest and Testing Library, plus PostgreSQL integration tests and Playwright browser scenarios.
- **Delivery** — npm workspaces and a shared lockfile, Docker and Compose, GitHub Actions, Cloud Run and Cloud SQL. The deployed service serves the built frontend and API on the same origin.

## Prerequisites

- Node.js **24.14 or later in the 24.x line** and npm (verified locally with npm 11.9).
- A running PostgreSQL server and a local role permitted to create/use development databases.
- PostgreSQL command-line tools for the `createdb` examples below. Alternatively, create the databases using your database administration tool.

Run all commands from the repository root unless noted otherwise.

For an isolated Docker environment, use the [WP-08 setup procedure](docs/sprints/sprint-3/evidence/wp08-acceptance-handoff.md#member-2-prepare-an-isolated-environment-for-independent-testers) with [`compose.wp08-uat.yaml`](compose.wp08-uat.yaml). It covers configuration, migrations, seeding, fixtures and readiness without host Node.js or PostgreSQL. The [local Docker runbook](docs/labs/lab-05/docker.md) documents the separate fixed-name setup. Keep the two environments separate and preserve existing UAT data.

## Local setup

After cloning the repository and entering its directory:

```bash
npm ci
cp .env.example .env
cp backend/.env.example backend/.env
```

Configure the two local environment files before migrating or starting the application. Do not overwrite existing local configuration when repeating setup.

## Environment configuration

The root [environment example](.env.example) configures Prisma setup and synthetic seeding. Set these values in your ignored root `.env`:

- `DATABASE_URL`: connection URL for your local development database, including local authentication details if required.
- `SEED_BORROWER_PASSWORD` and `SEED_CUSTODIAN_PASSWORD`: your own local synthetic passwords, each at least 12 characters. Replace both example placeholders.

The backend [environment example](backend/.env.example) configures the API. Set these values in `backend/.env`:

| Variable | Local configuration |
|---|---|
| `DATABASE_URL` | Use the same development database URL as the root configuration; the examples initially name different databases. |
| `NODE_ENV` | `development` |
| `PORT` | `3000` |
| `APP_ORIGIN` | `http://localhost:5173`, exactly matching the browser origin |
| `CSRF_SECRET` | Replace the placeholder with a randomly generated secret of at least 32 bytes. |

Generate a CSRF secret locally, then copy the output into `backend/.env`:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Prisma CLI commands load the root `.env`; the backend development script loads `backend/.env`. Exported shell variables take precedence, so avoid retaining test database settings in your application shell. Never commit local environment files, passwords or session secrets.

## PostgreSQL migrations and synthetic seed

For a new local database using the root example's database name:

```bash
createdb borrowbase_sys01_local
npm run db:generate
npm run db:migrate
npm run db:seed
```

Adjust the database name and connection URL for your local PostgreSQL role/server. These commands generate Prisma Client, apply committed migrations and seed synthetic records; no database reset is required.

The seed creates `borrower@example.test` and `custodian@example.test`. Sign in with the corresponding password you configured locally. Re-running the seed preserves existing accounts and equipment; use it only against a development or disposable test database.

## Start the backend and frontend

Start both development servers:

```bash
npm run dev
```

Or start them in separate terminals:

```bash
npm run dev -w backend
npm run dev -w frontend
```

Open **http://localhost:5173**. The API defaults to port **3000**, with authentication routes under `/api/v1/auth`. Vite proxies `/api` to `http://localhost:3000`; keep that port for the documented local setup. If Vite selects another port because 5173 is occupied, free port 5173 or update `APP_ORIGIN` to match before signing in.

Startup does not migrate or seed the database. The backend uses `PrismaAuthStore`, with no in-memory fallback accounts.

## Tests, typechecks and builds

These focused checks do not require a live database:

```bash
npm run test:unit
npm run test:api
npm run test:ui
npm run typecheck
npm run build
```

### PostgreSQL and browser verification

Use the guarded PostgreSQL runner from the repository root with Docker available. Leave `DATABASE_URL`, `APP_ORIGIN`, PostgreSQL connection variables, Docker host/context overrides and test-container overrides unset. The runner provisions disposable databases, runs the integration, foundation, seed and rollout suites, and cleans up resources it owns.

```bash
npm run db:generate
npm run test:postgres
```

For the guarded real-stack browser baseline, stop local listeners on ports 3000 and 5173 and install Chromium after `npm ci`. The baseline uses disposable PostgreSQL and synthetic data. Keep raw browser artifacts private.

```bash
npx --no-install playwright install chromium
npm run test:e2e:baseline
```

See the [browser test plan](docs/sprints/sprint-3/browser-test-plan.md) for B-01–B-12.

## Project structure

```text
backend/                Express API, domain services and backend tests
frontend/               React application, API client and UI tests
prisma/                 Schema, migrations, synthetic seed and database tests
scripts/                Guarded PostgreSQL and browser test runners
deploy/                 Release, migration and smoke-check tooling
.github/workflows/      PR verification and deployment workflows
docs/                   Requirements, design, contracts, runbooks and evidence
Dockerfile              Application and maintenance images
compose.wp08-uat.yaml    Isolated synthetic test environment
compose.yaml            Fixed-name local Docker environment
package.json            Workspace scripts and tooling
package-lock.json       Locked workspace dependencies
```

## Documentation

- [Software Requirements Specification](docs/srs.md)
- [Feature inventory](docs/features.md)
- [Requirements traceability](docs/traceability.md)
- [System-Level SDS](docs/system-sds.md)
- Feature contracts: [F-01–F-04](docs/sprints/sprint-1/contracts/), [F-05–F-08](docs/sprints/sprint-2/contracts/), [F-09–F-10](docs/sprints/sprint-3/contracts/)
- [SYS-01 database setup and integrity documentation](docs/sys01-database.md)
- [UI specification](docs/ui-spec.md)
- [Deployment runbook](docs/labs/lab-05/deployment.md) and [release and UAT checklist](docs/sprints/sprint-3/evidence/wp08-acceptance-handoff.md#final-release-and-uat-checklist). Production execution requires separate authorization.

## Limitations

- [Deployed session checks](docs/sprints/sprint-3/evidence/wp08-acceptance-handoff.md#deployed-authentication-session-security-and-access-verification) cover HTTPS cookie attributes, authenticated access and logout within their recorded scope.
- Login limiting is process-local and resets on process restart.
- Recorded dependency exposure and owner dispositions are maintained in the [acceptance risk register](docs/sprints/sprint-3/evidence/wp08-acceptance-handoff.md#dependency-exposure).
