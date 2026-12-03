# Sprint 3 browser verification engineering contract

Version 0.2 · Approved direction; foundation corrections for teammate review · 2 December 2026 (Asia/Bangkok)

Status: PLANNED / NOT RUN. Approval is required before dependency installation, harness implementation or application refactoring. Baseline source is `89b448e4998012b6281e96de8a7edc5edee0fe95`; no repository-native Playwright suite exists there. The Option E prototype's retained checks are mockup provenance only, not application evidence. [UI specification](../../ui-spec.md) and [integrated work packages](gate-2-contract.md) define the accompanying contract.

## 1. Foundation and proposed files

Retain Vitest, Supertest, React Testing Library, PostgreSQL and migration tests. Add exact root dev dependency **`@playwright/test@1.65.2`** only after approval. Registry metadata queried during Gate 2 reports Node `>=20`, compatible with required Node 24.14.x; verify locked installation and Chromium launch in the foundation PR. Do not install `@vitest/browser-playwright`, Bootstrap, a router or another test framework for this work. Pin through the existing root package-lock; use the Playwright-provided Chromium build. Additional browser engines are deferred unless a demonstrated requirement calls for them.

Proposed structure (these executable files do not exist yet):

```text
playwright.config.ts
scripts/e2e/prepare.mjs             # safety checks, migrations, synthetic fixtures
scripts/e2e/run.mjs                 # owned DB/app/browser process orchestration
scripts/test-postgres.mjs           # existing guarded suite orchestration
e2e/fixtures.ts                    # contexts, real auth, owned fixture handles
e2e/auth-navigation.spec.ts
e2e/borrowing-lifecycle.spec.ts
e2e/inventory.spec.ts
e2e/history.spec.ts
e2e/recovery-responsive.spec.ts
e2e/reports.spec.ts                # added with F-10, not a skipped placeholder
artifacts/sprint-3/<sha>/           # ignored review screenshots/reports
.playwright-private/               # ignored auth state/raw traces; never uploaded wholesale
```

Use accessible role/label locators and fixture Asset codes. Add stable test IDs only for genuine ambiguity, not presentation structure. Avoid selectors tied to nested workspace markup. New design-specific assertions are kept separate from baseline behavior. Do not add ignored/skipped tests to inflate coverage or hide unavailable F-10.

## 2. Isolation, configuration and lifecycle

The runner owns its environment; it must not inherit the old checkout's `.env`, `backend/.env`, default DATABASE_URL or assessed credentials. No public base-URL override is permitted for mutation tests.

| Setting | Proposed exact contract |
|---|---|
| Runtime | Node 24.14.0 (project engine `>=24.14.0 <25`), npm compatible with lockfile; foundation starts with installed npm 11.9.0 |
| Browser | Bundled Chromium; headless in CI; one worker initially |
| Browser origin | `http://127.0.0.1:5173`; frontend fixed host/port/strictPort |
| API | Loopback port 3000; `APP_ORIGIN=http://127.0.0.1:5173`, `NODE_ENV=test`, generated test-only CSRF secret |
| Database | Runner-owned disposable PostgreSQL 16 container and database `borrowbase_sys01_e2e_<runid>`; separate from all other suites |
| DB exposure | Bind only to loopback (proposed dedicated host port 15432); refuse occupied port/container name/volume; do not reuse unknown services |
| DB guard | Require explicit test opt-in, exact generated run database name, expected role, loopback connection and no host/socket override; query `current_database()`, current role and server identity before any writes |
| Base URL guard | Exact loopback origin, never `.run.app` or configurable assessed deployment; runner verifies owned PIDs and readiness before browser startup |
| Timeouts/retries | Explicit bounded readiness/test deadlines; zero retries initially, no fixed sleeps for UI readiness; wait for observed state/network/test barriers |
| Server reuse | `reuseExistingServer=false`; occupied application ports fail safely, never attach to an unknown app |
| Fixture scope | Unique run/test prefix; one independent fixture group per scenario. Declare any lifecycle steps inside one test, not cross-test dependencies |

Docker is currently unavailable, so no database or application environment has been created. The chosen disposable DB approach requires the student to start Docker Desktop/daemon. A separately proven disposable local PostgreSQL setup may be substituted only after documenting the same ownership/isolation guarantees; a responding default service alone is not authorization to mutate it.

After approval, the runner must:

1. Validate Node/config, clean source identity and free ports; create a uniquely labeled disposable container without reusing shared named volumes. Use ephemeral local credentials, never print connection strings/passwords.
2. Apply all committed migrations using the explicitly supplied disposable DATABASE_URL and generate the Prisma client from the locked source. Seed the normal application fixtures non-destructively, then add E2E-only fixtures through Prisma in this isolated DB. Do not change `prisma/seed.ts` to supply prototype data.
3. Start backend via Node on `backend/src/server.ts` with explicit environment (avoid loading an uncontrolled `.env`). Start Vite using existing dev script plus fixed host/port/strict-port flags. Backend port and proxy remain the existing 3000 arrangement.
4. Wait for real `/api/ready` and the owned Vite server, verify the exact route origin, then launch browser contexts. No app fallback DB/accounts.
5. Run scenarios against actual browser → Vite proxy → Express → PostgreSQL. Confirm applied migrations and DB identity, not readiness alone.
6. On completion/interruption/failure, close contexts, terminate only owned application child processes with bounded graceful shutdown, then remove only the runner's labeled container/volume/database. Cleanup executes in `finally`/signal paths. Preserve failure evidence before cleanup. Refuse cleanup if ownership proof fails; do not drop a database by broad prefix alone.

The existing Compose project uses fixed service/container/volume names; do not blindly invoke it as an E2E isolation mechanism. New runner creation belongs to WP-02, not Gate 2 planning.

## 3. Fixtures and real authentication

Test-only dataset: Borrower A, Borrower B, active Custodian, and isolated inactive/revoked/expired-session cases; available, maintenance and retired Assets; two competing requests; own/foreign active/returned Loans; historical null return attribution. Create valid relationships and 168-hour due dates. Use far-past/future timestamps for browser overdue displays; do not freeze production time or add test endpoints. Exact boundary testing remains in unit/PostgreSQL suites.

- Context A, B and Custodian have separate cookies. Real login uses the page form at the configured origin; invalid-login/browser validation assertions run in B-01. Helpers may reuse real login for later setup; they do not inject a pretend role.
- Mutating request setup through the API uses that context's cookie and CSRF obtained from `/api/v1/auth/me`, exact `Origin`, JSON content type and contracted body. Never send CSRF/cookie in URLs or logs.
- Owned records are verified through UI and actual API/DB assertions where needed; frontend hiding is never backend permission evidence.
- Expiry/inactivation tests alter only their owned isolated session/user fixture, then exercise real protected requests. No eight-hour wait or browser-only cookie spoofing is used to claim server expiry.
- Auth state is memory-only by default. If storage-state files improve runtime later, place them under ignored `.playwright-private/`, never Git or an uploaded artifact. Do not share mutable accounts across parallel workers. One worker is sufficient for this delivery.
- On test cleanup remove only owned rows in FK-safe order, or destroy the owned disposable DB after the run. Never reset a shared schema. Verify fixture creation failure cannot initiate tests against the default DB.

## 4. Browser scenarios and assertions

IDs below supersede the prototype's proposed scenario numbering for production planning. **B-01–B-10 are baseline behavior**, B-11 is responsive/keyboard verification, B-12 is added with F-10. Layout criteria L-01–05 are new approved-design work. Every result is NOT RUN at Gate 2.

| ID / proposed file | Starting conditions and meaningful assertions | Existing basis |
|---|---|---|
| B-01 `auth-navigation` | Anonymous: missing required input sends no login POST; wrong/inactive credentials do not create access. Real A login displays actual identity, reload retains cookie/session, logout revokes access, old session replay is rejected; expire owned session and confirm safe recovery. | AC-F01-01–04/07/09 |
| B-02 `auth-navigation` | A/Custodian separate contexts; own-role controls; supported legacy own-record links/refresh/Back/Forward. Direct Custodian API from A is 403; foreign own-detail API is same 404 as missing, with no private fields. Baseline UI has no new top-navbar assertion. | AC-F01-05; AC-F03-03–05; NFR-01 |
| B-03 `borrowing-lifecycle` | Persisted mixed Asset fixtures; real case-insensitive code/model search, exact category/availability AND filter, no-match and Clear; View Details requests selected UUID and displays contracted data; only eligible Borrower gets request action. | AC-F02-01–06; AC-F08-01–08 |
| B-04 `borrowing-lifecycle` | A submits eligible Asset once; saved own detail survives reload; B cannot retrieve it. Delayed repeat click sends one POST. Same-owner duplicate returns 409, while B can request same available Asset. A cancels only own pending request, record persists CANCELLED; repeat/fulfilled cancellation rejected unchanged. | AC-F03-01–09/10–16 |
| B-05 `borrowing-lifecycle` | Two valid pending requests for one Asset; Custodian checks out selected request. Correct borrower/asset/request, due exactly +168h, one active Loan, catalog unavailable after confirmed write; competing request remains PENDING/unavailable, repeated checkout is 409 without new Loan. | AC-F04-03–08/10–13; AC-F06-01/02; BR-03/04/10 |
| B-06 `borrowing-lifecycle` | A has own active past/future-due Loans, B a foreign Loan. My Loans/legacy own detail show only A's active records and correct Bangkok timestamps/server status. No Borrower return action; actual return endpoint denied. | AC-F03-03/04; AC-F06-03–05/08/09; NFR-01 |
| B-07 `borrowing-lifecycle` | Custodian confirms return; one write, returnedAt/receiver persisted, repeated return conflict. Fresh A active view excludes returned Loan; history includes it; same-client catalog reflects availability. Maintenance fixture remains unavailable after return. No automatic fulfillment of competitor. | AC-F05-01–10; AC-F08-06/08; AC-F09-01–04 |
| B-08 `inventory` | Real Model reference load; create Model/Asset, exact persistence, allowed edits and catalog refresh. Invalid/duplicate inputs preserve draft, immutable code cannot change, historical reassignment/active-loan retirement return safe conflict. After return, retirement succeeds while history remains. Baseline uses existing combined form; no future route expectation. | AC-F07-01–14; AC-F08-06 |
| B-09 `history` | A/B returned-only collections isolated; Custodian sees both within single department. Check required projection/order/late text, recorded actors and exact null-attribution fallback; returned Loan absent from active detail; empty/retry states. Assert APIs as well as rendered results. | AC-F09-01–06; AC-F06-08 |
| B-10 `recovery-responsive` | Controlled local request interception delays/aborts one operation while actual application processes it; verify no false success/automatic retry, safe read retry and no double write. After a possibly committed write, release/interrogate real API and reconcile. Existing mounted catalog/history stale-response tests retained. Navigation-persistent uncertainty is an L-01 extension, not claimed pre-refactor behavior. | AC-F03-09; AC-F05-10; AC-F07-12; NFR-08 |
| B-11 `recovery-responsive` | Representative auth/catalog/request/Loans/inventory/history/reports states at 360/1280; supplementary 768. Measure page overflow, accessible primary actions/labels, keyboard/focus/menu/dialog operation and long values. Baseline records genuine failures; design-specific layout expectations live under L IDs. | NFR-06; AC-F01-09; AC-F02-06; AC-F03-08; AC-F04-09 |
| B-12 `reports` | After F-10 implementation: Custodian actual report equals independent fixture oracle, zeros/empty and category order correct, read retry works. A/anonymous API 403/401; no fake metrics or client snapshot timestamp. Server snapshot race proof stays PostgreSQL-level. | AC-F10-01–06; UI-12 |

Avoid duplicated full lifecycles: B-04/05/07 may be subtests of one declared scenario with checkpoints, while negative isolated fixtures remain independent. Keep IDs attached to the assertions/results, not just filenames. Re-run impacted baseline assertions when selectors/pages change; update locators, not required outcomes. Query/detail scope and backend denial remain asserted even if UI omits unauthorized links.

## 5. New design/correction tests and RED/GREEN

| ID | New criteria; expected old-source result | File / mapping |
|---|---|---|
| L-01 | Separate role task pages and canonical route guard; legacy mapping; Back/Forward; skip link preserves route; pending/uncertain state survives route changes and drafts retain values. Old combined UI fails intended route/layout/state expectations. | `auth-navigation`, `recovery-responsive`; UI-01/02/07; UX-01/09 |
| L-02 | Deliberate desktop filter row/mobile stack and focused equipment detail context; real filter semantics unchanged. Old CSS direction/detail placement fails the approved layout target. Do not call column stacking itself a proven NFR failure. | `borrowing-lifecycle`, `recovery-responsive`; UI-03/04; UX-02/05 |
| L-03 | Inventory list vs dedicated create/edit pages, failed Model load blocks dependent create, exact form constraints/description non-clearing, no draft loss and operation recovery. | `inventory`, `recovery-responsive`; UI-05/07/10; UX-03/08/09 |
| L-04 | History primary readable fields and secondary IDs/actors; mobile labeled representation retains all contracted data. | `history`, `recovery-responsive`; UI-09/11; UX-06 |
| L-05 | Approved report composition, consistent token/control states, safe empty/error/retry and no prototype controls/disclaimers. | `reports`, visual review; UI-10/12; UX-07 |

Baseline behavioral assertions are introduced/run first against unchanged production application source. Failures are triaged honestly; known real defects receive bounded tests/fixes, not broad assertion deletion. New L tests may be authored with expected RED in their feature branch, followed by the bounded implementation and GREEN; do not require future-layout tests to pass on baseline or merge permanently failing tests into staging.

For F-10 RED, use a working authenticated fixture and existing app with the missing route; expected 200/shape must fail as an HTTP outcome, not a missing import or broken DB. For inventory initialization or navigation-loss RED, prove the observable missing behavior. Retain tested source SHA plus test/harness diff SHA, actual command, failure assertion, GREEN SHA and regression results. No manufactured aesthetic failure is used as historical defect evidence.

## 6. Responsive, screenshots and evidence

Run full critical behavior at 1280px, then the representative B-11 set at 360px and supplementary 768px. Both roles and each major list/form/detail/report must be visually covered. Preserve exact NFR-06 obligations; do not silently declare tablet mandatory or set an unapproved performance/contrast score threshold.

- Automated geometry: `document.documentElement.scrollWidth <= window.innerWidth` (allow at most 1px rounding tolerance, record any failure). Primary actions must be visible, within usable page flow and keyboard reachable; being inside a scroll container is not proof of accessibility.
- Check associated visible labels, focused control visibility, menu expansion/closure, Escape/cancel/return focus, and semantic table/card fields. No arbitrary timeout screenshots before loading settles.
- Retain screenshots for empty, populated/long text, validation and representative failure/busy/dialog states. Compare against same-width approved Option E references in `option-e/mockups/`; adapt authoritative content, not layout quality.
- Manual named reviewer checks alignment/density, clipping/overlap, badge consistency, all required fields, keyboard order, focus trapping and screen-reader semantics. Record expected/actual and version. A passed jsdom visibility assertion or prototype screenshot is insufficient.
- Snapshot tests are optional for a small stable subset after visual approval. Freeze only fixture content/locale, not production business time; do not bulk-update failing baselines without review.

Evidence per run: source commit, tree cleanliness/test diff, Node/npm/PostgreSQL/Playwright versions, exact command, DB-isolation proof (no secret), fixture identity, browser/version/viewport, pass/fail/skip counts and meaningful assertion names. Failure screenshots and Playwright traces are generated. Auth files and raw traces (which may include cookies/CSRF/login bodies) remain in ignored private storage and are **not uploaded wholesale**. CI may publish reviewed synthetic screenshots/redacted reports with short retention; export a trace only after sensitive network/auth content is removed and reviewed. By default raw CI traces are runner-local and disappear with the job; local failure traces remain available for debugging. Retaining a sanitized CI trace is a later explicit tooling decision, not an assumed safe upload. No assessed credentials enter fixtures, logs, screenshots or artifacts.

## 7. Proposed commands and CI integration

The following are **future command contracts**, not executable capabilities already added or commands run in Gate 2. The implementation PR adds these scripts and validates their help/safety behavior. Existing dependency restoration/new dependency and browser installation occur only after authorization.

```text
npm ci
npm run db:generate
npm run test:e2e:baseline       # B-01–10 against existing behavior; B-11 baseline evidence separately
npm run test:e2e               # all integrated enabled B/L tests, including report once implemented
npm run test:e2e:responsive    # representative 360/768/1280 cases
npm run test:postgres          # all existing guarded suites with separate DB allocation
```

Foundation dependency command proposed: `npm install --save-dev --save-exact @playwright/test@1.65.2`; browser installation uses that locally pinned CLI (`npx --no-install playwright install chromium`, CI with supported system dependencies). No `npx` invocation may fetch a different package silently. Lockfile changes have one assigned owner.

Add `sprint3-staging` to `.github/workflows/pr-ci.yml` PR targets **before feature PRs target it**. Add a separate Chromium browser job using owned disposable Postgres; migrate/seed/run with same guard semantics. Preserve the existing five stable required checks. Extend `CI evidence summary` dependencies/failure aggregation to include browser results, so main's existing required summary cannot succeed when required browser verification fails. Ruleset changes are not necessary for this proposal and are not authorized now. Keep direct workflow/release invocation behavior valid and record tested merge SHA and source SHA.

Add foundation and seed-preservation suites to guarded PostgreSQL CI execution, not to unguarded `npm test`. The reproduction orchestrator must respect suite-specific names and F-05's PostgreSQL-side loopback condition; reuse the current CI forwarder pattern or an equally verified local topology without weakening the guard. Preserve F-06 container-specific tests and their `F06_TEST_CONTAINER` ownership checks. Browser execution never reuses those test databases.

CI stores a per-suite result summary with failures/skips explicitly listed. Once a test is required, unavailable DB/browser is a failed gate, not an automatic skip. Browser tests continue to use real APIs/persistence; route interception is limited to documented error/delay scenarios and never used as proof of the real domain path. Normal main deployment remains through the existing reviewed pipeline only after later authorization.

## 8. Foundation acceptance gate

WP-02 is complete only when: lock compatibility/Chromium launch is observed; an unknown DB/origin/occupied server is refused before mutation; migrations and fixtures run against a proven owned disposable DB; real Borrower/Custodian login and B baseline execute; cleanup is verified after both pass and failure; traces/screenshots/secret controls are inspected; baseline behavior is recorded before production UI edits; CI targets/aggregation operate correctly; teammate review and existing regression pass. Gate 2 itself meets none of these execution conditions merely by proposing them.

Official technical references: [Playwright webServer](https://playwright.dev/docs/test-webserver), [authentication](https://playwright.dev/docs/auth), [fixtures](https://playwright.dev/docs/test-fixtures), [trace viewer](https://playwright.dev/docs/trace-viewer). Version/engine selection is based on the read-only npm registry query in Gate 2, not an installed dependency.


Foundation correction: follow [the reviewed bootstrap and baseline-defect sequence](gate-2-contract.md#foundation-approval-corrections--2-december-2026). Genuine B failures require recorded bounded correction, not weaker assertions or future-layout expectations. Playwright installation awaits express approval of WP-02 and its branch. Actual results remain separate from this plan.
