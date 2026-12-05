# BorrowBase — Requirements Traceability

## WP-08 pre-integration reconciliation — 5 December 2026

The table records pre-integration evidence at `0a001c9f5ade911ace35a277eccaf4e6c52a9360` and the specifically identified integrated additions below. WP-07 merged at `8dbc22262bfb3ee3deaf65117f23259384faf16e`; [CI #70](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/47502346158) tested synthetic merge `e0755ef` of source `95466cd1b0aea99d013d434040ba626d1fea9c39` into `e5b77ea`. Application and test files match WP-08 local merge `ab432225f0b182b5d71476df0302969e12ec6e87`; this is not CI on that merge commit. Final independent, deployed and human checks remain separately pending. See [WP-08 evidence](sprints/sprint-3/evidence/wp08-acceptance-handoff.md).

| V | Current local evidence / remaining acceptance | Final status |
|---|---|---|
| V-01 | `auth.api.test.ts`, `auth.postgres.test.ts`, B-01; deployed and independent review pending | INCOMPLETE |
| V-02 | `f02.api.test.ts`, `f02.postgres.test.ts`, B-03; final human accessibility pending | INCOMPLETE |
| V-03 | `f03.postgres.test.ts`, `f04.postgres.test.ts`, B-04; independent UAT pending | INCOMPLETE |
| V-04 | `f03.postgres.test.ts`, B-04/06; final deployed restart and UAT pending | INCOMPLETE |
| V-05 | `f04.api.test.ts`, `f04.postgres.test.ts`, B-02/05; independent UAT pending | INCOMPLETE |
| V-06 | `f04.postgres.test.ts`, B-05; final synchronized competing checkout criterion tracked V-27 | INCOMPLETE |
| V-07 | `f05.postgres.test.ts`, B-07; actual deployed return/retest pending | INCOMPLETE |
| V-08 | `f06.checkout.postgres.test.ts`, `f06.loans.postgres.test.ts`, F-06 migration tests and `populated-upgrade.test.cjs`; CI #70 passed; final independent acceptance pending | INCOMPLETE |
| V-09 | `f07.postgres.test.ts`, B-08; independent UAT pending | INCOMPLETE |
| V-10 | `f08.search.api.test.ts`, `f02.postgres.test.ts`, B-03; final manual review pending | INCOMPLETE |
| V-11 | `f09.restart.postgres.test.ts` actual process restart and B-09 passed CI #70; final independent acceptance pending | INCOMPLETE |
| V-12 | `f10.postgres.test.ts`, `reports.ui.test.tsx` and B-12 passed CI #70; human and deployed acceptance pending | INCOMPLETE |
| V-13 | `f07.postgres.test.ts`, `foundation.test.ts`; independent UAT pending | INCOMPLETE |
| V-14 | `f02.postgres.test.ts`, `f04.postgres.test.ts`, `f05.postgres.test.ts`; final UAT pending | INCOMPLETE |
| V-15 | `f03.postgres.test.ts`, `f04.postgres.test.ts`; final UAT pending | INCOMPLETE |
| V-16 | `f04.postgres.test.ts` controlled independent checkout lock waits passed CI #70; independent acceptance pending | INCOMPLETE |
| V-17 | `f04.postgres.test.ts`, B-05; independent UAT pending | INCOMPLETE |
| V-18 | auth, borrowing, custody, inventory and reporting PostgreSQL/API suites cover role/owner samples; final deployed matrix pending | INCOMPLETE |
| V-19 | `f05.postgres.test.ts` covers repeat, concurrency and serviceability; independent retest pending | INCOMPLETE |
| V-20 | `f06.checkout.postgres.test.ts`, `f06.loans.postgres.test.ts`, `unit/f06.overdue.test.ts`; final UAT pending | INCOMPLETE |
| V-21 | `f07.postgres.test.ts`, `foundation.test.ts` cover references and restrictions; deployed data preservation pending | INCOMPLETE |
| V-22 | `f04.postgres.test.ts`, `f05.postgres.test.ts`, B-05/07; final UAT pending | INCOMPLETE |
| V-23 | `f10.postgres.test.ts` verifies aggregates and snapshot; report UI assertions and B-12 passed CI #70; independent acceptance pending | INCOMPLETE |
| V-24 | auth/feature API and PostgreSQL suites check role and owner denial; final deployed matrix pending | INCOMPLETE |
| V-25 | `auth.api.test.ts`, `auth.postgres.test.ts`, `unit/credentials.test.ts`; deployed Secure-cookie, HTTPS and logs pending | INCOMPLETE |
| V-26 | `populated-upgrade.test.cjs`, foundation and seed passed CI #70; two local database recreations at `ab43222` retained synthetic data and authenticated reads without app restart, while the earlier readiness timeout remains unexplained; deployed durability pending | INCOMPLETE |
| V-27 | `f04.postgres.test.ts` independent lock-wait contention passed CI #70; final independent review pending | INCOMPLETE |
| V-28 | `nfr05.http.postgres.test.ts` passed CI #70: 100 samples per endpoint, zero unexpected errors, p95 9.009855/5.102033/8.483778/9.938872 ms catalog/Borrower Loans/Custodian Loans/report; release acceptance pending | INCOMPLETE |
| V-29 | B-11 automated widths 360/768/1280; named human keyboard, visual and screen-reader checks pending | INCOMPLETE |
| V-30 | Independent local image/Compose build and readiness pass; release CI, deployment and persistence are not executed | INCOMPLETE |
| V-31 | API/PG error/rollback tests and B-10 pass tested cases; final integrated reporting/recovery acceptance pending | INCOMPLETE |
| V-32 | Independent integrated `ab43222` checkout installation, generation, typecheck, build, Compose migration and seed passed; an initial recovery timeout was not reproduced in two further controlled trials; final release SHA remains pending | INCOMPLETE |

The submitted Deliverable 2 PDF containing D.4.5 was not located in this workspace. `docs/sprints/sprint-3/gate-2-contract.md` explicitly records that source as missing. Repository SRS/contracts and historical evidence provide partial reconciliation but cannot establish the original submitted D.4.5 results; request the submitted source before claiming full reconciliation. Preserve the existing historical report-only p95 of 20.3616 ms separately from the later 19.3627 ms candidate run.
Synchronization note: PR #116 / Issue #108 merged into staging `e5b77ea2418b8336da9a576c1fdd0f87d721bc84`; its six checks passed on `e10ea02d9d200e7fc2459459b388de57058cdb7d`. WP-07 / Issue #109 subsequently merged at `8dbc22262bfb3ee3deaf65117f23259384faf16e`; combined application CI #70 is described above. WP-08 PR #117 documentation head `de2db9f` has six successful checks in CI #72 (synthetic merge `4b7671b`); the prepared UAT application remains at `b706f43`; human/deployed acceptance remains pending. WP-07 local p95 values below were measured before synchronization and must not be attributed to the combined candidate.

Issue #109 correction: AC-F05-09 maps to TEST-F05-11 (actual API process restart and exclusion from both role-specific active Loan collections), not TEST-F05-09 (rollback). `backend/tests/f09.restart.postgres.test.ts` now compares both role histories before/after process replacement and includes active positive controls. Corrected NFR-05 `backend/tests/nfr05.http.postgres.test.ts` uses exact reader-specific DTO oracles, negative validator tests and 168-hour Loan fixtures. Its local corrected p95 values are 16.3657/9.6114/13.0768/21.8368 ms for catalog/Borrower Loans/Custodian Loans/report; earlier WP-07 four-endpoint results below are preliminary, with insufficient fixture and response validation. See [WP-07 evidence](sprints/sprint-3/evidence/wp07-integrated-acceptance.md); this does not establish final integrated acceptance.

WP-07 continuation: `prisma/tests/populated-upgrade.test.cjs` passes a five-migration populated preservation case for identities, model/Asset/request/Loan relationships, active and returned history, actor attribution and due-date backfill. This supplements V-26 and the retained foundation, seed and F-06 writer-cutover tests; it does not establish deployed upgrade behavior. See [WP-07 evidence](sprints/sprint-3/evidence/wp07-integrated-acceptance.md) for current-candidate execution, browser limitations and independent reproduction.

This review draft maps the complete [local revised SRS](srs.md) to the [feature inventory](features.md), the [Three-Sprint Plan](sprints/plan.md) and actual verification evidence. It preserves FR/BR/NFR IDs, F-01–F-10, SYS-01/SYS-02 and verification references V-01–V-32. A local SRS edit, implemented behavior and team approval are separate facts; unresolved approval conflicts are identified below.

## Current candidate audit — 29 November 2026

### Follow-up execution and acceptance matrix

This follow-up supersedes the earlier not-run statements in the candidate audit and feature contracts below; those statements describe the initial run only.

Final local gate follow-up: against separately created, migrated and seeded PostgreSQL 16 databases in the labeled disposable local audit container, `npm.cmd test -w backend -- tests/auth.postgres.test.ts` passed 5/5 and `npm.cmd run test:db:foundation` passed 5/5 (zero failures/skips). Together with the previously recorded F-02–F-07 suites these complete the identified local S1 database regression; the earlier regression-partial rows below predate this follow-up. A synthetic Borrower request and its session survived an actual restart of the local application process: the same request, status and Asset were retrieved after its PID changed, against the disposable foundation database. This does not test a returned Loan or completed-history UI across a process restart, so F05-09 and F09-06 remain partial.

`npm.cmd audit --omit=dev --json` reported four high-severity package entries: `deepmerge-ts` 7.1.5 (GHSA-ggr8-5vv4-36mx, stack exhaustion on recursive object graphs) and `effect` 3.21.0 (GHSA-7589-6fvf-x4pw, regular-expression denial of service), plus their affected dependents `@prisma/config` 6.19.3 and `prisma` 6.19.3. Inspection of the built runtime image found no directories for any of these four packages, including nested copies. The build target used for the maintenance image installs the full dependencies, so these findings remain relevant to build/migration tooling; exploitability in that workflow was not established. The audit proposes a major Prisma upgrade, which was not applied. This assessment is limited to these four findings, not a comprehensive image vulnerability scan.

The PR workflow's `CI evidence summary` requires successful Typecheck and build, Unit/API/UI, PostgreSQL integration and Docker build jobs. Repository branch-protection requirements and actual GitHub CI results were not verified. Approval, CI and release policy remain separate from local results.

Additional isolated PostgreSQL regressions: `npm.cmd test -w backend -- tests/f03.postgres.test.ts` passed 31 and `npm.cmd test -w backend -- tests/f04.postgres.test.ts` passed 19, with no failures or skips. The authentication PostgreSQL suite and foundation suite were not rerun, so full database regression remains partial. `docker build -t borrowbase-audit-nov29:local .` passed; the resulting local container returned 200 for both `/api/health` and `/api/ready` against an isolated database. Its install reported four high-severity npm audit findings requiring triage. Image build/readiness are not CI or production evidence.

Follow-up runs used `81f6245` with the pre-existing Dockerfile/package.json changes and these documentation changes; no application or test source changed. Fresh, local, isolated PostgreSQL 16 audit databases were migrated with all five migrations. `npm.cmd test -w backend -- tests/<file>` passed for `f05.postgres.test.ts` (22), `f06.checkout.postgres.test.ts` (5), `f06.loans.postgres.test.ts` (13, including F-09), `f07.postgres.test.ts` (40), and `f02.postgres.test.ts` (11, including F-08). All report zero failures and no skips. The earlier 105 non-PostgreSQL backend and 109 UI tests, typecheck and build were run on the same application/workspace configuration; the F-06 migration/gate run passed 11. WSL `python3 -B -m unittest discover -s /mnt/f/KMUTT CPE SE Project/borrowbase-release-check/deploy/tests -p test_*.py -v` (path passed as one argument) ran 49 tests, all passed, none skipped. No CI or production execution is implied.

PASS means the mapped assertions passed, not formal acceptance; PARTIAL identifies an untested part. PostgreSQL F-05, F-06 and F-07 references below are in the files named above; UI references are under `frontend/src/features`.

| AC | Actual executed assertions and result |
|---|---|
| F05-01 | PASS: F05-01/02 authoritative fields and persisted return. |
| F05-02 | PASS: F05-03 six denied callers and unchanged rows. |
| F05-03 | PASS: F05-04 repeat and synchronized returns. |
| F05-04 | PASS: F05-05/06 serviceability and derived availability. |
| F05-05 | PASS: F05-07 preserved request states. |
| F05-06 | PASS: F05-08 forced both lock orderings. |
| F05-07 | PASS: F05-09 injected failure and unchanged rows. |
| F05-08 | PASS: F05-10 invalid ID, missing ID and clock-before-checkout. |
| F05-09 | PASS (local corrected WP-07 test): TEST-F05-11 compares returned history across an actual API restart and proves absence from both active collections with positive controls. Final integrated verification remains pending. |
| F05-10 | PARTIAL: `custodian/f05.ui.test.tsx` duplicate, refresh and keyboard tests passed; all real-browser recovery states not established. |
| F05-11 | PARTIAL: non-PostgreSQL and F02/F05 regressions passed; complete S1 PostgreSQL regression not rerun. |
| F06-01–02 | PASS: checkout PostgreSQL exact 168 hours and forged fields rejected. |
| F06-03 | PASS: checkout UTC persistence and `f06.loans.ui.test.tsx` Bangkok display. |
| F06-04–05 | PASS: `unit/f06.overdue.test.ts` boundary and persisted return boundary in loans suite. |
| F06-06–07 | PASS: `prisma/tests/f06-migration.test.cjs` preservation, empty, partial, repeat and failure; writer guard tests also passed. |
| F06-08 | PASS: loans suite active read access matrix. |
| F06-09 | PARTIAL: active views and server status passed UI tests; all recovery states not established. |
| F06-10 | PARTIAL: F05 and non-PostgreSQL regression passed; complete S1 PostgreSQL regression not rerun. |
| F07-01–05 | PASS: F07-01–06 model/asset identity, DTO, bounds, immutable/unique codes and preserved references. |
| F07-06–11 | PASS: F07-07–12 authorization, serviceability, synchronized domain races, reference/no-delete, duplicate creation and injected rollback. |
| F07-12–13 | PASS: `custodian/f07.ui.test.tsx` validation/recovery and confirmed catalog refresh; F07-15 persisted catalog. |
| F07-14 | PARTIAL: F05 and non-PostgreSQL regression passed; complete S1 PostgreSQL regression not rerun. |
| F08-01–03 | PASS: `f02.postgres.test.ts` stored search and exact category/availability AND filters. |
| F08-04–05 | PASS: `f08.search.api.test.ts` empty/invalid requests and `catalog/f08.ui.test.tsx` empty state. |
| F08-06 | PASS: F07 PostgreSQL F08-06 checks checkout, return and serviceability. |
| F08-07 | PARTIAL: no-query compatibility asserted; full deterministic tie ordering remains unestablished. |
| F08-08 | PARTIAL: catalog and `custodian/f08.refresh.ui.test.tsx` loading/reset/error/keyboard and mounted refresh passed; full browser/accessibility coverage not established. |
| F08-09 | PARTIAL: F05–F07 PostgreSQL and non-PostgreSQL tests passed; complete S1 PostgreSQL regression not rerun. |
| F09-01–05 | PASS: loans PostgreSQL F09-01/02 owner isolation, custodian single-department scope, projection/order, exclusions and unauthorized denial. |
| F09-06 | PASS (WP-07 local final-candidate evidence): `backend/tests/f09.restart.postgres.test.ts` creates and returns a Loan through an actual owned API process, terminates it, starts a different PID against the same isolated database and retrieves the persisted returned history under both roles, including historical-null attribution. Manual UI acceptance remains separate. |

Follow-up: the initial review incorrectly described F-05 security and return/checkout concurrency assertions as missing. `backend/tests/f05.postgres.test.ts` includes anonymous, borrower, inactive, revoked, Origin and CSRF denial with unchanged database state, and forces both return/checkout lock orderings. `backend/tests/f06.loans.postgres.test.ts` already tests borrower ownership, custodian authorization, the single-department scope, and persistence through a fresh Prisma client. These PostgreSQL assertions were not executed in this follow-up. The F-06 migration and writer-cutover suites were executed in the existing local test container: 11 passed, 0 failed, 0 skipped; command `node --test prisma/tests/f06-migration.test.cjs prisma/tests/f06-rollout.test.cjs` with `F06_TEST_CONTAINER=borrowbase-f06-test-release01`. This does not establish application integration or release acceptance.

This dated section supersedes only current-status claims that conflict with candidate `81f6245`; historical records below are retained as historical evidence. Code inspection found implementations for F-05–F-08 and the bounded F-09 history slice. F-10 is still planned: no report endpoint, data store/query, UI, reporting test or performance harness was found.

| Requirement slice | Current code/test mapping | Review state |
|---|---|---|
| F-05 / FR-07 | Return route/store, `f05.postgres.test.ts`, `f05.ui.test.tsx` | Implemented; PostgreSQL acceptance assertions not run; UI suite passed. |
| F-06 / FR-08 | Checkout/active-loan stores, dueAt migrations, `f06.*` PostgreSQL/migration tests, overdue-rule and UI tests | Implemented; unit/UI assertions passed; PostgreSQL/migration assertions not run. |
| F-07 / FR-09 | Inventory routes/store, `f07.postgres.test.ts`, `f07.ui.test.tsx` | Implemented; UI assertions passed; PostgreSQL acceptance assertions not run. |
| F-08 / FR-10 | Catalog query route/store, `f08.search.api.test.ts`, catalog/refresh UI tests | Implemented; memory API and UI assertions passed; persistence/filter-combination assertions remain unexecuted. |
| F-09 / FR-11 | Borrower/Custodian history routes/stores, `f06.loans.postgres.test.ts`, `f09.history.ui.test.tsx` | Bounded workflow implemented; UI assertions passed; role/scope/persistence assertions not run. |
| F-10 / FR-12 | No implementation/test evidence | Planned Sprint 3 work; outside this Sprint 2 gate. |

Local commands executed in this worktree: `npm.cmd --workspace backend test -- --exclude "**/*.postgres.test.ts"` (105 passed), `npm.cmd run test:ui` (109 passed), `npm.cmd run typecheck` (passed), and `npm.cmd run build` (passed). They ran with pre-existing uncommitted `Dockerfile` and `package.json` changes and therefore are not clean-commit evidence. No PostgreSQL, Docker, deployment, shared-database or production operation occurred.

Historical Sprint 1 baseline synchronization: `9bab834` on top of `21ad3e3`; this merge incorporates Member 2's confirmed Q-02 decision from `e78dc65`. Recorded integrated execution was at `3710af0`; application, schema, migrations and tests have no committed changes between those commits. Evidence was inspected, not rerun during this documentation synchronization. Detailed acceptance criteria/test IDs remain in the feature contracts.

Status meanings: **Verified S1** means the stated local S1 behavior has executed evidence; **Partial** identifies a failed, missing or later-sprint portion; **Planned** means allocated but not executed; **Proposed** identifies a decision awaiting agreement. None means release acceptance. E-01–E-05 refer to the evidence register below. Future regression remains required even where the S1 portion is verified.

## Lab 7 Issue #71 contract delta

FR-03/04, BR-03/05/06/09/10 and NFR-01/03/04/06/08 are extended by F-03/F-04 contract revision 1.2. Coverage: AC-F03-10–16 / TEST-F03-10–16 and AC-F04-10–13 / TEST-F04-10–13, implemented and merged through approved PR #76 at staging `1c8029e`. E-05 records executed automated cancellation/security/history, fresh-instance persistence, both forced cancellation/checkout race outcomes, focused UI accessibility and Sprint 1 regression. E-05 is a pre-release evidence snapshot and does not establish complete browser E2E/accessibility, populated-database upgrade preservation or production outcomes. Accepted release [PR #79](https://github.com/thu734/Inventory-and-Borrowing-System/pull/79) subsequently merged at `7daa6a9` and is included in this baseline. F-01/F-02 and Sprint 2 F-05–F-10 remain unchanged; regression is TEST-REG-01.

## Requirement coverage

Q-03 and the selected Q-04 due-date/backfill, inventory, search/filtering and reporting-scope policies were confirmed by MoeD3482 in [PR #73](https://github.com/thu734/Inventory-and-Borrowing-System/pull/73) at `b54f722` on 26 November 2026 (Asia/Bangkok). This confirms the reviewed contract baseline, not implementation, test execution or the new input/interface/performance selections dated 28 November 2026.

| Requirement | Feature / responsibility | Sprint | Verification approach / reference | Evidence status and limitations |
|---|---|---|---|---|
| FR-01 | F-01; SYS-01 | S1 | V-01: valid/invalid/inactive login, current identity, expiry/logout replay, invalid access denied; unit/API/PostgreSQL and browser checks. | Verified S1 locally: E-01/E-02, F-01 contract; production limitations are tracked under NFR-02. |
| FR-02 | F-02; SYS-01 | S1 | V-02: persisted Asset list/detail, model/category/code, serviceability and computed availability; UI states and F-03 selection seam. | Partial: API/database and selected browser checks pass in E-01; catalog remains stale immediately after checkout until explicit refresh. |
| FR-03 | F-03; F-02 selection; SYS-01 | S1/Lab 7 | V-03: eligible Asset saves session-derived owner/Asset, generated ID and PENDING status; owner cancellation saves CANCELLED with history and no Loan/Asset mutation; unavailable/forged input has zero write. Lab 7: AC-F03-10–16 / TEST-F03-10–16. | Sprint 1 creation verified in E-01/E-03; Lab 7 cancellation automated cases executed successfully in E-05; E-05 establishes pre-release automated coverage only. |
| FR-04 | F-03 retrieval; F-04 Loan creation; SYS-01 | S1/Lab 7 | V-04: own saved requests and active Loans survive refresh/restart; foreign lists/details withheld; actual checkout-created Loan displayed. | Verified S1: E-01/E-03; cancelled list/detail and fresh-instance persistence executed in E-05. Member 6 owns retrieval; Member 2 supplies checkout-created Loans. Completed history remains FR-11. |
| FR-05 | F-04; SYS-01 | S1 | V-05: Custodian lists/filters/retrieves department requests and active Loans with necessary Borrower/Asset identity; Borrower denied. | Verified S1: E-01/E-02/E-04 and F-04 API/PostgreSQL assertions; full UI-state/accessibility coverage remains NFR-06. |
| FR-06 | F-04; F-02 availability; SYS-01 | S1/Lab 7 | V-06: selected PENDING request fulfilled and one active Loan created atomically; CANCELLED checkout rejected; Asset unavailable; repeat/unavailable checkout rejected without partial writes. Lab 7: AC-F04-10–13 / TEST-F04-10–13. | Sprint 1 checkout is partial in E-01/E-04; Lab 7 cancelled-checkout and cancellation/checkout race cases executed successfully in E-05; E-05 establishes pre-release automated coverage only. |
| FR-07 | F-05; SYS-01 | S2 | V-07: return once, recording time/receiver; availability respects serviceability; repeat rejected. | Planned; no S1 return implementation or acceptance evidence. |
| FR-08 | F-06; SYS-01 | S2 | V-08: safe S1-Loan migration/backfill preserves originals; existing active-loan views show due/overdue at the pre/equal/post boundary; returned Loans are not currently overdue. | Planned; reviewed Q-03 governs the S2 upgrade; no execution claimed. F-09, not F-06, provides completed history. No S1 due-date requirement. |
| FR-09 | F-07; SYS-01 | S2 | V-09: model/Asset create/update and serviceability persist; Asset codes are unique, creation-trimmed, immutable and non-reused; reference damage and unauthorized editing rejected. | Planned; Q-04 code/reassignment/retirement policies reviewed in PR #73; no execution claimed. |
| FR-10 | F-08; F-02; SYS-01 | S2 | V-10: code/model search and category/availability filtering; combinations, matching, empty results and invalid input. | Planned; matching/query policies reviewed in PR #73; no execution claimed. |
| FR-11 | F-09; F-05/F-06 data; SYS-01 | S3 | V-11: completed history fields and responsible actors correct; Borrower ownership and Custodian department scope enforced. | Planned; S1 active-Loan/request retrieval does not verify completed history. |
| FR-12 | F-10; F-05/F-06/F-07 data; SYS-01 | S3 | V-12: inventory/category/serviceability/available/active/overdue counts reconcile at a consistent snapshot; forbidden reports denied. | API integrated via PR #103; Issue #108 integrated the UI. TEST-F10-05 and real-stack B-12 passed CI #70 on synthetic merge `e0755ef`; human and deployed acceptance remain pending. |
| BR-01 | F-02, F-07, SYS-01 | S1 identity; S2 edit | V-13: duplicate/blank Asset codes rejected; verify compatible trim-only creation, immutable/non-reused codes and historical-code preservation under reviewed Q-04. | Partial: S1 identity constraints covered by foundation tests (E-01); S2 editing policies are reviewed under Q-04; implementation/testing remain planned. |
| BR-02 | F-02, F-03, F-04, F-05, F-07; SYS-01 | S1; S2 return/admin | V-14: SERVICEABLE/no-active-Loan matrix; request/checkout recheck eligibility; return recomputes availability without altering serviceability. | Verified S1 server rules: E-01/E-04; stale catalog issue remains V-02/V-06. S2 return/admin regression is planned. |
| BR-03 | F-03, F-04; SYS-01 | S1/Lab 7 | V-15: different Borrowers may request one eligible Asset without reservation/priority; repeat/concurrent same-pair request returns 409 DUPLICATE_PENDING_REQUEST; only the owner may cancel while PENDING; later eligible request permitted after fulfillment or cancellation. Lab 7: AC-F03-10–16 / TEST-F03-10–16. | S1 duplicate policy verified; Lab 7 cancellation and re-request cases executed successfully in E-05. |
| BR-04 | F-04, SYS-01 | S1 | V-16: competing checkouts produce at most one active Loan; loser/injected failure commits no partial state; direct database exclusivity safeguard. | WP-07 adds controlled independent two-checkout Asset-lock contention to `backend/tests/f04.postgres.test.ts`: two observed lock-waiting PIDs, then one 201/one 409, one Loan and an unchanged PENDING loser. |
| BR-05 | F-04, SYS-01 | S1/Lab 7 | V-17: Custodian-only PENDING → FULFILLED once; CANCELLED cannot checkout; Borrower/Asset taken from request; repeat/client identity forgery rejected. Lab 7: AC-F04-10–13 / TEST-F04-10–13. | S1 fulfillment verified; Lab 7 cancellation interaction executed successfully in E-05. |
| BR-06 | F-01 through F-10; SYS-01 | S1; extend S2/S3 | V-18: active identity/session required; backend role and ownership predicates protect introduced lists/details/mutations. | Verified sampled S1 matrix: E-01/E-03/E-04 and F-01 tests. Future feature access matrices remain planned; no S1 department-count endpoint exists. E-05 adds executed cancellation role/ownership cases. |
| BR-07 | F-05, SYS-01 | S2 | V-19: double/concurrent return rejected, return not before checkout, serviceability unchanged. | Planned return operations. Existing timestamp constraints alone do not establish the future return workflow. |
| BR-08 | F-06; F-10 consumes results; SYS-01 | S2; S3 summaries | V-20: active past-due Loans overdue, returned Loans not overdue; agreed duration/boundary/timezone and preserved S1 backfill. | Planned; 168-hour/UTC/Asia-Bangkok/backfill policy reviewed under Q-03; implementation/testing remain planned. |
| BR-09 | F-05, F-07, F-09, SYS-01 | S1 references; S2 edit; S3 history | V-21: database references protected; Asset model reassignment after BorrowRequest or Loan history and retirement during an active Loan are rejected; history retention preserved. | Partial: S1 restrictive/composite foreign keys have foundation evidence (E-01); S2 reassignment/retirement policy reviewed in PR #73; S2 implementation/testing and S3 history remain unverified. |
| BR-10 | F-04, F-05; SYS-01 | S1/Lab 7; S2 return regression | V-22: selected PENDING request fulfilled, CANCELLED checkout rejected, further checkout while unavailable rejected; competing requests remain PENDING without automatic fulfillment/cancellation/expiry/priority; later checkout rechecks after return. Lab 7: AC-F04-10–13 / TEST-F04-10–13. | S1 behavior verified in E-01/E-04; Lab 7 cancelled-checkout and cancellation/checkout race cases executed successfully in E-05; E-05 establishes pre-release automated coverage only. |
| BR-11 | F-10; SYS-01 | S3 | V-23: serviceability partitions inventory; available Assets and Assets with active Loans are disjoint but need not cover inventory; overdue is an active-Loan subset. | F-10 API verifies snapshot/count semantics; Reports displays server fields. TEST-F10-05 and B-12 passed CI #70; independent human acceptance remains pending. |
| NFR-01 | F-01 through F-10; SYS-02 | S1; extend S2/S3 | V-24: protected endpoints enforce anonymous/role/owner boundaries; 401 invalid authentication, 403 forbidden role, same 404 for missing/foreign-owner detail. | Verified sampled S1 matrix: E-01/E-03/E-04. Conventions match local SRS D-11 and implemented guards; future endpoint regression planned. E-05 adds executed cancellation role/ownership cases. |
| NFR-02 | F-01; SYS-01/SYS-02 | S1; S3 regression | V-25: salted Argon2id hashes, opaque persisted sessions, eight-hour absolute expiry, logout/revocation, HttpOnly/SameSite=Lax cookies, deployed Secure, Origin/CSRF and response/log secrecy. | Partial: local contract/API/PostgreSQL evidence in E-01 and F-01 contract; deployed HTTPS/Secure-cookie and comprehensive production-log secrecy NOT RUN. Formal contract approval wording needs reconciliation. |
| NFR-03 | F-03, F-04, SYS-01/SYS-02 | S1; repeat changed setup S2/S3 | V-26: isolated fresh migration/seed twice without duplicate fixtures or transaction loss; saved request/Loan after backend restart/reconnect. | Verified local cases: E-01/E-03; fresh disposable databases, foundation seed-idempotency assertions and actual browser/backend restart. Future setup changes need regression. E-05 verifies cancellation through a fresh app/Prisma client; populated-database upgrade preservation is not established by E-05. |
| NFR-04 | F-04, SYS-01/SYS-02 | S1 | V-27: synchronized independent competing transactions yield one success, one 409 and one active Loan; injected failure rolls back all writes. | PASS for the previously missing two-checkout synchronization criterion in WP-07 local final-candidate evidence; the test has independent clients, an external Asset lock, observed PostgreSQL waits and bounded cleanup. |
| NFR-05 | F-02, F-04, F-10, SYS-02 | S3 | V-28: NFR-05 fixture (100 Assets/500 Loans, 20 active/10 overdue), two readers, 10 warm-ups and 100 measured HTTP requests per catalog/active-Loan/report endpoint; nearest-rank p95 ≤1,000 ms, zero unexpected errors and correct results. F-10: AC-F10-06 / TEST-F10-06. | PASS scoped to CI #70 synthetic merge `e0755ef`: exact reader-specific DTO comparisons and 168-hour Loans; p95 9.009855/5.102033/8.483778/9.938872 ms. Earlier local measurements remain historical; final release acceptance remains pending. |
| NFR-06 | F-01 through F-10; SYS-02 | S1 critical journey; S3 all screens | V-29: labeled controls/visible focus, keyboard operation, loading/empty/error states and no horizontal overflow/clipped actions at 360/1280px. | Partial: E-01 records Borrower/Custodian responsive checks and component states; E-05 adds focused cancellation confirmation/focus/progress/failure tests; E-06 adds local shell tests and synthetic rendered checks. Full real-browser state and accessibility acceptance remains outstanding. |
| NFR-07 | SYS-02 | S1 design; Lab 5 during S2; S3 regression | V-30: review deployment design; later clean image, failed required check blocking release and accepted-release deployment preserving data without embedded secrets. | Design inspected in System-Level SDS; runtime delivery verification planned and NOT RUN. Q-05 deferred; no Lab 5 work performed here. |
| NFR-08 | F-01 through F-10; SYS-02 | S1; extend S2/S3 | V-31: invalid/unavailable/fault cases return safe errors, no leaks/false success/partial writes; uncertain POST not automatically retried; explicit recovery. | Verified tested S1 API/PostgreSQL/component cases and sampled real browser outage/conflicts: E-01/E-03/E-04. E-05 adds cancellation validation, conflict and recoverable UI failure cases; E-06 adds session-expiry recovery and read-only mutation reconciliation assertions. Real-stack recovery cases remain for CI. |
| NFR-09 | F-01 through F-10; SYS-01/SYS-02 | S1; each increment S2/S3 | V-32: fresh-checkout documented install/build/test reproduction; independently testable domain/access logic; valid/invalid/unauthorized regression. | Partial: E-01 records 159 passing tests, typechecks/builds and test isolation; fresh clean-checkout reproduction was not part of that run. Older F-01 setup evidence is historical, not a new complete-product clean-install check. |

### UI requirement traceability

| UI target | Test mapping and local result | Outstanding verification |
|---|---|---|
| UI-01 / UI-02 | `frontend/src/app/routes.test.ts` and `shell.ui.test.tsx`: role-specific navigation, Reports omission in the historical E-06 snapshot, legacy/canonical routes, Back/Forward, focus and forbidden access. | B-01/B-02 passed CI #70; independent human and deployed access acceptance remain pending. |
| UI-06 / UI-07; NFR-08 | `frontend/src/app/operations.test.ts`, `recovery.ui.test.tsx`, `shell.ui.test.tsx`, and `frontend/src/test/IntegratedFeatures.tsx`: pending/uncertain operations, no duplicate write, read-only reconciliation, drafts and refresh behavior; passed in E-06. | B-04/B-08/B-10 passed CI #70; independent recovery acceptance and reviewer disposition remain pending. |
| UI-10 / UI-11; NFR-06 | Shell, feature and responsive tests plus a synthetic-response production-build render at 360/768/1280px; local checks are recorded in E-06. | B-11 passed CI #70; independent all-screen keyboard/accessibility acceptance remains outstanding. |

The local frontend run in E-06 does not establish real-stack, PostgreSQL or Docker acceptance. The Linux CI result and final human acceptance are tracked separately; no local pass is a release approval.

## Evidence register

Evidence records establish only the behavior and tested commit they identify. Historical totals are not added together. Links to current source files identify assertions inspected; they do not claim a new test run.

| Ref | Source | Use and limits |
|---|---|---|
| E-01 | [Local integrated verification, November 12, 2026](sprints/sprint-1/evidence/Sprint-1-integration-verification.md) | Report committed in `9bab834`, recording execution at `3710af0`: 159 unique tests passed, 0 failed/0 skipped in successful runs; earlier sandbox failures retained. Unit 20, API 41, UI 37, F-01 PostgreSQL 5, F-03 PostgreSQL 31, F-02/F-04 PostgreSQL 20, foundation 5. Typechecks/builds passed. Real browser/PostgreSQL request→checkout→Loan, security/conflict/restart checks; stale catalog finding and incomplete accessibility/race checks disclosed. Not release approval. |
| E-02 | [Committed integration evidence](sprints/sprint-1/evidence/F-01-verification.md) | Also tested `3710af0`: 109 passing tests across narrower successful runs; F-01/F-02/F-03 PostgreSQL suites were not individually rerun there. Earlier manual F-04 browser journey does not replace the post-merge E-01 run. The concluding status added in `e78dc65` repeats the same 109-test summary; it is not another run and claims no post-merge browser rerun. |
| E-03 | [F-03 evidence](sprints/sprint-1/evidence/F-03-verification.md) and [contract](sprints/sprint-1/contracts/F-03-borrowing-requests.md) | Tracked historical F-03 feature evidence. F-02/F-04 gaps in older results were addressed by later E-01 only to the extent recorded there. F-03 header/contract completion claims do not establish later whole-release acceptance. |
| E-04 | [F-04 evidence](sprints/sprint-1/evidence/F-04-verification.md) and [contract](sprints/sprint-1/contracts/F-04-custodian-checkout.md) | Feature run at `ca2fc51`, 40 targeted F-04 tests and earlier manual checkout. Historical “PR pending” notes predate its merge. Current integrated behavior and remaining issues are established by E-01. |
| E-05 | [Lab 7 current verification](labs/lab-07/implementation-plan.md#d-current-verification-evidence--26-november-2026), [PR #74](https://github.com/thu734/Inventory-and-Borrowing-System/pull/74), [PR #76](https://github.com/thu734/Inventory-and-Borrowing-System/pull/76), [PR #79 CI run 45788966274](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/45788966274) | Contract and implementation approvals verified. Staging `1c8029e`, tested merge `2a9ab91` into main `e042f06`: backend 75, frontend 54, F-01/F-02/F-03/F-04 PostgreSQL 5/9/31/19, offline deployment tests 49 passed; five checks passed. Assertion sources are the committed tests. No original RED/reproduction or populated-database preservation output located; no Lab 7 deployment/production acceptance claimed. |
| E-06 | [Issue #105 frontend tests](../frontend/src/app/shell.ui.test.tsx), [route tests](../frontend/src/app/routes.test.ts), [operation tests](../frontend/src/app/operations.test.ts), [recovery tests](../frontend/src/app/recovery.ui.test.tsx), [browser scenarios](sprints/sprint-3/browser-test-plan.md) | Local commands: `npm test` (151/151 across 15 files), targeted shell test (15/15), `npm run typecheck`, `npm run build`, and `git diff --check` passed. Versions: Node 24.14.0, npm 11.9.0, Vitest 4.1.12 and Vite 7.3.7. A separate synthetic-response render used Playwright 1.65.2 and Chromium 159.0.8154.6 at 360/768/1280px; it does not prove real API, database or full accessibility behavior. Issue #105 real-stack Playwright, PostgreSQL and Docker verification awaits Linux CI. Final feature-page/accessibility acceptance is not established. |

Assertion sources inspected include:

- F-01: [unit tests](../backend/tests/unit/), [API](../backend/tests/auth.api.test.ts), [PostgreSQL](../backend/tests/auth.postgres.test.ts), [UI](../frontend/src/features/auth/auth.ui.test.tsx) and [contract](sprints/sprint-1/contracts/F-01-authentication.md).
- F-02: [API](../backend/tests/f02.api.test.ts), [PostgreSQL](../backend/tests/f02.postgres.test.ts), [UI](../frontend/src/features/catalog/catalog.ui.test.tsx) and [contract](sprints/sprint-1/contracts/F-02-equipment-catalog.md).
- F-03: [contract regression](../backend/tests/f03.contract.red.test.ts), [PostgreSQL](../backend/tests/f03.postgres.test.ts) and [UI](../frontend/src/features/auth/f03.ui.test.tsx).
- F-04: [rules](../backend/tests/unit/f04.checkout-rules.test.ts), [API](../backend/tests/f04.api.test.ts), [PostgreSQL](../backend/tests/f04.postgres.test.ts) and [UI](../frontend/src/features/custodian/custodian.ui.test.tsx).
- SYS-01: [foundation tests](../prisma/tests/foundation.test.ts), [schema](../prisma/schema.prisma) and [migrations](../prisma/migrations/).

## Historical Sprint 1 baseline audit and remaining inconsistencies

This audit describes the earlier documentation synchronization, not the complete current Lab 7 delta. The Lab 7 section and E-05 supersede its cancellation implementation/test status; other recorded limits remain unless supported by newer evidence. Its pending Q-03/Q-04 policy-review statements are historical and superseded by PR #73, as recorded above; NFR-05 now records the measurement contract selected on 28 November 2026, not a historical approval.

### Local SRS delta against committed baseline

All **12 FRs, 11 BRs and 9 NFRs** remain: **32 requirements, 32 stable V references, no added/removed/renumbered requirement IDs**. FR-01–FR-12 have no statement changes. F-01–F-10, SYS-01/SYS-02, all actors, product exclusions and S1/S2/S3 allocations remain represented. Assumptions A-01–A-07 clarify the scenario and operational prerequisites without adding product workflows.

| Local SRS change | Synchronization and review result |
|---|---|
| BR-02 fixes serviceability names; BR-03 resolves Q-01 and specifies 409 duplicate rejection and future eligible re-request. | Features F-02/F-03/SYS-01 and V-13–V-15 reflect the supported implementation; the F-03 contract explicitly records Q-01 approval. |
| BR-10 resolves Q-02 and retains competitors PENDING without automatic transitions/priority; Section 2 and lifecycle prose align. | F-04/F-05 and V-06/V-22 describe the implemented behavior; Member 2's explicit November 12 confirmation in `e78dc65` now resolves the earlier approval-record conflict. |
| NFR-01 fixes 401/403/404 conventions; NFR-02 fixes Argon2id, opaque eight-hour cookie sessions and Origin/CSRF; NFR-04 fixes 409 conflicts. | F-01/F-04 and V-24/V-25/V-27 align with implementation/SDS; mechanism agreement is distinguished from executed local/deployed coverage. Implemented status is now clarified in the contracts; formal approval records remain to reconcile. |
| Section 8 adds A-01–A-07, expands D-01–D-10, adds D-11/D-12 and separates resolved/deferred questions. | Assumptions cover scenario, synthetic/pre-provisioned accounts, shared department authority, physical-record entry, online dependencies and server clock. D-09/D-10 now separate implemented foundation/sprint boundaries from future code/retirement/due/performance refinements; Q-03 and parts of Q-04/Q-05 remain unresolved. |

The original baseline synchronization preserved the local SRS. This merge incorporates Member 2's explicit Q-02 confirmation from `e78dc65` and reconciles its references; no other policy approval is inferred.

### Cross-document conflicts and acceptance gaps

1. **Q-02 approval resolved:** Member 2 explicitly confirmed the policy on November 12, 2026 in `e78dc65`. SRS, plan, SDS, features, traceability and contracts now preserve that decision and replace superseded pending references. Q-01 remains supported by explicit F-03 approval. These decisions do not grant unrelated security/API or release approval.
2. **Security/API approval:** local SRS D-11 settles conventions and SDS §7 describes the implemented mechanisms, and the F-01/F-03 contracts now describe those mechanisms/API details as implemented while retaining formal review caveats. Confirm approval records before representing the local SRS labels as a completed team sign-off; no working mechanism was changed.
3. **Editorial implementation corrections completed:** SDS §3/§5/§6 now identifies integrated F-02/F-04 and their actual routes. All four S1 contract headers and current integration notes distinguish implemented behavior, recorded verification and incomplete acceptance. F-03 duplicate/API/handoff wording matches actual code; older feature/recovery results are explicitly historical. E-01 supplies the later cross-feature checks. The merge preserves the target's Q-02 confirmation and updates the plan's superseded pending sentence; allocation and acceptance criteria are unchanged. Historical evidence results remain intact.
4. **Availability display:** E-01 records the immediate post-checkout catalog showing Available until Refresh Equipment, conflicting with FR-02/FR-06 and F-02's UI availability rule. API/database are correct; a separate code fix and re-verification are needed. No code was changed here.
5. **Coverage limits:** NFR-04's synchronized-race criterion is only partially demonstrated by the existing parallel test; NFR-06 lacks complete keyboard/accessibility and every real-browser state; NFR-09 lacks a new full clean-checkout reproduction. Deployed security, later performance and future feature acceptance remain unverified. Do not mark these fully passed.
6. **Evidence age:** E-01's README gap applies to `3710af0`; README was subsequently updated by `21ad3e3`. Its Q-01/Q-02/SRS comments also predate the local SRS revision. Historical evidence was preserved, not rewritten to imply a new run. E-02 is narrower; `e78dc65` completes its final status and explicitly disclaims a post-merge browser rerun. Its 109-test total overlaps the broader E-01 run, so totals must not be added. Test totals and release claims must retain their source/commit boundaries.
7. **Plan and SDS scope:** feature/sprint allocation agrees with the approved plan and SDS; returns/due/admin/search stay S2, history/reporting stay S3. Q-03 and remaining Q-04 refinements remain pending formal confirmation. Sprint 2/3 implementation ownership and reviewers are intentionally unassigned; no future feature or Lab 5 runtime is claimed implemented.

### Editorial corrections versus team decisions

The remaining audit corrected implementation/status labels, Q-01 conditional wording, implemented security/API descriptions, actual F-02/F-03/F-04 interfaces and current evidence references. It preserved historical test counts/commits, marked the catalog freshness defect, and kept incomplete acceptance checks visible. The editorial corrections changed no expected business outcome. This merge additionally records the separately documented Q-02 approval from `e78dc65`, rather than inferring approval from implementation.

Q-02 acknowledgement is now supplied by Member 2's confirmed decision. No new substantive decisions were made here: formal security/API sign-off, any alternative duplicate/competitor policy, acceptance or waiver of the catalog defect, and acceptance of incomplete accessibility/concurrency/clean-checkout checks still require explicit team/release decisions. Q-03 and remaining Q-04/Q-05 choices stay deferred. No code/test/schema/migration change is included. The plan's Q-02 status sentence is reconciled with its confirmed decision; sprint scope is unchanged. Other SRS approval labels remain subject to the security/API review caveats above.

Parts A/B are internally mapped for review and Q-02 is confirmed. They are **not yet an unqualified approved Google Docs submission baseline**: reconcile the remaining security/API approval records and decide the release acceptance treatment of the UI/verification gaps first. No official Deliverable 1 handout was available in this checkout to establish exact rubric compliance.


## F-02/F-03/F-06/F-08/F-09 presentation verification — 4 December 2026

Source: Issue #106 working tree based on `17c91abed1838fc89d6348b7d472869248df8ffd`.

| Targets | Actual verification | Result |
|---|---|---|
| UI-03/04; AC-F02-04/06; AC-F08-06–08 | `wp05.presentation.ui.test.tsx`, catalog/F08 component tests: canonical selected-UUID detail, independent detail read, eligibility, missing/outage retry, stale-response rejection, retained filters and server result ordering | PASS, local component assertions |
| UI-07/08; AC-F03-03/04/08/09; F-06 active-Loan display | F03, F06, shell, routing and operation-recovery tests: owned list/detail, Bangkok timestamps, server overdue flags, cancellation, pending/uncertain navigation and detail-route identity | PASS, local component assertions |
| UI-09/11; AC-F09-01–06 presentation | F09 and F08 combined refresh tests: both role projections, unchanged ordering, actor names/IDs, exact null-return fallback, loading/empty/retry and stale read protection | PASS, local component assertions |
| Affected frontend regression | 119 tests in 11 files; zero failures/skips. `npm run typecheck`, `npm run build`, browser-module syntax and whitespace checks | PASS |
| L-02/L-04; UI-11 | Built application in installed Chromium 159.0.8154.6 with intercepted synthetic API fixtures at 360/768/1280: populated lists/details, 128-character Asset codes, long Model/actor names, expanded UUIDs, keyboard disclosure, retained filters, read retry and 409 availability recovery. Both role histories checked; no page overflow or clipped controls | PASS, fixture-backed rendering/interactions |
| B-03/04/06/07/09/10/11 | Existing guarded Linux CI browser scenarios, including API/rendered order and disclosed historical identifiers | NOT RUN for this working-tree version |

Component and fixture-backed browser results do not establish real authentication, persistence, process-restart, concurrency or final independent acceptance. Historical verification remains unchanged.


### Sprint 3 WP-06 working-tree trace

F-04 checkout: `custodian.ui.test.tsx`, `wp06.recovery.test.tsx`, guarded B-05. F-05 returns: `f05.ui.test.tsx`, `wp06.recovery.test.tsx`, guarded B-07. F-07 inventory: `f07.ui.test.tsx`, `wp06.pages.test.tsx`, `wp06.reference.test.tsx`, guarded B-08. These are mappings, not a final integrated acceptance or independent UAT claim; Member 6 shared-shell review and manual visual acceptance remain pending.

Working-tree verification: `npm run test:ui` 220 passed; `npm run typecheck -w frontend` and `npm run build -w frontend` passed; `npm run test:unit` 27 passed; `npm run test:api` 21 passed; `npm run test -w backend -- tests/f04.api.test.ts tests/f05.api.test.ts tests/f07.api.test.ts` ran the existing F-04 API file (16 passed; no matching F-05/F-07 API files); `npm run test:postgres` passed 186 tests (175 PostgreSQL and 11 migration/rollout), with zero failures or skips; `node scripts/e2e/startup-probe.mjs --baseline-no-artifacts` passed B-01?B-11, with no saved screenshots, traces or videos. These results apply to the uncommitted working tree; owner review and manual acceptance remain pending.
