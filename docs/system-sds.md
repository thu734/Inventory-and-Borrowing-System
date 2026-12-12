# BorrowBase System-Level Software Design Specification

Shared design and interfaces below describe the integrated implementation. Verification results and tested versions are maintained in [traceability](traceability.md); acceptance obligations are maintained in the [WP-08 handoff](sprints/sprint-3/evidence/wp08-acceptance-handoff.md).

## 1. System overview

BorrowBase is a browser-based equipment inventory and borrowing system for a hypothetical KMUTT Computer Engineering Department lending service. It uses synthetic users, equipment and transactions. The system boundary is:

```text
Browser UI  ->  Node.js/Express application  ->  Prisma  ->  PostgreSQL
```

The system provides persistent, access-controlled records for equipment discovery, borrowing requests, checkout, returns, history and inventory reporting. It does not integrate with real KMUTT accounts or inventory systems.

The two application actors are:

| Actor | Responsibilities | Access boundary |
|---|---|---|
| Borrower | Authenticate, view equipment, submit requests, cancel own pending requests, and view own requests, active loans and completed history | Own protected records only; cannot checkout equipment, maintain inventory or view department reports |
| Custodian | Authenticate, manage department borrowing operations, checkout and return equipment, maintain inventory and view reports | Department-wide operational records; no multi-department tenancy |

An `EquipmentModel` describes a type of equipment. Each physical `Asset` has a unique asset code. A `BorrowRequest` records a Borrower's intent and does not reserve an Asset. A `Loan` records an actual checkout. Availability is derived from serviceability and active-loan state.

Sprint scope is allocated as follows:

- Sprint 1: authentication/RBAC, catalog and availability, Borrower requests and own active records, and Custodian checkout.
- Sprint 2: returns, due dates/overdue behavior, inventory administration and catalog search.
- Sprint 3: completed-loan history, inventory reporting and cross-feature hardening.

Real-account integration, public registration, payments, fines, multi-department tenancy, procurement, scanning hardware, automated notifications and complex external analytics are outside the system boundary.

## 2. System architecture

### 2.1 Technology layers

| Layer | Technology | Responsibility |
|---|---|---|
| Presentation | React, TypeScript, Vite | Authentication screens, role-aware navigation, catalog and borrowing workflows, validation feedback and responsive accessible UI |
| Application/API | Node.js, Express, TypeScript | HTTP routing, session authentication, Origin/CSRF checks, role guards, input validation, domain orchestration and safe error responses |
| Data access | Prisma ORM | Typed queries, transactions, explicit DTO projections and database access boundaries |
| Persistence | PostgreSQL | Durable entities, relationships, indexes, foreign keys, check constraints, partial unique indexes and transactional concurrency control |
| Verification | Vitest, Supertest, React Testing Library, Playwright | Unit/API behavior, real PostgreSQL integration, database integrity and UI state verification |

The frontend communicates with the backend through `/api/v1` requests. The Vite development server proxies `/api` to the backend. The backend derives identity from the authenticated session and never treats client-supplied user IDs or roles as authority.

Business rules are enforced in the backend and, where appropriate, the database. Ownership predicates are part of database queries, not only UI filtering. Database constraints protect identities and relationships even when independent writers access PostgreSQL.

```mermaid
flowchart LR
    U[Borrower or Custodian browser] -->|HTTPS / JSON| UI[React + TypeScript + Vite]
    UI -->|/api/v1| API[Express + TypeScript]
    API --> AUTH[F-01 session and RBAC]
    API --> MOD[Feature modules F-02 to F-10]
    MOD --> ORM[Prisma ORM]
    ORM --> DB[(PostgreSQL)]
    DB --> SEED[Synthetic seed and migrations]
```

The diagram shows logical boundaries within one deployable application; PostgreSQL is a separate durable service.

### 2.2 Responsibility boundaries

- The UI presents server data, submits validated user intent and exposes loading, empty, success and failure states. It is not an authorization boundary.
- The API authenticates every protected request, validates input, applies role and ownership rules, and coordinates domain transactions.
- PostgreSQL persists authoritative state and enforces relational and concurrency invariants.
- Feature modules use the shared F-01 guards and SYS-01 schema rather than duplicating authentication or domain models.

## 3. Major system modules

The feature inventory is authoritative for names, responsibilities, dependencies and sprint allocation.

| Module | Responsibility and primary interfaces | Status and dependencies |
|---|---|---|
| F-01 Authentication and RBAC | Login, current identity, logout, database-backed sessions, active-account checks, Origin/CSRF protection and backend role guards | Implemented for Sprint 1; uses SYS-01 `User` and `Session`; supports all protected modules |
| F-02 Equipment Catalog | List/detail views for physical Assets, model/category information, serviceability and computed availability | Implemented and integrated for Sprint 1; depends on F-01 and SYS-01; provides the selected-Asset interface consumed by F-03 |
| F-03 Borrowing Requests and Own Records | Create eligible `PENDING` requests, cancel only own PENDING requests, and retrieve only the authenticated Borrower's requests and active Loans | Sprint 1 request and retrieval behavior with Lab 7 cancellation; uses F-01, the F-02 selected-Asset interface and SYS-01. F-04 supplies checked-out Loans |
| F-04 Custodian Checkout | Custodian request/loan queue, exclusive checkout with CANCELLED rejection, atomic fulfillment and department active-loan retrieval | Sprint 1 checkout behavior with Lab 7 cancelled-checkout rejection; uses F-01, F-02, F-03 request creation and SYS-01. Requires the shared Asset-lock convention |
| F-05 Returns | Record returns and recompute availability from serviceability and active-loan state | Implemented; depends on F-04 and SYS-01 |
| F-06 Due/Overdue Management | Due-date policy, overdue calculation and upgrade/backfill of Sprint 1 Loans | Implemented; depends on F-04 and the agreed Q-03 policy |
| F-07 Inventory Administration | Custodian maintenance of models, Assets, serviceability and historical references | Implemented; depends on F-01, F-02, F-04 and SYS-01 |
| F-08 Catalog Search | Search and filtering by asset code, model, category and availability | Implemented; depends on F-01, F-02 and query policy Q-04 |
| F-09 Borrowing History | Authorized completed-loan history for Borrowers and Custodians | Implemented; depends on F-05, F-06 and SYS-01 |
| F-10 Reporting | Custodian inventory, active-loan and overdue summaries from persisted state | Implemented API and Reports UI; depends on F-05, F-06, F-07 and Q-04 |

SYS-01 is the shared database foundation. SYS-02 covers verification and delivery quality across increments; it is not an additional user-facing feature.

## 4. Data architecture

### 4.1 Entities and relationships

The implemented Prisma schema contains the following entities:

| Entity | Important fields and purpose |
|---|---|
| `User` | `id`, normalized unique email, display name, Argon2id password hash, `role`, `isActive`, timestamps; owns sessions, requests and borrower loans |
| `Session` | Opaque token hash, user reference, creation/expiry/revocation timestamps; supports server-side authentication and logout |
| `EquipmentModel` | Unique `(name, category)` equipment type with optional description; has many Assets |
| `Asset` | Physical unit identity, unique `assetCode`, model reference and `serviceability` (`SERVICEABLE`, `MAINTENANCE`, `RETIRED`) |
| `BorrowRequest` | Borrower and Asset references, `status` (`PENDING`, `FULFILLED` or `CANCELLED`), creation time, optional fulfillment time and nullable server-generated cancellation time |
| `Loan` | Checkout record linking a BorrowRequest, Asset, Borrower and checking-out Custodian, with checkedOutAt, nullable-schema dueAt, optional returnedAt and return-Custodian attribution. Application reads require dueAt; the F-06 writer guard fills omitted/null due dates |

```mermaid
erDiagram
    User ||--o{ Session : has
    User ||--o{ BorrowRequest : submits
    EquipmentModel ||--o{ Asset : describes
    Asset ||--o{ BorrowRequest : receives
    BorrowRequest ||--o| Loan : fulfills
    Asset ||--o{ Loan : has
    User ||--o{ Loan : borrows
    User ||--o{ Loan : checks_out
    User ||--o{ Loan : receives_return
```

`Loan` uses a composite foreign key to `(BorrowRequest.id, BorrowRequest.borrowerId, BorrowRequest.assetId)`, so the Loan's borrower and Asset must match its request. It also has separate foreign keys to the Asset, Borrower, checkout Custodian and optional return Custodian. A CANCELLED request has no Loan; a FULFILLED request retains its existing Loan relationship.

### 4.2 Integrity and availability rules

- An Asset is one physical unit with a unique nonblank `assetCode`.
- A BorrowRequest belongs to one User and one Asset through foreign keys.
- A Loan belongs to one BorrowRequest and must preserve the request's Borrower/Asset pair.
- `Loan_one_active_per_asset` is a PostgreSQL partial unique index on `Loan.assetId` where `returnedAt IS NULL`; it enforces at most one active Loan per Asset.
- `BorrowRequest_one_pending_per_borrower_asset` is the F-03 partial unique index on `(borrowerId, assetId)` where `status = 'PENDING'`. It permits a later request after fulfillment while rejecting same-Borrower pending duplicates.
- A BorrowRequest in `PENDING` or `CANCELLED` state has no fulfillment time; a `FULFILLED` request has one. Only CANCELLED has a non-null `cancelledAt`; PENDING and FULFILLED have null `cancelledAt`. These mutually exclusive timestamp rules are enforced by the revised check constraint.
- Legal request transitions are `PENDING → FULFILLED` through Custodian checkout and `PENDING → CANCELLED` through owner cancellation. `FULFILLED` and `CANCELLED` are terminal; no reverse, repeated or cross-transition is legal.
- An Asset is borrowing-available only when `serviceability = SERVICEABLE` and no active Loan exists.
- PENDING requests do not reserve Assets and do not change Asset or Loan state.
- CANCELLED requests remain persisted and owner-visible, do not reserve or alter Asset availability/serviceability, and cannot create a Loan.
- `RESTRICT` foreign keys preserve referenced equipment, requests and users needed for history.

The base SYS-01 migration creates the schema, foreign keys, ordinary indexes, checks and `Loan_one_active_per_asset`. The committed [Lab 7 forward migration](../prisma/migrations/20261126090000_lab7_request_cancellation/migration.sql) adds the `CANCELLED` enum value, nullable `cancelledAt` and revised timestamp check. The Prisma schema includes the new status and timestamp. Existing PENDING/FULFILLED rows require no backfill; their `cancelledAt` is NULL. The pending-request partial unique index remains scoped to `status = 'PENDING'`, so cancellation releases the owner/Asset pair for a later request. Migration failure must leave the database unchanged; application transaction failure must roll back status/timestamp together.

Cancellation and checkout use the same transaction protocol: read the request to identify its Asset, lock the Asset first, lock and re-read the request, verify its current PENDING state and relationship, then perform one conditional transition and commit. The winner is the only successful transition; the loser receives the documented conflict and cannot create or alter a Loan, request status or timestamp. This prevents lock-order inversion and stale-state decisions.

### 4.3 Local database lifecycle

Local development uses explicit migrations and synthetic seed commands from the [README](../README.md). The [isolated UAT procedure](sprints/sprint-3/evidence/wp08-acceptance-handoff.md#member-2-prepare-an-isolated-environment-for-independent-testers) defines separate project-scoped resources. Database tests use the guarded runner and never reset a running application database.

### 4.4 Feature extensions

F-05 records returns on the existing Loan and uses Asset-first transaction ordering. F-06 persists due dates and derives overdue state for active Loans. Its backfill and persistent writer trigger preserve older-writer compatibility; the maintenance job reruns the guard before normal rollout, as defined in F-06 rollout safety. F-07 provides guarded Model and Asset administration while preserving referenced history. F-08 applies search and category/availability filters through the catalog query. F-09 provides read-only, role-scoped completed-loan history from existing records. F-10 uses the integrated Custodian-only consistent-snapshot API. `InventoryReport` presents its values without client aggregation; the session-keyed shell invalidates it through existing confirmed checkout, return and inventory callbacks, suspends reads while inactive and fetches on re-entry.

The approved Lab 7 change (Issue #71, contract PR #74) adds owner-only PENDING → CANCELLED and cancelled-checkout rejection. F-03/F-04 preserve the row/history and serialize cancellation with checkout; their stable AC/STS identifiers define the transition.

## 5. UI architecture

The authenticated application shell contains the BorrowBase header, session bootstrap, current-role identity, sign-out action and role-specific workspace. Protected content is not rendered until `/api/v1/auth/me` resolves.

### Task navigation

| UI area | Design |
|---|---|
| Authentication | `AuthProvider` resolves `/api/v1/auth/me` before protected content is rendered. A 401 triggers session revalidation; protected content stays hidden while the result is pending. |
| Borrower navigation | Equipment, My Requests, My Loans and History. Requests use the selected physical Asset ID and current server availability. |
| Custodian navigation | Equipment, Requests, Loans, Inventory, History and Reports. Reports reuses the centralized Custodian route guard. |
| Equipment Catalog | F-02 presents responsive Asset cards and a dedicated UUID-based detail route. Filters retain draft/applied values across detail navigation; F-03 request review reads current server availability before submission. |
| Custodian task views | Requests and Loans are distinct views. Inventory has dedicated Asset and Model list/create/edit routes. |
| Later operations | F-05 through F-09 provide returns, due/overdue behavior, inventory administration, filtering and history. F-10 provides the Custodian read-only inventory report; the browser scenario plan defines its UI verification targets. |

Borrower request and active-Loan lists present Bangkok timestamps, server states and owned-detail retrieval. Completed history uses readable operational columns/cards with labeled identifier disclosures; the same presentation retains Custodian Borrower attribution and all contracted IDs. Loading, empty and retry states retain their existing access and recovery semantics.

The hash route parser centralizes canonical and legacy links; legacy links are normalized without adding a Back-history entry. Route guards determine which view to present but do not replace backend authorization. Only the current task is exposed to assistive technology. Visited task adapters remain mounted in native hidden containers to preserve drafts and filters; active-state guards suppress inactive reads, and returning to a task revalidates its data.

The API client registers mutations with an in-memory operation ledger scoped to the authenticated session. Pending operations suppress duplicate submissions and defer sign-out. Uncertain outcomes are retained across task navigation and are reconciled only through read-only checks; absence does not prove a write failed. The client never retries an uncertain write automatically.

Shared UI conventions use Indigo `#4F46E5`, Sky Blue `#87CEFA`, Slate `#475569` and Off-White `#F8FAFC`. Screens provide explicit loading, empty, success and failure states, visible focus, labeled controls, keyboard operation and responsive layouts from mobile to desktop. Error states do not present uncertain mutations as successful.

The UI hides controls that are not relevant to the current role for usability, but backend guards remain the authorization boundary.

## 6. API architecture

### 6.1 Conventions

Protected resources use the `/api/v1` prefix and JSON request/response bodies. Successful JSON responses use a `data` envelope; the documented logout operation is the exception and returns `204 No Content`. Errors use:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Safe user-facing message",
    "requestId": "..."
  }
}
```

The backend assigns a request ID, disables cache storage for application responses and uses a centralized error handler. Validation errors, authorization failures, conflicts and server failures have explicit status codes. Unexpected database details are not returned.

### 6.2 Implemented examples

F-01 provides:

- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`
- `POST /api/v1/auth/logout`

F-02 provides:

- `GET /api/v1/assets`
- `GET /api/v1/assets/:id`

F-03 provides:

- `POST /api/v1/borrow-requests`
- `GET /api/v1/me/borrow-requests`
- `GET /api/v1/me/borrow-requests/:id`
- `POST /api/v1/me/borrow-requests/:id/cancel`
- `GET /api/v1/me/loans`
- `GET /api/v1/me/loans/:id`

F-04 provides:

- `GET /api/v1/custodian/borrow-requests`
- `GET /api/v1/custodian/borrow-requests/:id`
- `GET /api/v1/custodian/loans`
- `POST /api/v1/custodian/borrow-requests/:id/checkout`

F-03 request DTOs explicitly project request/loan identity, timestamps and Asset model information. It does not expose password hashes, session hashes, email addresses or another Borrower's identity.

### 6.3 Request processing

Protected requests authenticate first, then apply the required role. POST mutations additionally require the exact configured Origin, a valid session-bound CSRF token, JSON content type and strict body validation. F-03 creation accepts only `{ "assetId": "<uuid>" }`; cancellation and F-04 checkout accept only `{}`. The server obtains the borrower from session context.

F-03 creation locks the selected Asset inside a Prisma transaction, rechecks serviceability and active-loan state, checks the pending-request rule and creates the request. F-04 uses the same Asset-first lock ordering for checkout. F-02 and F-04 response schemas and validation details are specified in their implemented feature contracts.

## 7. Security and access control

F-01 uses Argon2id password hashes and opaque, cryptographically random session tokens. Only a SHA-256 token hash is stored in `Session`. The raw token is held in an HttpOnly, SameSite=Lax cookie and is never placed in local storage, JSON responses or logs. Secure cookies are enabled for production HTTPS.

Authentication resolves the current Session and User from PostgreSQL for every protected request. Expired, revoked or inactive-user sessions return 401. Logout revokes the current session and clears the cookie. The configured absolute session lifetime is eight hours.

Login and logout use exact Origin validation. Protected mutations additionally use a CSRF value derived from the session token hash and backend-only `CSRF_SECRET`, compared with constant-time validation. Login attempts use a local per-identifier/IP limiter; distributed production protection remains a deployment consideration.

Role and ownership checks are enforced in Express middleware and database predicates:

| Operation | Borrower | Custodian |
|---|---:|---:|
| Authenticate and view own identity | Yes | Yes |
| Browse catalog | Yes | Yes |
| View completed Loan history | Own only | Department |
| Create a BorrowRequest | Yes | No |
| Cancel an own PENDING BorrowRequest | Yes | No |
| Read own requests and active Loans | Yes | No |
| Read department request/loan queue | No | F-04 |
| Checkout or return equipment | No | F-04/F-05 |
| Maintain inventory | No | F-07 |
| View department reports | No | F-10 |

Foreign owner details are concealed as not found. Lists filter by authenticated ownership before projection. Invalid input, conflicts and persistence failures return safe responses without stack traces, SQL, credentials or other private data.

## 8. Configuration and deployment design

### 8.1 Local configuration

The backend requires:

- `DATABASE_URL` for PostgreSQL.
- `NODE_ENV` (`development`, `test` or `production`).
- `PORT`.
- Exact `APP_ORIGIN`.
- `CSRF_SECRET` with at least 32 bytes of entropy.

Development/test databases are separate from production. Backup and recovery decisions follow [Lab 7 release safety](labs/lab-07/release-safety.md). The root environment also supplies synthetic seed passwords. Environment files are ignored and must never contain committed credentials. Prisma CLI commands and the backend use the configured database URL; migrations and seeding are explicit operations rather than application-startup side effects.

Build and runtime are separate: TypeScript is checked and the backend build emits compiled artifacts through `tsconfig.build.json`; the current development script runs `src/server.ts` with Node's watch mode. The frontend build runs TypeScript checking and emits a Vite static artifact. At the historical Sprint 1 baseline, a production process/container start command remained deployment work; the current `Dockerfile` supplies the application start command.

### 8.2 Packaging and deployment

One Cloud Run service serves the built React frontend and Express API on the same HTTPS origin; Cloud SQL PostgreSQL stores durable records and sessions. The Dockerfile defines a runtime image and a separate build/maintenance image containing migrations and seed tooling. Artifact Registry holds immutable images; Secret Manager supplies secrets and GitHub Actions uses WIF.

Normal releases run the maintenance migration/writer gate before deploying a revision without traffic, verify image/readiness, then switch traffic and run smoke checks. Startup performs neither migrations nor seed. Configuration and recovery procedures are maintained in the [deployment runbook](labs/lab-05/deployment.md) and [F-06 rollout safety](sprints/sprint-2/f06-rollout-safety.md). A traffic rollback does not undo migrations and requires a schema-compatible application revision.

## 9. Architectural decisions and dependencies

1. `EquipmentModel` describes a type; `Asset` identifies one physical unit. Availability is computed, not stored as a mutable availability flag.
2. `BorrowRequest` expresses intent; `Loan` records actual checkout. A pending request never reserves an Asset.
3. F-01 derives identity and role from a database-backed session. Client-supplied borrower IDs and roles are not authoritative.
4. Ownership is enforced in backend queries and response projections, not by hidden UI controls.
5. PostgreSQL constraints preserve unique user/asset identities, request/loan relationships, one active Loan per Asset and one pending request per Borrower/Asset pair.
6. Request creation and checkout use transactions and lock the Asset first. F-04 preserves this ordering and atomically transitions the selected request, creates the Loan and enforces active-loan exclusivity.
7. F-02 supplies selected physical Asset identity to F-03. F-04 consumes PENDING requests and supplies the real checkout-created Loans retrieved by F-03.
8. Q-02 implemented behavior: when F-04 fulfills one request and creates a Loan, competing requests remain `PENDING`. Member 2 confirmed Q-02 on November 12, 2026 in `e78dc65`: competing requests remain PENDING after checkout, the active Loan makes the Asset unavailable, and any later checkout must revalidate eligibility. The decision is recorded under SRS Q-02.
9. F-05 through F-10 depend on the shared schema and the state transitions established by F-03/F-04. Due-date, history and reporting behavior must not be inferred from Sprint 1 active-loan retrieval.
10. The frontend uses centralized hash routing and role-specific task views. Route guards are a presentation boundary; API authentication and authorization remain authoritative. Mounted inactive views preserve local drafts but must not issue reads; task activation reloads authoritative data.
11. Mutation recovery is client-side and session-scoped. The in-memory ledger blocks duplicate submissions while pending, retains uncertain outcomes without retrying writes, and permits only read-only reconciliation. A 401 restarts session validation before protected content can be shown.
