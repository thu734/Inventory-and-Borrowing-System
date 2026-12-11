# BorrowBase — Requirements Traceability

## Current verification baseline

Latest merged staging baseline: `ad8cdfb` (PR #118), with all six jobs passing in [CI #76](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/48566162736) on same-tree head `3ca6de9`. Application, backend, migration and test sources at that merge are unchanged from the accepted candidate below. The subsequent frontend refinement has separate local verification; see the [current UI retest record](sprints/sprint-3/evidence/wp08-acceptance-handoff.md#final-ui-candidate-retest-and-release-readiness). Final-candidate CI, affected human retests and independent/deployed acceptance remain open.

[CI #74](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/47622112461) passed all six jobs (`Typecheck and build`, `Unit, API and UI tests`, `PostgreSQL integration tests`, `Docker build`, `Playwright Chromium baseline` `B-01–B-12`, and `CI evidence summary`) on PR #117 final head `24e89b151b479b79126d203ec69d00fdbcccbdb0`, which has an identical file tree to merge commit `5d8e482662ed5945dd49fbcef9e277c53fad0e2f` (PR #117 merge). Within PR #117, `b706f4322f2445a059ff662c4efe1ce6d80c3ae4` (`47514346430`) was the last commit altering test code; `de2db9f` (CI #72 `47532772215`), `747c84b` (CI #73 `47559252479`, adding `compose.wp08-uat.yaml`), and `24e89b1` (CI #74) preserved identical application and test source. Historical CI #70 (`47502346158`, PR #115 head `95466cd`, synthetic merge `e0755ef` on `e5b77ea`) recorded 106 backend, 247 frontend, and `B-01–B-12` counts; WP-07 and Reporting UI are integrated via PRs #115/#116.

Local frontend outcomes for `BB-UAT-01–12` were confirmed PASS by project author `Thu Thu Wai_3486`. Supporting backend authorization/persistence/reporting verification, isolated app restart and scoped Playwright results are recorded separately in [wp08-acceptance-handoff.md](sprints/sprint-3/evidence/wp08-acceptance-handoff.md). Exact per-AC mappings are in [wp08-per-ac-inventory.md](sprints/sprint-3/evidence/wp08-per-ac-inventory.md).

### Deliverable 2 D.4.5 reconciliation

Verified submitted Deliverable 2 (`Sprint2_Sec31_MT.pdf`): Team MT — Section 31 (`Moe Htet Aung_67070503482`, `Thu Thu Wai_67070503486`), submitted commit `89b448e4998012b6281e96de8a7edc5edee0fe95` (PR #95, 29 November 2026), deployed Cloud Run revision `borrowbase-00010-qm9`, CI/CD run `#46274487557`; Section `D.4.5 Coverage Gaps and Final Verification` (page 85) lists nine open Sprint 2 items, reconciled below against candidate `5d8e482`:

| D.4.5 Requirement / AC | Deliverable 2 Gap (p. 85) | Reconciled Status on `5d8e482` & Evidence |
|---|---|---|
| `FR-02/10; AC-F08-06–08` | Complete catalog ordering and mounted-browser refresh verification. | **CLOSED (CI / local UAT):** `f02.postgres.test.ts` (`PG-01`/`04`), `f08.search.api.test.ts`, `f08.refresh.ui.test.tsx`, `B-03` (CI #74), and `BB-UAT-10`. |
| `FR-06; AC-F04-06; BR-04; NFR-04` | Complete synchronized independent checkout race verification. | **CLOSED (CI):** `f04.postgres.test.ts` (`TEST-F04-06` two-client `pg_stat_activity` lock-wait contention) passed CI #74; `BB-UAT-08` confirmed competing-request behavior. |
| `FR-07/11; AC-F05-09, AC-F09-06; NFR-03` | Process-restart persistence and remaining populated-database upgrade verification. | **CLOSED (CI / local UAT); deployed OPEN:** `f09.restart.postgres.test.ts` (`TEST-F05-11`/`AC-F09-06`) & `populated-upgrade.test.cjs` passed CI #74; `BB-UAT-11` isolated app restart preserved identical DB/history digests (`BB-UAT-11-5d8e482-restart.json`). |
| `FR-11; AC-F09-06` | Remaining browser verification and F-09 acceptance review. | **CLOSED (CI / local UAT); independent sign-off OPEN:** `B-09` (CI #74) and `BB-UAT-11` confirmed by `Thu Thu Wai_3486`. |
| `FR-12; AC-F10-01–06; BR-11` | Implement and verify inventory reporting. | **CLOSED (CI / local UAT); deployed OPEN:** F-10 UI/API integrated (PR #116), `f10.postgres.test.ts`, `reports.ui.test.tsx`, `B-12` passed CI #74; `BB-UAT-12` reconciled DB/API/UI counts (`BB-UAT-11-12-5d8e482-backend.json`). |
| `NFR-05` | Execute the specified performance workload across all four endpoints. | **CLOSED (CI / local):** `nfr05.http.postgres.test.ts` (100 Assets, 500 Loans, 100 measured samples/endpoint, 0 errors, exact DTO oracles) passed CI #74; local `381459f` p95: 16.37 / 9.61 / 13.08 / 21.84 ms (`≤ 1,000 ms`). |
| `NFR-06/08` | Complete responsive, accessibility and failure-recovery checks. | **PARTIAL (automated PASS; human & recovery disposition OPEN):** `B-10`/`B-11` (CI #74) and targeted `127.0.0.1:13086` menu/route/dialog checks (`360/768/1280px`) passed; human `NFR-06` checklist (`WP08-A11Y-01`) and `WP08-RECOVERY-01` owner disposition remain open. |
| `NFR-02/07` | Complete candidate-specific deployed security and persistence verification. | **OPEN (Release Gate):** local auth/CSRF/Docker/migration checks passed CI #74; dependency risk review (`WP08-DEP-01/02`), `main` release, `Secure` cookie/HTTPS, and deployed persistence (`WP08-DEPLOY-01`) remain pending deployment. |
| `NFR-09` | Complete independent clean-checkout reproduction and final regression. | **TECHNICAL REPRODUCTION COMPLETE; independent/release OPEN:** recorded clean-checkout/Compose reproduction and CI regression evidence are available. Current macOS recovery limitations and tester attribution are in the acceptance handoff; independent acceptance and released-version reproduction/smoke remain open. |

This record maps the complete [SRS](srs.md) to the [feature inventory](features.md), the [Three-Sprint Plan](sprints/plan.md) and actual verification evidence, preserving FR/BR/NFR IDs, F-01–F-10, SYS-01/SYS-02 and verification references V-01–V-32.

## Current requirement coverage

Q-03 and the selected Q-04 due-date/backfill, inventory, search/filtering and reporting-scope policies were confirmed by MoeD3482 in [PR #73](https://github.com/thu734/Inventory-and-Borrowing-System/pull/73) at `b54f722` on 26 November 2026 (Asia/Bangkok). This confirms the reviewed contract baseline, not implementation, test execution or the new input/interface/performance selections dated 28 November 2026.

| Requirement | Feature / responsibility | Sprint | Verification approach / reference | Evidence status and limitations |
|---|---|---|---|---|
| FR-01 | F-01; SYS-01 | S1 | V-01: valid/invalid/inactive login, current identity, expiry/logout replay, invalid access denied; unit/API/PostgreSQL and browser checks. | CI #74 (`auth.api.test.ts`, `auth.postgres.test.ts`, `B-01`) + `BB-UAT-01` PASS (`Thu Thu Wai_3486`); deployed cookie/HTTPS & external sign-off pending. |
| FR-02 | F-02; SYS-01 | S1 | V-02: persisted Asset list/detail, model/category/code, serviceability and computed availability; UI states and F-03 selection seam. | CI #74 (`f02.api.test.ts`, `f02.postgres.test.ts`, `B-03`) + `BB-UAT-02` PASS (`Thu Thu Wai_3486`); human NFR-06 checklist pending. |
| FR-03 | F-03; F-02 selection; SYS-01 | S1/Lab 7 | V-03: eligible Asset saves session-derived owner/Asset, generated ID and PENDING status; owner cancellation saves CANCELLED with history and no Loan/Asset mutation; unavailable/forged input has zero write. Lab 7: AC-F03-10–16 / TEST-F03-10–16. | CI #74 (`f03.postgres.test.ts`, `f04.postgres.test.ts`, `B-04`) + `BB-UAT-03/04/05` PASS (`Thu Thu Wai_3486`); external sign-off pending. |
| FR-04 | F-03 retrieval; F-04 Loan creation; SYS-01 | S1/Lab 7 | V-04: own saved requests and active Loans survive refresh/restart; foreign lists/details withheld; actual checkout-created Loan displayed. | CI #74 (`f03.postgres.test.ts`, `B-04/06`) + `BB-UAT-03/05/07` PASS (`Thu Thu Wai_3486`); deployed persistence pending. |
| FR-05 | F-04; SYS-01 | S1 | V-05: Custodian lists/filters/retrieves department requests and active Loans with necessary Borrower/Asset identity; Borrower denied. | CI #74 (`f04.api.test.ts`, `f04.postgres.test.ts`, `B-02/05`) + `BB-UAT-06/07` PASS (`Thu Thu Wai_3486`); external sign-off pending. |
| FR-06 | F-04; F-02 availability; SYS-01 | S1/Lab 7 | V-06: selected PENDING request fulfilled and one active Loan created atomically; CANCELLED checkout rejected; Asset unavailable; repeat/unavailable checkout rejected without partial writes. Lab 7: AC-F04-10–13 / TEST-F04-10–13. | CI #74 (`f04.postgres.test.ts`, `B-05`) + `BB-UAT-07/08` PASS (`Thu Thu Wai_3486`); synchronized checkout race tracked under V-27. |
| FR-07 | F-05; SYS-01 | S2 | V-07: return once, recording time/receiver; availability respects serviceability; repeat rejected. | CI #74 (`f05.postgres.test.ts`, `B-07`) + `BB-UAT-09` PASS (`Thu Thu Wai_3486`); deployed return verification pending. |
| FR-08 | F-06; SYS-01 | S2 | V-08: safe S1-Loan migration/backfill preserves originals; existing active-loan views show due/overdue at the pre/equal/post boundary; returned Loans are not currently overdue. | CI #74 (`f06.checkout.postgres.test.ts`, `f06.loans.postgres.test.ts`, `f06-migration.test.cjs`, `populated-upgrade.test.cjs`) + `BB-UAT-07/09` PASS (reusing automated strict boundaries); external sign-off pending. |
| FR-09 | F-07; SYS-01 | S2 | V-09: model/Asset create/update and serviceability persist; Asset codes are unique, creation-trimmed, immutable and non-reused; reference damage and unauthorized editing rejected. | CI #74 (`f07.postgres.test.ts`, `B-08`) + `BB-UAT-10` PASS (`Thu Thu Wai_3486`); external sign-off pending. |
| FR-10 | F-08; F-02; SYS-01 | S2 | V-10: code/model search and category/availability filtering; combinations, matching, empty results and invalid input. | CI #74 (`f08.search.api.test.ts`, `f02.postgres.test.ts`, `B-03`) + `BB-UAT-10` PASS (`Thu Thu Wai_3486`); human NFR-06 review pending. |
| FR-11 | F-09; F-05/F-06 data; SYS-01 | S3 | V-11: completed history fields and responsible actors correct; Borrower ownership and Custodian department scope enforced. | CI #74 (`f09.restart.postgres.test.ts`, `B-09`) + `BB-UAT-11` PASS incl. isolated app restart (`Thu Thu Wai_3486`); external sign-off pending. |
| FR-12 | F-10; F-05/F-06/F-07 data; SYS-01 | S3 | V-12: inventory/category/serviceability/available/active/overdue counts reconcile at a consistent snapshot; forbidden reports denied. | CI #74 (`f10.postgres.test.ts`, `reports.ui.test.tsx`, `B-12`) + `BB-UAT-12` PASS (`Thu Thu Wai_3486`); deployed verification pending. |
| BR-01 | F-02, F-07, SYS-01 | S1 identity; S2 edit | V-13: duplicate/blank Asset codes rejected; verify compatible trim-only creation, immutable/non-reused codes and historical-code preservation under reviewed Q-04. | CI #74 (`f07.postgres.test.ts`, `foundation.test.ts`) + `BB-UAT-10` PASS; external sign-off pending. |
| BR-02 | F-02, F-03, F-04, F-05, F-07; SYS-01 | S1; S2 return/admin | V-14: SERVICEABLE/no-active-Loan matrix; request/checkout recheck eligibility; return recomputes availability without altering serviceability. | CI #74 (`f02/f04/f05.postgres.test.ts`) + `BB-UAT-02/09/10` PASS; external sign-off pending. |
| BR-03 | F-03, F-04; SYS-01 | S1/Lab 7 | V-15: different Borrowers may request one eligible Asset without reservation/priority; repeat/concurrent same-pair request returns 409 DUPLICATE_PENDING_REQUEST; only the owner may cancel while PENDING; later eligible request permitted after fulfillment or cancellation. Lab 7: AC-F03-10–16 / TEST-F03-10–16. | CI #74 (`f03.postgres.test.ts`, `f04.postgres.test.ts`) + `BB-UAT-04/05/08` PASS; external sign-off pending. |
| BR-04 | F-04, SYS-01 | S1 | V-16: competing checkouts produce at most one active Loan; loser/injected failure commits no partial state; direct database exclusivity safeguard. | CI #74 (`f04.postgres.test.ts` lock-wait contention) + `BB-UAT-08` PASS; external sign-off pending. |
| BR-05 | F-04, SYS-01 | S1/Lab 7 | V-17: Custodian-only PENDING → FULFILLED once; CANCELLED cannot checkout; Borrower/Asset taken from request; repeat/client identity forgery rejected. Lab 7: AC-F04-10–13 / TEST-F04-10–13. | CI #74 (`f04.postgres.test.ts`, `B-05`) + `BB-UAT-05/06/07` PASS; external sign-off pending. |
| BR-06 | F-01 through F-10; SYS-01 | S1; extend S2/S3 | V-18: active identity/session required; backend role and ownership predicates protect introduced lists/details/mutations. | CI #74 auth/feature PostgreSQL suites + `BB-UAT-05/06/11/12` API checks PASS; deployed verification pending. |
| BR-07 | F-05, SYS-01 | S2 | V-19: double/concurrent return rejected, return not before checkout, serviceability unchanged. | CI #74 (`f05.postgres.test.ts`) + `BB-UAT-09` PASS; external sign-off pending. |
| BR-08 | F-06; F-10 consumes results; SYS-01 | S2; S3 summaries | V-20: active past-due Loans overdue, returned Loans not overdue; agreed duration/boundary/timezone and preserved S1 backfill. | CI #74 (`f06.checkout/loans.postgres.test.ts`, `unit/f06.overdue.test.ts`) + `BB-UAT-07/09` PASS; external sign-off pending. |
| BR-09 | F-05, F-07, F-09, SYS-01 | S1 references; S2 edit; S3 history | V-21: database references protected; Asset model reassignment after BorrowRequest or Loan history and retirement during an active Loan are rejected; history retention preserved. | CI #74 (`f07.postgres.test.ts`, `foundation.test.ts`) + `BB-UAT-10` (`409 ASSET_MODEL_IMMUTABLE` / `ACTIVE_LOAN_RESTRICTION`) PASS; deployed data check pending. |
| BR-10 | F-04, F-05; SYS-01 | S1/Lab 7; S2 return regression | V-22: selected PENDING request fulfilled, CANCELLED checkout rejected, further checkout while unavailable rejected; competing requests remain PENDING without automatic fulfillment/cancellation/expiry/priority; later checkout rechecks after return. Lab 7: AC-F04-10–13 / TEST-F04-10–13. | CI #74 (`f04/f05.postgres.test.ts`, `B-05/07`) + `BB-UAT-05/07/08/09` PASS; external sign-off pending. |
| BR-11 | F-10; SYS-01 | S3 | V-23: serviceability partitions inventory; available Assets and Assets with active Loans are disjoint but need not cover inventory; overdue is an active-Loan subset. | CI #74 (`f10.postgres.test.ts`, `reports.ui.test.tsx`, `B-12`) + `BB-UAT-12` exact reconciliation PASS; external sign-off pending. |
| NFR-01 | F-01 through F-10; SYS-02 | S1; extend S2/S3 | V-24: protected endpoints enforce anonymous/role/owner boundaries; 401 invalid authentication, 403 forbidden role, same 404 for missing/foreign-owner detail. | CI #74 auth/feature suites + `BB-UAT-01/05/06/11/12` API checks PASS; deployed matrix pending. |
| NFR-02 | F-01; SYS-01/SYS-02 | S1; S3 regression | V-25: salted Argon2id hashes, opaque persisted sessions, eight-hour absolute expiry, logout/revocation, HttpOnly/SameSite=Lax cookies, deployed Secure, Origin/CSRF and response/log secrecy. | CI #74 (`auth.api.test.ts`, `auth.postgres.test.ts`, `unit/credentials.test.ts`); `WP08-DEP-01/02` triage and deployed HTTPS/`Secure` cookie checks pending. |
| NFR-03 | F-03, F-04, SYS-01/SYS-02 | S1; repeat changed setup S2/S3 | V-26: isolated fresh migration/seed twice without duplicate fixtures or transaction loss; saved request/Loan after backend restart/reconnect. | CI #74 (`populated-upgrade.test.cjs`, `f09.restart.postgres.test.ts`, foundation/seed) + `BB-UAT-11` isolated app restart PASS; `WP08-RECOVERY-01` disposition and deployed persistence pending. |
| NFR-04 | F-04, SYS-01/SYS-02 | S1 | V-27: synchronized independent competing transactions yield one success, one 409 and one active Loan; injected failure rolls back all writes. | CI #74 (`f04.postgres.test.ts` lock-wait contention) PASS; external sign-off pending. |
| NFR-05 | F-02, F-04, F-10, SYS-02 | S3 | V-28: NFR-05 fixture (100 Assets/500 Loans, 20 active/10 overdue), two readers, 10 warm-ups and 100 measured HTTP requests per catalog/active-Loan/report endpoint; nearest-rank p95 ≤1,000 ms, zero unexpected errors and correct results. F-10: AC-F10-06 / TEST-F10-06. | CI #74 (`nfr05.http.postgres.test.ts` PASS); historical CI #70 p95 `9.01/5.10/8.48/9.94 ms` and local `381459f` p95 `16.37/9.61/13.08/21.84 ms` (≤ 1,000 ms); release acceptance pending. |
| NFR-06 | F-01 through F-10; SYS-02 | S1 critical journey; S3 all screens | V-29: labeled controls/visible focus, keyboard operation, loading/empty/error states and no horizontal overflow/clipped actions at 360/1280px. | CI #74 (`B-11` 360/768/1280px) + targeted `5d8e482` (`127.0.0.1:13086`) Playwright menu/route/dialog checks PASS; human visual/keyboard/screen-reader checklist (`WP08-A11Y-01`) pending. |
| NFR-07 | SYS-02 | S1 design; Lab 5 during S2; S3 regression | V-30: review deployment design; later clean image, failed required check blocking release and accepted-release deployment preserving data without embedded secrets. | CI #74 Docker build + `5d8e482` isolated Compose stack PASS; `WP08-DEP-01/02` review, main release, and Cloud Run deployment/persistence pending. |
| NFR-08 | F-01 through F-10; SYS-02 | S1; extend S2/S3 | V-31: invalid/unavailable/fault cases return safe errors, no leaks/false success/partial writes; uncertain POST not automatically retried; explicit recovery. | CI #74 API/PG error/rollback tests + `B-10` PASS; `WP08-RECOVERY-01` owner disposition pending. |
| NFR-09 | F-01 through F-10; SYS-01/SYS-02 | S1; each increment S2/S3 | V-32: fresh-checkout documented install/build/test reproduction; independently testable domain/access logic; valid/invalid/unauthorized regression. | Recorded separate `ab43222` checkout and recovered local Compose reproduction PASS within their scopes; independent acceptance and released-version reproduction/smoke remain pending. See the handoff for recovery limitations. |

### UI requirement traceability

| UI target | Test mapping and local result | Outstanding verification |
|---|---|---|
| UI-01 / UI-02 | `frontend/src/app/routes.test.ts` and `shell.ui.test.tsx`: role-specific navigation, legacy/canonical routes, Back/Forward, focus and forbidden access. | `B-01/B-02` passed CI #74 + `BB-UAT-01/05/12` confirmed; human NFR-06 & deployed access checks pending. |
| UI-06 / UI-07; NFR-08 | `frontend/src/app/operations.test.ts`, `recovery.ui.test.tsx`, `shell.ui.test.tsx`, and `frontend/src/test/IntegratedFeatures.tsx`: pending/uncertain operations, no duplicate write, read-only reconciliation, drafts and refresh behavior; passed in E-06. | `B-04/B-08/B-10` passed CI #74; `WP08-RECOVERY-01` disposition pending. |
| UI-10 / UI-11; NFR-06 | Shell, feature and responsive tests plus CI #74 `B-11` and targeted `5d8e482` Playwright menu/route/dialog checks at 360/768/1280px. | Human visual, keyboard traversal, and screen-reader checks (`WP08-A11Y-01`) remain pending. |

The local frontend run in E-06 does not establish real-stack, PostgreSQL or Docker acceptance. The Linux CI result and final human acceptance are tracked separately; no local pass is a release approval.

## Historical candidate evidence — 29 November 2026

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

Historical requirement and decision revisions remain available in Git history and the linked contracts/evidence records. Approval provenance must not be inferred from a passing test.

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
