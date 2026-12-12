# BorrowBase Sprint 3 final-delivery engineering contract and plan

Version 0.2 · Approved direction; foundation corrections for teammate review · 2 December 2026 (Asia/Bangkok)

**Decision status:** The user approved Gate 2 engineering direction, UI specification, scoped CSS, compatible routing, incremental React, real-stack Playwright and eight work packages, with the corrections below. Student ownership/capacity confirmation and teammate version-control review remain pending. No feature implementation or Playwright installation is authorized at this foundation gate. This package is not implementation authorization or a claim of readiness. All future verification results are NOT RUN until identified execution occurs.

Package entry point: this file. Supporting contracts: [production UI specification](../../ui-spec.md) and [Playwright/browser test plan](browser-test-plan.md). Existing domain authority remains [SRS](../../srs.md), [System SDS](../../system-sds.md), and F-01–F-10 contracts under their sprint directories. The Gate 1 audit is retained in the conversation; this package uses its findings rather than repeating the audit.

The planning baseline below is historical. See the [recorded releases](../plan.md#recorded-releases-and-completion) and [WP-08 closeout](evidence/wp08-acceptance-handoff.md#final-acceptance-status) for executed completion and final evidence.

## 1. Verified baseline and environment

Observed on 2 December 2026, approximately 19:18 ICT. Classification: **CONFIRMED** means inspected/query result; **HISTORICAL** means retained earlier execution; **APPROVED** means the user's current design instruction; **PROPOSED** means this draft's decision; **UNVERIFIED** means no current observation establishes it.

| Item | Result / classification |
|---|---|
| Fresh remote main | **CONFIRMED:** `89b448e4998012b6281e96de8a7edc5edee0fe95`, from successful GitHub branches query and remote clone |
| New isolated clone | **CONFIRMED:** `/Users/thuthuwai/Documents/borrowbase-sprint3`, independent `.git`, branch main, clean working tree before transferring reviewed documents; temporary planning workspace preserved at `/private/tmp/borrowbase-gate2-workspace`; no dependencies/environment files copied from old checkout |
| Remote Sprint 3 work | **CONFIRMED:** no `sprint3-staging`/new Sprint 3 implementation branch returned. Existing F-09 checkpoint/historical-return fix branches remain listed; main includes assessed checkpoint |
| Old checkout | `/Users/thuthuwai/Documents/Inventory-and-Borrowing-System` retained at `ffd1ab5a628f5c24ca1650cdf2db17ec43c4a8cd`; pre-existing changes preserved. No reset, cleanup or integration of those changes |
| Project instructions | No AGENTS.md found in fresh clone; parent user/Documents AGENTS.md paths absent |
| Node/npm | **CONFIRMED:** Node `v24.14.0`, npm `11.9.0`; Node meets manifest engine `>=24.14.0 <25` |
| Locked stack | React/React DOM `19.3.1`, Vite `7.3.7`, Vitest `4.1.12`, TypeScript `5.9.3`, Prisma/client `6.19.3`, Express `5.3.0` |
| Lockfile provenance | SHA256 `d08cc17420739f850e550629b9a9cc700436c650bb40ced7e955b696a4fe6514` before any installation/change |
| Dependencies | **CONFIRMED:** fresh clone has no node_modules; nothing installed in Gate 2 |
| Docker | **BLOCKED:** CLI present; daemon socket `/Users/thuthuwai/.docker/run/docker.sock` missing/unavailable |
| PostgreSQL | Clients present; `pg_isready` on loopback ports 5432/5433 returned no response from this context. No owned isolated DB verified or created |
| Browser inspection | CUA browser access host unavailable. Prototype source and all supplied mockups inspected; no new interactive prototype or application browser run claimed |
| CI/staging | Current workflow targets main and earlier staging branches, not proposed `sprint3-staging`; five-check aggregation exists. No workflow/ruleset modification made |
| Public deployment | **HISTORICAL:** release #95, run #46274487557, revision `borrowbase-00010-qm9`, 422 passes/six successful jobs corroborated in Gate 1. No fresh GCP revision/traffic/database claim |

The permanent clone is local development storage, not a reviewed remote release. The old checkout and temporary Gate 2 planning files remain untouched. Promote contracts through the reviewed sequence below before associated implementation. Actual preparation logs/results belong under `artifacts/sprint-3/foundation-20261202/`, separately from these planning statements; do not convert planned checks into PASS.

### Blockers and student actions

| Blocker | Next action / responsible person | Work that can continue |
|---|---|---|
| Docker daemon unavailable | Student starts Docker Desktop/daemon and verifies access; Member 2 then proves runner-owned disposable PostgreSQL 16 topology after foundation authorization | Contract review, route/UI extraction planning, F-10 test design |
| Fresh clone dependencies absent | After authorization restore locked dependencies; new pinned Playwright dev dependency/browser installation belongs to reviewed foundation work | No install needed to review this package |
| Browser host unavailable | No student action required for static planning; after authorization use the proposed local Playwright harness and confirm Chromium launch | Source/mockup review remains valid with stated limits |
| Submitted Deliverable 2 PDF missing | Students supply local path/document link if available; reconcile its claims against release #95 before final report reuse | Gate 1 source/CI findings remain usable |
| Student exam capacity/independent tester slot unknown | Both confirm focused hours and arrange tester availability privately; no messages sent by the agent | Parallel bounded product work after approval |
| Current GCP state unverified | Release coordinator later supplies authorized read-only revision/digest/traffic/config evidence; do not infer runtime health from main | All isolated development planning |

Do not copy old `.env`, assessed credentials, untracked Lab drafts or node_modules into the clone. Do not start/modify the assessed DB to unblock local tests. The old origin-related diff is not part of Sprint 3 by default; the isolated test runner uses an explicit exact origin instead.

## 2. Option E reconciliation and decisions

Source ZIP: `/Users/thuthuwai/Downloads/BorrowBase-Option-E-Design.zip`, SHA256 `09afef944599b2f6bd2dff4e2fb08a2ec42fcdd797dbe70bf1e126cfdcd174c5`. Inspected README, screen map, UI draft, verification plan, references, prototype HTML/CSS/JS and 18 desktop/14 mobile/one tablet images. Approved mockups are copied under [option-e/mockups](option-e/mockups/); prototype code is kept outside production source.

| Prototype element | Production resolution / authority |
|---|---|
| Horizontal navbar, separate task destinations, dedicated inventory forms, Indigo hierarchy | **APPROVED:** implement the exact Borrower four/Custodian six destinations from user request; Requests and Loans stay separate |
| Preview roles/accounts, reset, simulated mutations/localStorage records, fixed dates and footer | **EXCLUDE:** actual session/API/persistent data only; no role switch or copied simulation code |
| Catalog category dropdown from synthetic Models | Exact-text category input with helper text. Borrowers lack an authoritative complete category list; no new endpoint or privileged read |
| Catalog/detail cards | Keep only existing AssetDTO fields. Detail GET retained; focused dedicated detail page replaces duplicate below-list presentation |
| Prototype request confirmation | One selected-Asset review/submit page compatible with existing `#request?...`; no extra second confirmation or new request fields |
| Custodian pending-only mock | Preserve Pending/All and existing request-detail retrieval; include all terminal request states and timestamps where DTO supplies them |
| Model ID/history flags on mock Assets | Actual AssetDTO omits these. Edit shows current Model text and Keep current Model; sends replacement UUID only on explicit selection. Server decides history restrictions; no guessed lock flag |
| Optional description in create/edit | Omit blank on create; preserve omitted PATCH fields; nonblank description cannot be cleared under current F-07 contract. Correct prototype behavior/copy rather than change API |
| History compact columns | Keep required fields and exact null-return fallback; secondary identifier disclosure retains Loan/request/Asset and actor IDs; no history detail endpoint |
| Report metric cards plus tables | Four cards are presentation of the exact approved F-10 fields, not new metrics/dashboard functionality. Clarify F-10 presentation wording during review |
| Sample report snapshot timestamp | No `snapshotAt` in response: remove fake timestamp. Optional client receipt time labeled Retrieved at, not server snapshot time |
| Prototype timeout errors/focus/validation | Follow production persistent uncertainty/error, exact field bounds, safe dialog and route/draft rules in ui-spec; do not copy prototype omissions |
| Earlier prototype Playwright pass claims | Historical prototype-only evidence; cannot satisfy production tests, NFRs or independent UAT |

### Architecture/dependency decision (proposed)

Retain React/TypeScript/Vite and **scoped custom CSS**. Option E itself needs no Bootstrap runtime. Bootstrap CSS is compatible in principle but introduces collisions with `.card`, form/input/button globals, import order and screenshots. React-Bootstrap/library migration adds no necessary capability. No Bootstrap, router, icon package or external state framework is planned. Reconsider only on concrete implementation evidence and separate review.

Central hash routing preserves legacy links, backed by one route table, role guard and stable shell. Existing AuthProvider/API client remain. Add a small shell-level mutation/draft/invalidation coordinator, not a generic application framework: keep synchronous write guards, session-generation tokens, pending/uncertain outcomes and relevant form state across unmount. Read hooks retain stale-response generation protection. UI-spec defines exact route/field/state behavior.

Proposed extraction paths (names may be refined without changing scope):

```text
frontend/src/app/App.tsx                   # shell composition; sole integration owner Member 6
frontend/src/app/routes.ts                 # canonical parser + legacy mapping
frontend/src/app/OperationProvider.tsx     # small session-scoped write/draft/invalidation owner
frontend/src/components/AppHeader.tsx
frontend/src/components/PageHeader.tsx
frontend/src/components/Feedback.tsx
frontend/src/components/ConfirmDialog.tsx
frontend/src/features/catalog/EquipmentCatalog.tsx
frontend/src/features/catalog/EquipmentDetailPage.tsx
frontend/src/features/borrowing/RequestReviewPage.tsx
frontend/src/features/borrowing/MyRequestsPage.tsx
frontend/src/features/borrowing/MyLoansPage.tsx
frontend/src/features/custodian/RequestsPage.tsx
frontend/src/features/custodian/LoansPage.tsx
frontend/src/features/inventory/InventoryAssetsPage.tsx
frontend/src/features/inventory/InventoryModelsPage.tsx
frontend/src/features/inventory/AssetFormPage.tsx
frontend/src/features/inventory/ModelFormPage.tsx
frontend/src/features/loans/CompletedHistory.tsx
frontend/src/features/reports/InventoryReportPage.tsx
```

Reuse existing form functions, date formatting, API calls, cancellation/checkout/return logic and assertions before extracting. Do not replace whole feature logic with prototype JS. Old role workspace components may temporarily compose extracted pages or remain adapters until tests prove safe removal; no forced deletion merely for new structure. Existing deep-link detail functions stay available. The production API fallback already exists in `backend/src/app.ts`; test actual built frontend routing as well as its fixture-based server test.

### Gate 1 correction mapping

| Finding | Bounded correction / files | Regression risk / evidence |
|---|---|---|
| UX-01 | App/routes/header + separate feature pages; no section-scroll navigation | High: mounting/session/deep links; UI-01/02, B-01/02, L-01 |
| UX-02 | Scope `frontend/src/styles/global.css` form rules; explicit catalog row/stack direction in `catalog.css` | Medium: login/inventory CSS; UI-03, L-02, 360/768/1280 screenshots |
| UX-03 | Inventory pages load Models before enabling dependent form; separate load/error/empty states | Medium: direct-entry/missing-reference behavior; UI-05, B-08/L-03 |
| UX-04 | Shell invalidation + feature read hooks refetch affected views/re-entry; preserve filters | High: stale reads/success timing; UI-06, existing `f08.refresh.ui.test.tsx` + B-05/07/08/09 |
| UX-05 | EquipmentDetailPage fetches selected UUID in focused page with contextual permitted action | Medium: handoff/access; UI-04, B-03/04; preserve F-02 detail GET |
| UX-06 | CompletedHistory primary columns/cards + accessible identifier/actor expansion | Medium: accidental hidden fields/ownership; UI-09, B-09/11/L-04 |
| UX-07 | Shared existing Indigo tokens/buttons/badges, scoped presentation components | Low/medium: cross-screen cascade; UI-10, visual review/L-05 |
| UX-08 | Retain exact F-07 bounds; consistent required/error/read-only/textarea states | Medium: PATCH omission/non-clearing/legacy values; B-08/L-03 + current F-07 tests |
| UX-09 | Central route table, compatible aliases, stable write/draft owner and focus rules | High: uncertain duplicate/draft loss; UI-02/07, B-10/L-01 |

The prior mounted-catalog callback fix already exists and its combined tests must remain. This work extends synchronization to separated task views; it must not reintroduce the older defect or claim it is newly fixed without distinguishing the baseline.

## 3. Mandatory behavior protection

| Protected behavior | Existing authoritative implementation / tests | Additional proof |
|---|---|---|
| Session, RBAC, ownership, Origin/CSRF | `backend/src/app.ts`, auth/borrowing routes/store; auth and F-03 PostgreSQL/API tests | B-01/02/04/06/09; final deployed cookie/log checks |
| Non-reserving requests, same-owner pending uniqueness | Borrowing store, pending partial index; `f03.postgres.test.ts` | B-04/05, no misleading UI reservation count |
| Owner-only cancellation, terminal states, mutual exclusion | F-03/F-04 revision 1.2, Asset-first locks; `f04.postgres.test.ts` forced cancellation/checkout winners | B-04/05 plus preserved race assertions |
| Competing PENDING requests and exclusive active Loan | Custodian store/rules, partial Loan index; F-04 tests | B-05 and controlled two-checkout NFR-04 test |
| Atomic return/time/receiver, serviceability unchanged | `f05.postgres.test.ts` security/rollback/forced ordering | B-07 plus actual process restart/history |
| 168 hours, strict overdue equality, UTC/Bangkok | F-06 rules/migrations, `f06.*` tests and `LoanTiming.tsx` | B-06; NFR-05 uses real server-derived values |
| Code immutable/non-reused, no historical reassignment/active-loan retirement | Inventory routes/store, F-07 PostgreSQL cases | B-08 and form boundary/PATCH regression |
| Historical null attribution and completed-only scope | Borrowing/Custodian history queries; `f06.loans.postgres.test.ts`, `f09.history.ui.test.tsx` | B-09; F09-06 restart/UAT |
| Confirmed-write refresh, stale-result rejection, no auto-repeat | App callbacks, generation refs, combined F08/F09 UI tests | Explicit invalidation map in ui-spec; B-10/L-01 |
| Durable DB, preserving migration/seed | Five migrations, seed/foundation/migration tests | Guarded complete execution, restart/redeploy evidence |

Keep all meaningful existing assertions enabled. When component entrypoints/locators legitimately change, preserve domain expectations and review test diffs. No business rule is moved into the client or relaxed to fit a mockup. Server-derived `overdue`/report aggregates remain authoritative; no automatic time-boundary polling requirement is added.

## 4. Work packages and proposed Issues/branches

No remote Issue/PR/branch is created in Gate 2. Reuse **Issue #90** for navigation/layout and link related bounded packages; verify existing Issues before creating duplicates. New Issue numbers are intentionally unassigned. All implementation targets proposed `sprint3-staging`, created from fresh main after approval. Peer review is by the other student; neither approves own work. Estimates are total person-hours including focused review, excluding waiting for external access/testers; refine against exam capacity.

| Package / branch | Objective and bounded scope | Owner / reviewer | Depends / estimate |
|---|---|---|---|
| WP-01 `chore/s3-development-foundation` | Proven isolated development/guarded PostgreSQL reproduction; CI staging allowlist, foundation/seed suites | Member 2 / Member 6 | Approved contract + Docker; 4–6h |
| WP-02 `test/s3-browser-baseline` | Pinned Playwright foundation, real-stack baseline, privacy/lifecycle controls and CI aggregation | Member 6 / Member 2 | WP-01 isolation; 8–11h |
| WP-03 `feature/f10-inventory-reporting` | Custodian snapshot report API/query, exact tests and report UI per shared spec | Member 2 / Member 6 | Reviewed F-10; can start with WP-01, no dependency on redesigned shell; 8–11h |
| WP-04 `refactor/s3-task-navigation` (Issue #90) | Shell, hash/legacy routing, operation/draft ownership, shared primitives and CSS scope | Member 6 / Member 2 | WP-02 baseline GREEN; 6–8h |
| WP-05 `refactor/s3-borrower-equipment-history` | Catalog/detail/request review, Borrower requests/My Loans and shared history presentation | Member 6 / Member 2 | WP-04 shared seams; 6–9h |
| WP-06 `refactor/s3-custodian-inventory` | Separate Custodian Requests/Loans and dedicated Assets/Models forms, correct initialization/invalidation | Member 2 / Member 6 | WP-04 shared seams; parallel WP-05; 7–10h |
| WP-07 `test/s3-system-acceptance` | F-09 closure, NFR-04/05/06 and other residual system checks on integrated candidate | Member 2 lead; Member 6 browser/history / mutual review | Backend measurements begin after WP-03; final pass after WP-05/06; 7–10h |
| WP-08 `docs/s3-final-handoff` + reviewed release PR | Current docs/DoD/defect register, independent UAT/retests, release provenance, final PDF and <=4m video | Both; Member 6 document assembly, Member 2 release evidence; independent acceptance by external testers | Incremental collection throughout; final result after integrated freeze; 9–12h |

Total planning envelope **55–77 person-hours**. This redistributes Custodian/inventory UI to Member 2; assigning every screen plus browser/state foundation to Member 6 would be unbalanced. Both still contribute requirements, tests, implementation, review and release explanation. If capacity cannot support this envelope, retain Option E's shell/task separation and functional forms but reduce optional visual refinements/snapshots; do not cut F-10, My Loans, permissions, persistence or final acceptance.

### WP-01 completion contract

- AC: pristine source baseline captured; owned disposable DB confirmed; one documented command runs each existing guarded PostgreSQL suite with correct database/fixture; no shared DB reuse; dependency restoration/build/typecheck reproduced; foundation and seed-preservation suites executed and included in CI; `sprint3-staging` target checks activate.
- Planned tests: existing `auth`, F02/03/04/05/06-checkout/06-loans/07 PostgreSQL suites; `prisma/tests/foundation.test.ts`; `prisma/seed-tests/seed.postgres.test.ts`; F-06 migration/rollout container tests; existing backend non-PG/UI/deployment-script tests. Safety tests refuse wrong DB/origin/host overrides and ownership-less cleanup.
- Changes: proposed `scripts/test-postgres.mjs`, root scripts/README, CI and ignored local config. No domain/schema/seed reset. Preserve F-05 server-side loopback guard; existing CI already documents a forwarding solution.
- Risk/evidence: accidentally executing against default DB is critical. Capture database identity/owned-resource proof, exact commands, all counts/skips, clean build and teardown. Integrate only after Member 6 reviews guard behavior and all required jobs pass.

### WP-02 completion contract

- AC/tests: [browser plan](browser-test-plan.md) foundation acceptance gate and baseline B-01–10; B-11 records current NFR evidence. Source behavior is baselined before UI production edits. No false pass from mocked success, unknown running server or skipped required suite.
- Changes: root dev dependency/lock, Playwright config, E2E runner/fixtures/specs, ignored artifacts, browser CI job/summary. Member 6 owns package/lock edits; Member 2 coordinates WP-01 root/CI changes before integration.
- Risk/evidence: real login/CSRF, secret-bearing artifacts, persistent fixture contamination and timing flakiness. Retain exact baseline source + harness/test identity, real DB outcomes and failure cleanup proof. Do not integrate new-layout RED tests until corresponding implementation is GREEN.

### WP-03 F-10 implementation-ready contract

Retain [F-10 AC/STS](contracts/F-10-inventory-reporting.md), FR-12 and BR-02/06/08/11. Proposed minimal backend extension: add an inventory-report query method to existing `PrismaCustodianStore`/interface in `backend/src/modules/custodian/custodian.store.ts`, expose in `custodian.routes.ts` with existing guards. Do not add persisted report tables, schema changes or reporting cache. Adjust test-double interfaces explicitly without weakening old assertions. If a small isolated query helper reduces the large file, it remains a non-persistent query responsibility, not a new subsystem.

- GET `/api/v1/custodian/reports/inventory`, no query parameters. Anonymous/inactive/invalid 401; Borrower 403; any nonempty query 400 INVALID_INPUT; sanitized persistence failure. No writes.
- Response remains `200 {data:{totalAssets,byCategory,byServiceability,availableAssets,activeLoans,overdueLoans}}`. Category rows `{category,count}` ascending by category; serviceability object has all three keys including zero. Nonnegative integer counts; empty inventory returns zeros/empty categories.
- All aggregates execute within **one PostgreSQL RepeatableRead transaction** and use **one captured server Date** for `returnedAt IS NULL AND dueAt < now`. Capture time once for that report operation; do not recalculate between queries or use client time. Available Assets satisfy SERVICEABLE with no active Loan. No sum over joined Loan history that duplicates Assets.
- Invariants: serviceability sum = total; category sum = total; available and active-loaned Assets disjoint but need not exhaust total; overdue <= active. Active uniqueness makes active Loan count equal active-loaned Asset count. Reports must include maintenance/retired unloaned Assets in totals without falsely adding them to available.
- Add `backend/tests/f10.postgres.test.ts`, `frontend/src/features/reports/InventoryReportPage.tsx` and its UI test. Frontend uses existing API client/guards, ui-spec S-11, exact metrics only. It can be reviewed standalone with real/fixture query data while Member 6 later registers its route in App; no dependency on the entire UI redesign.
- Tests: TEST-F10-01–03 exact projection/order/zero/mixed-state/permissions/unknown-query/no-write; TEST-F10-04 deterministic report/read vs committed checkout/return/serviceability change. Pause the reader after its first snapshot-establishing aggregate, commit a real competing transaction on another connection, then resume; returned fields match one known snapshot, never a mixture. Use test-owned query interception/barrier, bounded waits and independent clients; no production bypass/test endpoint.
- TEST-F10-05 component loading/empty/error/retry plus B-12 actual browser; TEST-F10-06 exact NFR-05 measurement below. RED verifies missing HTTP behavior with otherwise working app/auth/DB, not missing-module compilation failure.
- Completion evidence: RED/GREEN, full F-01–09 regression, persisted oracle comparisons and zero-write checks, controlled snapshot run, UI/browser results, NFR measurement, reviewed PR and staging merge. Risk is inconsistent/duplicated aggregates or data leakage; passing visual cards alone cannot accept F-10.

### WP-04/05/06 UI completion contracts

- AC: ui-spec UI-01–12 and UX correction table; exact user role navigation; owned My Loans mandatory; no Borrower returns; all existing retrieval/detail and mutation capabilities retained. WP-04 owns UI-01/02/07 and shared style seam; WP-05 owns UI-03/04/08/09; WP-06 owns UI-05/06/10. UI-11 spans all; WP-03 owns UI-12.
- Tests: keep existing auth, catalog, F03, Custodian F05/F07/F08 refresh, F06 Loans and F09 history assertions, adapted to extracted public entrypoints. Add L-01–05 and real B journeys. RED/GREEN tied to one bounded correction; no removal of required assertions to fit new markup.
- Changes: frontend paths in section 2 plus scoped global/feature CSS and UI tests. Shared API client may gain optional GET cancellation only if needed; writes retain existing semantics and no auto-retry. Backend/domain/schema changes are excluded from these UI packages.
- Evidence: reviewer traces one role journey per package, all affected B/L results, pending/uncertain/draft navigation proof, screenshots at approved widths, checklist and feature AC links. Highest risk is lost operation state/invalidation or duplicate submission; preserve original in-flight refs until replacement is proven.

### WP-07 residual verification completion contract

| Obligation | Planned execution / completion criterion | Evidence / owner |
|---|---|---|
| F09-01–06 | Re-run existing scope/order/null attribution assertions; actual API process terminate/restart with same isolated DB, different PID and fresh HTTP connection, retrieve exact returned Loan + history under both roles; UI empty/error/retry/responsive and independent acceptance | Proposed `backend/tests/f09.restart.postgres.test.ts` with its own guarded DB and explicit runner/CI invocation, B-07/09; Member 6 browser/history, Member 2 process/DB; existing `f06.loans.postgres.test.ts` and `f09.history.ui.test.tsx` retained |
| NFR-04 | Extend F-04 with controlled two-checkout contention: external owned Asset lock; start two authorized independent transactions; prove both reach lock wait, release barrier, assert 201/409, one active Loan, only winner fulfilled and loser unchanged. Bounded timeout/cleanup, no sleeps as race proof | `backend/tests/f04.postgres.test.ts`; preserve rollback and cancellation/return barriers; Member 2 |
| NFR-05 | Exact fixture/measurement below, four endpoints, no threshold changes | Proposed `scripts/performance/nfr05.mjs`, future `npm run test:performance` script and stored timings; Member 2 / Member 6 review |
| NFR-06 | B-11, Option E comparisons, keyboard/menu/dialog/all-screen review at 360/1280 + supplementary768 | Member 6 leads; Member 2 reviews; named manual checklist |
| NFR-01/02 | Full new report and retained endpoint access/ownership/Origin/CSRF/session matrix; inspect production HTTPS cookie/no-store and response/log secrecy through authorized final checks | Existing/new security tests + final deployment observations; both |
| NFR-03/07 | Fresh migration/seed twice without altered identities/domain rows; actual restart/recreate with same durable DB; final release before/after persistence across real new-revision rollout | Foundation/seed suites and restart evidence; Member 2, final release coordinator |
| NFR-08 | Invalid/denied/rollback and safe network/unreadable-write recovery, no partial state/false success/auto-repeat | Existing API/PG/UI + B-10/L-01; both |
| NFR-09 | Independent clean clone, npm ci, generate/migrate/seed, build/tests via documented guarded runner and Docker commands; exact versions/secret-free examples | Member 6 executes Member 2's instructions; preserve failures and corrections |

NFR-05 contract is unchanged: **100 Assets / 500 Loans**, all serviceability states, **20 active on distinct Assets, 10 overdue, 480 returned**. Borrower test identity owns active Loans. Measure `/api/v1/assets`, `/api/v1/me/loans`, `/api/v1/custodian/loans`, `/api/v1/custodian/reports/inventory` under appropriate pre-authenticated sessions. Per endpoint: **two concurrent readers, 10 warm-ups total, then 100 measured requests total** (not 100 per reader). Measure monotonic full HTTP request through JSON-body receipt, excluding login/setup. Sort 100 samples; observation 95 is p95, **<=1000ms**, zero unexpected errors and correct results on every request. Record hardware/OS, Node/npm/PostgreSQL, source/version, fixture oracle, concurrency, all individual timings/errors and nearest-rank computation.

A proposed deterministic fixture distribution may use 80 serviceable (60 available, 20 active), 10 maintenance, 10 retired, four nonempty categories, with A/B owning 10 active each including five overdue each. These distribution details are test setup choices, not new product requirements. Generate relative past/future dates far from the measurement window; dueAt remains checkedOutAt+168h. Returned history is valid and counted once. Validate actual fixture cardinalities and oracle before timing; do not time mocked handlers or an in-process unit call as HTTP performance.

Existing vulnerability observations are historical. Re-run authorized dependency/image triage, distinguish runtime from build/migration packages and document disposition; no automatic major Prisma upgrade or required new scanning service. Keep recovery compatibility explicit: pre-cancellation/due-date app rollback is not automatically safe. Existing untested restore/roll-forward limitations remain disclosed; do not perform a destructive restore over assessed data to manufacture evidence.

WP-07 complete only when every listed target has actual final-candidate result/version or an explicitly disclosed blocking/incomplete status. Honest disclosure is not acceptance of missing mandatory behavior.

### WP-08 final evidence and release completion contract

- Reuse relevant Lab 6 cases, add changed/new S2/S3 paths (return/admin/history/report/navigation). External testers record name, role, starting data, expected/actual, release SHA/revision and acceptance/disposition. Developer self-check is not independent UAT. Arrange availability early; affected fixes receive external re-tests.
- Retain two meaningful Issue/PR chains from different sprints with real contract-before-code/test sequence, authors/reviewers, substantive review and staging/main integration. Verify missing review provenance; do not manufacture historical RED commands or sign-offs. Future work preserves real RED/GREEN output as it happens.
- Final regression and NFR/browser results identify final source. Stage integration tests before release, then reviewed main PR through existing pipeline. No deployment is authorized in Gate 2. Build/test/deploy same reviewed release; record main SHA, run, migration outcome, application/maintenance digests, revision, traffic and smoke.
- For deployed persistence, create/identify authorized synthetic records before the actual final new-revision rollout and retrieve the exact records/identity fields afterward. Traffic-only switch to an existing revision is not proof of process restart. Automated mutation E2E never targets the assessed database. Local actual PID/container recreation tests remain separately identified.
- Freeze the deployed application before final evidence/video. Later code fixes require relevant regression, deployment and affected UAT/video/evidence updates. Use the [WP-08 closeout checklist](evidence/wp08-acceptance-handoff.md#final-release-and-uat-checklist) for the documentation-only PR and release identity.
- Produce one self-contained PDF with complete required specifications/AC/STS in appendices, navigation/page references, exact results, defects/debt, contribution/AI-use and safe setup. Video <=4 minutes unless lecturer clarifies; both present together and show actual deployed behavior/version, a rule rejection, persistence and known limitations. YouTube link access/timestamps must be checked by a second person. This is a future deliverable, not generated in Gate 2.

## 5. Integration ownership and gates

1. Both approve this draft and affected F-10/UI clarifications. Record bounded Issue scope before code. Create sprint3-staging from rechecked main after approval; preserve assessed SHA/history.
2. WP-01 enables CI target/guarded DB setup. WP-02 baseline proceeds in parallel with WP-03 F-10 backend. F-10 does not wait for the new shell.
3. Capture B baseline before WP-04 changes production frontend. Agree shared route/page props, mutation outcomes and invalidation keys; Member 6 owns App/routes/OperationProvider/shared CSS and root Playwright package/lock changes.
4. Member 2 owns backend/report paths and its page, then Custodian/inventory extraction. Member 6 owns catalog/Borrower/history and shared shell. Give both students the reviewed interface early so most edits are new feature-specific files.
5. Integrate WP-04 foundation, then WP-05/WP-06 in small reviewed PRs. Member 6 performs route registration after page contracts are reviewed; Member 2 supplies named exports/props without competing App edits. Coordinate CI/root scripts in a dedicated foundation PR. Traceability has one assembly owner (Member 6), with Member 2 reviewing test/results rows.
6. Every feature PR: affected lower-level tests, complete existing regression as configured, typecheck/build, real PG where required, browser relevant B/L, honest count/skip record, teammate review, staging integration. Required CI remains enabled; aggregate includes browser. No push/main ruleset change now.
7. Integrated freeze: full guarded regression + F-10/NFR/clean reproduction + visual/manual review, then the reviewed release. Known critical defects and missing mandatory behavior block rollout.
8. Final release: independently reviewed staging-to-main PR and existing pipeline, authorized cloud checks/persistence, independent UAT and affected retests on the serving revision, and final report/video identity. Ruleset policy is not bypassed to recover schedule.

Shared-file collision protocol: announce ownership before touching App/workspaces/manifests/lock/CI/traceability; land common seams first; rebase/merge onto reviewed staging; review conflicts at behavior level and rerun impacted tests. Do not cherry-pick old local changes by default. If a concrete defect requires equivalent work, implement/review the minimal change from the fresh baseline and preserve its provenance.

## 6. Necessary document deltas

These are proposed revisions to existing documents for later reviewed work, not retroactive changes to retained results. Gate 2 adds only draft docs/design references; no existing tracked file is rewritten.

| Document | Exact required reconciliation |
|---|---|
| `docs/srs.md` | Preserve FR/BR/NFR IDs/thresholds and approved cancellation/due/inventory/report policies. Update obsolete implementation/deployment-pending wording only where current evidence supports it; UI direction references ui-spec. Do not silently change scope |
| `docs/features.md` | Current F01–F10/SYS01–02 state/owner/remaining AC; supersede old stale-catalog defect claim, retain dated historical assessment |
| `docs/system-sds.md` | Current single service/static frontend + durable DB, actual five migrations/writer guard, task routes and state/invalidation ownership, report snapshot query; distinguish history from current deployment |
| `docs/sprints/plan.md` | Link this approved Sprint 3 package, actual owners/dates/integration gates; preserve S1/S2 allocation and history |
| F01–F08 contracts | UI/navigation/screen changes and test-path mappings only; preserve API/security/domain expectations. Explicit F-02 detail/selection compatibility and F-07 description/PATCH behavior |
| F09 contract | Record actual closure of process-restart/browser/UAT AC-F09-06, projection/null policy and revised secondary-field layout; no new endpoint |
| F10 contract | Review selected interface/performance baseline and clarify cards+summary tables are read-only presentation, no persisted reporting store/new dashboard; then implementation/test results |
| `docs/traceability.md` | One current requirement→feature/sprint→AC/target→planned/actual test/measurement→PASS/FAIL/SKIPPED/INCOMPLETE→version matrix. Supersede contradictory stale current rows while retaining dated history |
| `README.md`, Lab 5 runbooks | Current features; exact-origin launch; pinned install; guarded per-suite DB runner incl foundation/seed; Docker/service setup and migration/seed preservation; no single-DATABASE_URL claim for all PG suites |
| Product DoD / defects/debt | Add final product-wide evidence review in Sprint 3 contract/plan rather than duplicate another broad spec; update existing defect register or one clearly labeled Sprint 3 section. Missing F-10 is unfinished scope, not technical debt |
| `docs/ui-spec.md` | New product-wide Option E production contract; current draft in this package |

Final DoD: all required behavior/AC implemented; all meaningful required tests enabled and executed; NFR targets measured; current API/data/UI contracts conform; no unresolved critical accepted defect; substantive peer review/staging/main chain; independent UAT/re-tests; reproducible clean setup/Docker/migration/seed; durable deployed version corresponding to final SHA; current complete documents; final PDF/video accessible; limitations and failed/skipped checks disclosed. No test count or green CI icon alone establishes this DoD.

## 7. Schedule and assessment evidence

Deadline **13 December 2026 at 23:59 Asia/Bangkok**. Exams occupy 1–11 December; do not assume full working days. The remaining window needs roughly 55–77 person-hours total. Both students confirm capacity at Gate 2; dates below are targets, not claims of available hours.

| Date | Parallel deliverables / gate |
|---|---|
| 2 December evening | Review this package, resolve decisions, assign file ownership and external tester slot; Docker/manual environment actions |
| 3–4 December | WP-01 guarded foundation; WP-02 real-auth/critical baseline; WP-03 report RED/query implementation independently |
| 5–6 December | Baseline GREEN captured; F-10 API/snapshot tests/report page; WP-04 central shell/state/routing and first reviewed task pages |
| 7–9 December | WP-05/WP-06 parallel extraction, preserved regression, responsive samples and report integration; NFR-04/05 preparations/results |
| 10 December | Feature freeze; complete integrated checks, clean reproduction, all-screen visual/keyboard review; candidate independent UAT begins |
| 11 December | Correct prioritized defects, affected re-tests, full final-candidate results; document/evidence assembly in parallel |
| 12 December | Reviewed accepted main release through pipeline, revision/digest/traffic/persistence checks, independent final-version re-tests; freeze assessed version and record video |
| 13 December | PDF appendices/navigation/evidence reconciliation, video/access check by other student, submission buffer before23:59 |

If baseline is not stable by 6 December or F-10 is not integrated by 9 December, reduce optional polish immediately and reallocate together. Keep approved task separation, existing functional safeguards, mandatory reporting and final acceptance. Do not reserve primary implementation for 12–13 December. External UAT unavailability must be escalated to lecturer/TA by students early enough to arrange independent alternatives; no substitute self-approval.

| Final rubric | Required deliverable/evidence | Package owner / gate |
|---|---|---|
| A Product35 | F01–10 completion table, actual integrated lifecycle/report, rejection/access/durable retrieval on final version | WP03/05/06/07; both |
| B Process15 | Two Issue/PR chains from different sprints, substantive independent review, TDD, staging/main releases and both contributions | WP08 with history verified; both |
| C Traceability20 | Complete final SRS/inventory/SDS/contracts/AC/STS, all FR/BR/important NFR actual results/version, approved change history | WP07/08; Member6 assembly, Member2 reconciliation |
| D QA/DoD20 | Final regression/browser/NFR, independent UAT/retests, defects/debt, Docker/setup/migration/seed and final deployment/restart evidence | WP01/02/07/08; both/external testers |
| E Video10 | <=4m actual final deployed program, both presenting together, important rule and failure, version/YouTube access/timestamps | WP08; both |

Sprint 3 follows the Final Project Delivery specification (Parts A–E), the Theme 2 Group Project Specifications and the approved BorrowBase engineering contracts. TokTickIT Labs 1–4 serve as engineering methodology references.

## 8. Review decisions and stopping gate

Approve or revise these **concrete proposals**, without reopening the approved visual direction:

1. Scoped custom CSS, central compatible hash router and small shell-level operation/draft/invalidation coordinator; no new production UI/state dependency.
2. Exact screen/field/adaptation rules and UI-01–12, including category text, Keep current Model, non-clearing description, secondary history IDs and receipt-time report label. F-10 cards are existing metrics presentation.
3. Pinned Playwright1.65.2/Chromium, disposable Postgres topology and B/L plan; approval for later foundation installation/execution is separate from this drafting task.
4. Eight bounded packages, redistributed Custodian/inventory UI ownership, 55–77h capacity assumption, shared-file ownership, proposed sprint3-staging and CI aggregation sequence.
5. Review the already selected F-10 interface/performance details under normal contract process; retain NFR-04/05/06 targets exactly. Do not attribute post-PR73 interface details to that historical approval.
6. Student-confirmed external tester/release-coordinator availability, submitted Deliverable2 report source, final evidence dates and four-minute video plan.

Gate 2 completion means this package is internally reconciled and reviewable. It does **not** mean source is ready to ship, environment is ready to test, dependencies may now be installed, or implementations/deployment are authorized. No remote Issues/PRs, push, merge, cloud/database changes or implementation occurred. After human review, the next authorization can explicitly cover development foundation, real-stack browser baseline and bounded feature/UI packages.


## Foundation approval corrections — 2 December 2026

These targeted corrections supersede conflicting draft sequencing/readiness wording above.

### Exact initial Issue / branch / PR sequence (proposed; no remote action taken)

1. **Issue S3-BOOT (number unassigned): reviewed contracts and CI target bootstrap.** Branch `chore/s3-contract-ci-bootstrap` from reverified remote main. Transfer only these reviewed contracts/design references and add `sprint3-staging` to the existing workflow PR allowlist; no app behavior/dependency change. PR target is existing **`sprint2-staging`**, already recognized by CI. Run all existing five checks on the PR merge result, including real disposable PostgreSQL and Docker, and record exact results. Teammate reviews contract/test plan and workflow diff substantively before merge. If test infrastructure is unavailable, the PR remains unmerged; no skipped checks or bypass. Verify its app-source diff excludes unrelated work. A local branch/PR text may be prepared; push/remote creation/merge needs later authorization.
2. After authorized reviewed bootstrap merge, create **`sprint3-staging` from that exact merged commit**, containing main baseline plus reviewed docs/CI allowlist. Do not route bootstrap through main: main automatically deploys. The reviewed branch creation is an integration operation, not an implementation release. Reconcile any intervening main commits before proceeding.
3. **Issue S3-FOUND (WP-01): isolated database/test reproduction and complete existing CI coverage.** Branch `chore/s3-development-foundation` from sprint3-staging; PR back to sprint3-staging. Guarded runner/foundation+seed CI coverage and reproducible setup; other student reviews; all checks run normally because the allowlist is already on the target.
4. **Issue S3-E2E (WP-02): browser foundation/baseline.** Branch `test/s3-browser-baseline` from reviewed foundation; install pinned Playwright only after this work package/branch is expressly approved. PR targets sprint3-staging. Preserve baseline results before UI extraction.
5. **Issue S3-F10 (WP-03): inventory report.** First review F-10 AC/STS refinements in version control; branch `feature/f10-inventory-reporting` from reviewed staging. Backend RED/GREEN can proceed independently of WP-02/new shell once its contract, branch and implementation are authorized. No F-10 implementation at this foundation gate.
6. Reuse #90 for WP-04, then WP-05/06 branches/PRs and WP-07/08 as defined above. Every associated contract/planned test must be reviewed in version control before its feature code. New numbers/sign-offs are never invented.

### Baseline browser acceptance

Separate B existing-behavior assertions from L future-layout assertions. Execute B against old application source and retain actual outcomes. Every genuine failure gets a defect ID, existing requirement, reproducer/RED output, severity, owner and bounded correction. Do not weaken/skip assertions or assert future task layouts on baseline. An observed baseline with documented failures is not GREEN. Security/data-integrity blockers must be corrected before dependent refactoring. Other genuine defects receive bounded work and retained failing regression, then GREEN; required CI must pass on the integrated foundation/correction result before merge. If a correction exceeds authorized scope, stop that dependent work for approval rather than waive the assertion. Prototype tests are never baseline proof.

### Minimal state ownership and reload recovery

Lift only existing feature-specific pending/uncertain safeguards and relevant draft/invalidation signals that would otherwise be lost on page unmount. Use React state/refs/context; no general-purpose state framework, durable operation log, generic workflow engine or persistent operation subsystem. Keep existing write handlers and synchronous duplicate guards until their replacement is verified.

Hard reload destroys in-memory operation state; never claim otherwise. On re-entry fetch the current Asset/own requests or relevant Loan/inventory collection/detail before enabling an action. Show authoritative terminal state/conflict and require record review when a prior create outcome cannot be proven. A failed or early read does not prove an earlier POST failed. Never automatically repeat a write, infer cancellation from navigation, or persist credentials/operation payloads to localStorage. Unsaved drafts may use a browser leave warning; no promise of cross-reload persistence.

### Ownership and capacity

The eight packages/dependencies are approved subject to **both students confirming** ownership and available hours. Confirmation requested; until supplied it remains PENDING, not assumed. Continue independent local preparation. Reduce optional visual polish/snapshot breadth first if capacity is limited; preserve mandatory reporting, task separation, meaningful regression, NFR verification and independent acceptance.
