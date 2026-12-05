# BorrowBase System-Level Software Design Specification

Current synchronization note: the F-10 Reporting UI and real-mutation invalidation/stale-response coverage from PR #116 / Issue #108 are integrated in staging `e5b77ea2418b8336da9a576c1fdd0f87d721bc84`; WP-07 merged at `8dbc22262bfb3ee3deaf65117f23259384faf16e`. WP-08 PR #117 documentation head `de2db9f` has six successful checks in CI #72 (synthetic merge `4b7671b`); the prepared UAT application remains at `b706f43`. See [WP-08 evidence](sprints/sprint-3/evidence/wp08-acceptance-handoff.md) for tested-source boundaries. Manual accessibility and final acceptance remain pending; approved design requirements are unchanged.

> **Q-02 Final Decision — 12 November 2026**
>
> Confirmed by Member 2, the F-04 feature owner.
> When a Custodian fulfills one BorrowRequest, competing PENDING
> requests for the same Asset remain PENDING. They are not
> automatically cancelled or fulfilled.
>
> The Asset is unavailable while an active Loan exists.
> Any later checkout must revalidate Asset eligibility.
>
> This is the adopted Sprint 1 implementation policy.
> Its behavior is verified by TEST-F04-07 using PostgreSQL.
> This decision supersedes earlier draft references describing
> Q-02 as awaiting Member 2 confirmation.
>
## 1. System overview

BorrowBase is a browser-based equipment inventory and borrowing system for a hypothetical KMUTT Computer Engineering Department lending service. It uses synthetic users, equipment and transactions. The system boundary is:

```text
Browser UI  ->  Node.js/Express application  ->  Prisma  ->  PostgreSQL
```

The system provides persistent, access-controlled records for equipment discovery, borrowing requests, checkout, returns, history and inventory reporting. It does not integrate with real KMUTT accounts or inventory systems.

The two application actors are:

| Actor | Responsibilities | Access boundary |
|---|---|---|
| Borrower | Authenticate, view equipment, submit requests, and view own requests and active loans | Own protected records only; cannot checkout equipment, maintain inventory or view department reports |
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
| Verification | Vitest, Supertest, React Testing Library | Unit/API behavior, real PostgreSQL integration, database integrity and UI state verification |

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

The diagram shows logical boundaries. It does not imply that every feature module or cloud deployment component is already implemented.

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
| F-03 Borrowing Requests and Own Records | Create eligible `PENDING` requests, cancel only own PENDING requests, and retrieve only the authenticated Borrower's requests and active Loans | Implemented and integrated for Sprint 1; depends on F-01, F-02's selected-Asset interface and SYS-01; F-04 supplies real checked-out Loans |
| F-04 Custodian Checkout | Custodian request/loan queue, exclusive checkout with CANCELLED rejection, atomic fulfillment and department active-loan retrieval | Implemented and integrated for Sprint 1; depends on F-01, F-02, F-03 request creation and SYS-01; requires the shared Asset-lock convention |
| F-05 Returns | Record returns and recompute availability from serviceability and active-loan state | Sprint 2 planned; depends on F-04 and SYS-01 |
| F-06 Due/Overdue Management | Due-date policy, overdue calculation and upgrade/backfill of Sprint 1 Loans | Sprint 2 planned; depends on F-04 and the agreed Q-03 policy |
| F-07 Inventory Administration | Custodian maintenance of models, Assets, serviceability and historical references | Sprint 2 planned; depends on F-01, F-02, F-04 and SYS-01 |
| F-08 Catalog Search | Search and filtering by asset code, model, category and availability | Sprint 2 planned; depends on F-01, F-02 and query policy Q-04 |
| F-09 Borrowing History | Authorized completed-loan history for Borrowers and Custodians | Sprint 3 planned; depends on F-05, F-06 and SYS-01 |
| F-10 Reporting | Custodian inventory, active-loan and overdue summaries from persisted state | API integrated in PR #103; Reports UI in Issue #108; depends on F-05, F-06, F-07 and Q-04 |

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
| `Loan` | Checkout record linking a BorrowRequest, Asset, Borrower and checking-out Custodian, with checkout and optional return information |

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

The base SYS-01 migration creates the schema, foreign keys, ordinary indexes, checks and `Loan_one_active_per_asset`. Lab 7 requires a forward migration that adds the `CANCELLED` enum value, nullable `cancelledAt`, revised timestamp check and any required generated Prisma client changes. Existing PENDING/FULFILLED rows require no backfill; their `cancelledAt` is NULL. The pending-request partial unique index remains scoped to `status = 'PENDING'`, so cancellation releases the owner/Asset pair for a later request. Migration failure must leave the database unchanged; application transaction failure must roll back status/timestamp together.

Cancellation and checkout use the same transaction protocol: read the request to identify its Asset, lock the Asset first, lock and re-read the request, verify its current PENDING state and relationship, then perform one conditional transition and commit. The winner is the only successful transition; the loser receives the documented conflict and cannot create or alter a Loan, request status or timestamp. This prevents lock-order inversion and stale-state decisions.

### 4.3 Local database lifecycle

Local development uses PostgreSQL, Prisma migrations and synthetic seed data:

```bash
cp .env.example .env
cp backend/.env.example backend/.env
npm ci
npm run db:generate
npm run db:migrate
npm run db:seed
```

`DATABASE_URL` points to the local database. The seed requires synthetic `SEED_BORROWER_PASSWORD` and `SEED_CUSTODIAN_PASSWORD` values and creates `borrower@example.test`, `custodian@example.test` and synthetic equipment fixtures. Database tests use separately named disposable databases and never reset a running application database.

### 4.4 Feature extensions

F-05 records returns on the existing Loan and uses Asset-first transaction ordering. F-06 persists due dates and derives overdue state for active Loans. F-07 provides guarded Model and Asset administration while preserving referenced history. F-08 applies search and category/availability filters through the catalog query. F-09 provides read-only, role-scoped completed-loan history from existing records. F-10 uses the integrated Custodian-only consistent-snapshot API. `InventoryReport` presents its values without client aggregation; the session-keyed shell invalidates it through existing confirmed checkout, return and inventory callbacks, suspends reads while inactive and fetches on re-entry.

## Lab 7 contract delta — Issue #71

The revised F-03/F-04 contracts add persisted `CANCELLED` request state, owner-only cancellation, cancelled-checkout rejection, and mutually exclusive atomic cancellation/checkout. Part A originally made no schema change; the forward migration and application changes are now implemented and merged in PR #76 at staging `1c8029e`. [Current Lab 7 verification](labs/lab-07/implementation-plan.md#d-current-verification-evidence--26-november-2026) records passing fresh-database migration, fresh-instance persistence and both forced cancellation/checkout race outcomes. Populated-database upgrade preservation is not established by that CI run. [Release PR #79](https://github.com/thu734/Inventory-and-Borrowing-System/pull/79) subsequently merged at accepted main `7daa6a9`, included in this baseline. The linked CI snapshot does not establish production outcomes. F-01/F-02 and Sprint 2 modules are unaffected.

## 5. UI architecture

The authenticated application shell contains the BorrowBase header, session bootstrap, current-role identity, sign-out action and role-specific workspace. Protected content is not rendered until `/api/v1/auth/me` resolves.

### Existing and planned navigation

| UI area | Design |
|---|---|
| Authentication | `AuthProvider` resolves `/api/v1/auth/me` before protected content is rendered. A 401 triggers session revalidation; protected content stays hidden while the result is pending. |
| Borrower navigation | Equipment, My Requests, My Loans and History. Requests use the selected physical Asset ID and current server availability. |
| Custodian navigation | Equipment, Requests, Loans, Inventory, History and Reports. Reports reuses the centralized Custodian route guard. |
| Equipment Catalog | F-02 presents responsive Asset cards and a dedicated UUID-based detail route. Filters retain draft/applied values across detail navigation; F-03 request review reads current server availability before submission. |
| Custodian task views | Requests and Loans are distinct views. The existing inventory adapter currently serves Assets and Models; dedicated Inventory Models routing remains deferred to Issue #107. |
| Later operations | F-05 through F-09 provide returns, due/overdue behavior, inventory administration, filtering and history. F-10 provides the Custodian read-only inventory report; integrated UI acceptance remains subject to B-12/L-05. |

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

The root environment also supplies synthetic seed passwords. Environment files are ignored and must never contain committed credentials. Prisma CLI commands and the backend use the configured database URL; migrations and seeding are explicit operations rather than application-startup side effects.

Build and runtime are separate: TypeScript is checked and the backend build emits compiled artifacts through `tsconfig.build.json`; the current development script runs `src/server.ts` with Node's watch mode. The frontend build runs TypeScript checking and emits a Vite static artifact. At the historical Sprint 1 baseline, a production process/container start command remained deployment work; the current `Dockerfile` supplies the application start command.

### 8.2 Historical Sprint 1 packaging and cloud deployment plan

The following is the historical Sprint 1 delivery plan. Packaging and release automation now exist in `Dockerfile`, `.github/workflows/deploy.yml` and `deploy/release.sh`; see the [deployment guide](labs/lab-05/deployment.md). The supplied GCP pre-release checks and remaining Lab 7 gates are recorded in the [Lab 7 plan](labs/lab-07/implementation-plan.md#e-pre-release-checks-and-remaining-gates). Production verification is outside this reconciliation. At the original planning baseline, container packaging and GCP deployment were planned delivery work, not yet implemented. The intended deployment separation is:

```text
Browser
  -> HTTPS frontend static hosting/container
  -> HTTPS Node.js API service
  -> private/durable PostgreSQL service
```

A future GCP design may use a managed container runtime such as Cloud Run for the frontend/API and Cloud SQL for PostgreSQL; these are candidate services, not deployed resources in this deliverable. The deployment design must provide:

- durable PostgreSQL storage and backups;
- secret injection for `DATABASE_URL`, `CSRF_SECRET` and seed/deployment credentials;
- HTTPS and an exact production `APP_ORIGIN`;
- controlled Prisma migration execution before application rollout;
- separate development, test and production databases;
- health, logging and rollback procedures that do not expose credentials or session tokens.

No Docker image, GCP project, Cloud Run service, Cloud SQL instance or production deployment is claimed as existing.

## 9. Architectural decisions and dependencies

1. `EquipmentModel` describes a type; `Asset` identifies one physical unit. Availability is computed, not stored as a mutable availability flag.
2. `BorrowRequest` expresses intent; `Loan` records actual checkout. A pending request never reserves an Asset.
3. F-01 derives identity and role from a database-backed session. Client-supplied borrower IDs and roles are not authoritative.
4. Ownership is enforced in backend queries and response projections, not by hidden UI controls.
5. PostgreSQL constraints preserve unique user/asset identities, request/loan relationships, one active Loan per Asset and one pending request per Borrower/Asset pair.
6. Request creation and checkout use transactions and lock the Asset first. F-04 preserves this ordering and atomically transitions the selected request, creates the Loan and enforces active-loan exclusivity.
7. F-02 supplies selected physical Asset identity to F-03. F-04 consumes PENDING requests and supplies the real checkout-created Loans retrieved by F-03.
8. Q-02 implemented behavior: when F-04 fulfills one request and creates a Loan, competing requests remain `PENDING`. Member 2 confirmed Q-02 on November 12, 2026 in `e78dc65`: competing requests remain PENDING after checkout, the active Loan makes the Asset unavailable, and any later checkout must revalidate eligibility. This supersedes the earlier pending-acknowledgement wording; it does not approve unrelated security/API decisions or full release acceptance.
9. F-05 through F-10 depend on the shared schema and the state transitions established by F-03/F-04. Due-date, history and reporting behavior must not be inferred from Sprint 1 active-loan retrieval.
10. The frontend uses centralized hash routing and role-specific task views. Route guards are a presentation boundary; API authentication and authorization remain authoritative. Mounted inactive views preserve local drafts but must not issue reads; task activation reloads authoritative data.
11. Mutation recovery is client-side and session-scoped. The in-memory ledger blocks duplicate submissions while pending, retains uncertain outcomes without retrying writes, and permits only read-only reconciliation. A 401 restarts session validation before protected content can be shown.

## 10. Verification status and review limits

Current Lab 7 implementation/review and CI results are linked in Section 4. The following November 12 snapshot retains its historical limits; the newer cancellation/checkout barrier tests and focused UI accessibility tests do not establish full two-checkout synchronization, all-screen accessibility or production acceptance.

F-01–F-04 are mounted in the integrated application. The [November 12 integrated verification](sprints/sprint-1/evidence/Sprint-1-integration-verification.md) records execution at `3710af0`: 159 unique passing tests in successful runs, typechecks/builds and real browser/PostgreSQL checkout, ownership, conflict and restart checks. Application/schema/test source is unchanged through documentation baseline `21ad3e3`; this editorial audit did not rerun those checks.

The catalog still displays stale Available state immediately after checkout until Refresh Equipment. API/database availability and checkout exclusivity are correct. This is a known FR-02/FR-06 UI defect, not an approved relaxation of the availability requirement. Full keyboard/accessibility, all real-browser states, a barrier-controlled synchronized checkout race and a new full clean-checkout reproduction remain incomplete. Deployed security and later-sprint features are not verified by local evidence.

The eight-hour session, cookie, hashing and Origin/CSRF mechanisms above describe actual S1 implementation and local SRS D-11. Their description does not resolve formal review caveats retained in the earlier contracts. Q-01 duplicate rejection is explicitly approved in F-03 and Q-02 is confirmed by Member 2 in `e78dc65`; unrelated security/API approval records still require team reconciliation. The historical pending Q-03/Q-04 policy-review status is superseded by PR #73; NFR-05 now specifies the local measurement baseline selected on 28 November 2026, not a historical approval. No additional verification or release acceptance is implied.


### Sprint 3 WP-06 proposed working-tree mapping

`CustodianWorkspace` retains read/write and recovery state while `CustodianPages` presents Requests and Loans. `InventoryAdministration` owns the Asset/Model page adapter. Proposed `App.tsx` and `routes.ts` changes register direct-entry routes and retain one mounted workspace; these shared changes require Member 6 review and are not a merged release.
