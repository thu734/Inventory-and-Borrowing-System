# BorrowBase

For current-candidate verification and final acceptance limitations, see the [WP-08 handoff](docs/sprints/sprint-3/evidence/wp08-acceptance-handoff.md). Use `node scripts/e2e/startup-probe.mjs --baseline-no-artifacts` when screenshots and traces are not authorized; this guarded command still requires Docker and the pinned Playwright browser.

BorrowBase is a hypothetical KMUTT Computer Engineering equipment lending system built for CPE 334. It uses synthetic accounts and equipment data, not real university integrations.

## Features

The integrated Sprint 3 candidate includes F-01–F-10 and the approved Lab 7 cancellation change. Implementation and automated evidence do not establish final independent acceptance; see the WP-08 handoff above.

### Implemented in Sprint 1

- **SYS-01 — Database Foundation:** PostgreSQL database, Prisma schema and migrations, synthetic seed data, and data integrity constraints.
- **F-01 — Authentication and Role-Based Access Control:** Borrower and Custodian login, logout, database-backed sessions, authentication guards, role authorization, and Origin/CSRF protection.
- **F-02 — Equipment Catalog and Availability:** Browse equipment, view Asset details, and check availability based on serviceability and active Loans.
- **F-03 — Borrowing Request Management:** Borrowers can submit equipment requests, cancel their own pending requests and view their borrowing records.
- **F-04 — Custodian Checkout and Loan Creation:** Custodians can review pending requests, check out eligible Assets, and create active Loan records using a database transaction.

### Sprint 1 Borrowing Workflow

1. The Borrower signs in.
2. The Borrower browses the Equipment Catalog.
3. The Borrower selects available equipment and submits a borrowing request.
4. The request is stored with PENDING status.
5. The Custodian signs in and reviews pending requests.
6. The Custodian checks out eligible equipment.
7. The request changes to FULFILLED and an active Loan is created.
8. The equipment becomes unavailable while the Loan is active.
9. The Borrower can view the active Loan in the application.

### Integrated Sprint 2–3 capabilities

- **F-05/F-06:** returns, 168-hour due dates and derived overdue status.
- **F-07/F-08:** inventory administration, catalog search/filtering and refresh after confirmed changes.
- **F-09/F-10:** completed borrowing history and Custodian inventory reporting.
- Task-based role navigation and responsive pages; independent UAT and human accessibility acceptance remain pending.

The system currently uses synthetic accounts and equipment data for local development and testing. It is not connected to real university services.

## Technology stack

- Frontend: React, TypeScript and Vite.
- Backend: Node.js, Express, TypeScript and Argon2id password hashing.
- Database: PostgreSQL and Prisma.
- Tests: Vitest, Supertest and Testing Library; frontend tests use jsdom and mocked API calls.
- Package management: npm workspaces with a shared lockfile.

## Prerequisites

- Node.js **24.14 or later in the 24.x line** and npm (verified locally with npm 11.9).
- A running PostgreSQL server and a local role permitted to create/use development databases.
- PostgreSQL command-line tools for the `createdb` examples below. Alternatively, create the databases using your database administration tool.

Run all commands from the repository root unless noted otherwise.

For isolated Docker setup on macOS, use the [WP-08 setup procedure](docs/sprints/sprint-3/evidence/wp08-acceptance-handoff.md#member-2-prepare-an-isolated-environment-for-independent-testers) and [sanitized Compose template](compose.wp08-uat.yaml). It includes locally generated configuration, migration/seed, fixtures and readiness checks without requiring host Node/PostgreSQL. Preserve the existing UAT environment. The [Lab 5 Docker runbook](docs/labs/lab-05/docker.md) retains the separate fixed-name local configuration; do not combine it with the isolated template. Deployment and post-deployment procedures are in the [deployment runbook](docs/labs/lab-05/deployment.md) and [release-stage checklist](docs/sprints/sprint-3/evidence/wp08-acceptance-handoff.md#authorized-release-stage-checklist--all-pending); production execution requires separate authorization.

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

### Isolated PostgreSQL tests

WP-02 startup-only safety probe (not a browser test or full E2E runner): `node scripts/e2e/startup-probe.mjs --probe`. It creates a labeled disposable PostgreSQL container, starts the API with `NODE_ENV=test`, `BORROWBASE_E2E_LOOPBACK=true`, and `PORT=3000`, and starts Vite with `node ../node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort` from `frontend/`. It verifies each loopback listener's PID before HTTP readiness and removes only its own children and container. `--fail-after-ready` exercises the failure path; `--hold` waits for Ctrl+C to exercise interruption. It uses an empty disposable database and does not run migrations, seed, fixtures, or browser tests. Run `node --test scripts/e2e/safety.test.mjs scripts/e2e/listeners.test.mjs` for refusal and listener checks. Unsupported OS ownership checks fail closed.

WP-02 Phase A.2 real-stack smoke: `npm run test:e2e:smoke`. Install the locked dependencies and Playwright Chromium first (`npm ci`, `npm run db:generate`, `npx --no-install playwright install chromium`). The smoke extends the startup probe: it compares database and PostgreSQL system identity over the owned connection before migrations or seed, creates isolated synthetic fixtures, and checks real browser authentication and the database-backed catalog through Vite. It does not implement B-01–B-11. `node scripts/e2e/startup-probe.mjs --fail-after-fixtures` checks cleanup on failure; `--hold-after-smoke` waits for Ctrl+C after the browser closes. These modes create and remove only newly owned resources. Raw browser artifacts, if added later, must remain private under `.playwright-private/`.

The real-browser baseline command is `npm run test:e2e:baseline`. It runs B-01–B-12 sequentially against the same owned-stack lifecycle, with separate browser contexts and scenario-specific fixture data. It exits nonzero on an assertion failure. Traces and screenshots contain sensitive synthetic session material and stay under ignored `.playwright-private/`; do not upload raw traces. Review the [local baseline evidence](docs/sprints/sprint-3/evidence/wp02-browser-baseline.md) for results and limits before using it as release evidence.

WP-01 full guarded reproduction (Node 24.14.x and Docker with the pinned PostgreSQL 16 image required):

```sh
npm ci
npm run db:generate
npm run test:postgres
node --test scripts/postgres-safety.test.mjs
```

Run from the repository root without `DATABASE_URL`, `APP_ORIGIN`, PostgreSQL connection variables, Docker host/context overrides, or test-container overrides in the environment. The command refuses overrides, creates unique labelled Docker containers and separate databases, uses loopback-only dynamically allocated ports, runs all PostgreSQL integration, foundation, seed-preservation and F-06 migration/rollout suites, and removes only the exact container IDs whose ownership labels and names it verifies. F-04's existing test requires the fixed database name `borrowbase_sys01_f02_test`; it is created only inside the unique disposable container. The F-05 forwarder preserves the PostgreSQL server-side loopback check. The runner emits the container IDs and database names, never credentials. A failure or a refused cleanup is reported as failure. If interrupted forcibly or Docker becomes unavailable, inspect only the reported owned container IDs and their `org.borrowbase.wp01.owner` labels before any manual cleanup; never remove an unknown or historical container. Review the command output for each suite and cleanup results.

Use the guarded runner for full PostgreSQL verification: suites have different database safety requirements, so a single exported `DATABASE_URL` plus `npm test` is not a full-suite reproduction procedure. Keep test database settings out of the application shell.

## Project Structure

```text
.
├── backend/
│   ├── src/                         Express API, authentication and configuration
│   └── tests/                       Unit, API and PostgreSQL authentication tests
├── frontend/
│   └── src/                         React UI, API client, styles and UI tests
├── prisma/
│   ├── schema.prisma                Shared database models
│   ├── migrations/                  Committed PostgreSQL migrations
│   ├── seed.ts                      Synthetic accounts and equipment fixtures
│   └── tests/                       Database-foundation regression tests
├── docs/                            SRS, features, traceability and database guide
│   └── sprints/sprint-1/contracts/   F-01 engineering contract and verification
├── artifacts/screenshots/sprint-1/f01/  Five browser QA screenshots
├── .env.example                     Local database and seed configuration template
└── package.json                     Workspace configuration and shared commands
```

This tree shows the current implementation only; planned architecture is not presented as existing code.

## Documentation

- [Software Requirements Specification](docs/srs.md)
- [Feature inventory](docs/features.md)
- [Requirements traceability](docs/traceability.md)
- [F-01 authentication contract and verification evidence](docs/sprints/sprint-1/contracts/F-01-authentication.md)
- [SYS-01 database setup and integrity documentation](docs/sys01-database.md)
- [Lab 5 implementation plan](docs/labs/lab-05/implementation-plan.md)
- [Lab 5 deployment document](docs/labs/lab-05/deployment.md)

## Limitations

- The repository-native Playwright baseline covers B-01–B-12; it does not replace independent UAT or human accessibility review. Final acceptance remains pending.
- Local HTTP verification does not establish deployed HTTPS/Secure-cookie behavior or comprehensive production log secrecy. Production configuration requires an HTTPS origin.
- Login limiting is process-local, not distributed.
- Dependency-owner disposition remains open; the [WP-08 dependency exposure record](docs/sprints/sprint-3/evidence/wp08-acceptance-handoff.md#dependency-exposure) distinguishes the recorded runtime and build/test findings. Historical audits are not new measurements or accepted risks.
