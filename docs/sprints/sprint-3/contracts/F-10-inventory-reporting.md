# F-10 — Inventory Reporting

Synchronization note: PR #116 (Issue #108), including reporting UI and active invalidation/stale-response tests, merged into staging `e5b77ea2418b8336da9a576c1fdd0f87d721bc84`. Its six PR checks passed on `e10ea02d9d200e7fc2459459b388de57058cdb7d`; combined WP-07 CI and human acceptance remain pending. Historical status below is retained.

Status: **Selected implementation baseline, 28 November 2026, subject to normal PR review. PR #73 confirmed reporting scope; the concrete interface and performance target below are new selections. Not implemented; tests not executed. Current candidate audit on 29 November 2026 found no F-10 route, store/query, UI, test or performance harness.**

Current Issue #108 update: the API is integrated via PR #103, with existing snapshot, C-collation, authorization and Option B regression. The Reports task now presents the four contracted totals and category/serviceability tables using shared Option E shell components. This current-status note supersedes the historical implementation status above; it does not claim full integrated acceptance. TEST-F10-05 maps to `frontend/src/features/reports/reports.ui.test.tsx` and `frontend/src/app/reports.integration.test.tsx`; B-12 and the Reports portion of B-11/L-05 map to `scripts/e2e/baseline.mjs` and `reports.assertions.mjs`. PR #116's real-stack CI passed on its head; combined WP-07 CI and manual acceptance remain to be recorded separately.

## Traceability and scope

Requirements: FR-12; BR-02, BR-06, BR-08, BR-11; NFR-01, NFR-05, NFR-06, NFR-08, NFR-09.

Dependencies: F-05 returns, F-06 due/overdue, F-07 inventory, SYS-01 persistence and Q-04 summary semantics.

## Feature SDS and contract

A Custodian retrieves read-only inventory summaries from one consistent persisted-data snapshot. The report includes totals by category and serviceability, available Assets, active Loans and overdue active Loans. Confirmed Q-04 reporting scope uses serviceability categories that partition inventory. Available Assets and Assets with active Loans are disjoint, but need not cover total inventory; overdue Loans are a subset of active Loans. Reporting preserves the immutable, non-reused Asset-code identity recorded by F-07; it does not rewrite historical codes. NFR-05’s local performance contract is selected below on 28 November 2026; PR #73 is not claimed to have approved its numerical target.

Route: `GET /api/v1/custodian/reports/inventory`. Reuse F-01 authentication and CUSTODIAN guard; anonymous is 401, Borrower is 403, unknown query parameters are `400 INVALID_INPUT`, and persistence failures are sanitized 500/503. Return `200 {data:{totalAssets, byCategory, byServiceability, availableAssets, activeLoans, overdueLoans}}`; category entries are `{category, count}` ordered by category ascending, `byServiceability` is an object with integer counts under `SERVICEABLE`, `MAINTENANCE` and `RETIRED`, including zeros; all totals/counts are nonnegative integers. Empty inventory returns zero totals and an empty category collection. Derive all counts from one PostgreSQL repeatable-read transaction snapshot and one captured server time for the strict overdue boundary. The UI presents four read-only total values plus semantic category and serviceability tables, following approved Option E S-11. These are displays of the existing response fields, with no new metrics or reporting store.

Performance contract (new selection, 28 November 2026): use SRS NFR-05’s isolated local PostgreSQL fixture of 100 Assets and 500 Loans, including all serviceability states, 20 active Loans on distinct Assets (10 overdue) and 480 returned Loans. Measure authenticated `GET /api/v1/custodian/reports/inventory` with two concurrent readers, 10 warm-up requests followed by 100 measured requests total. Time each complete HTTP request through JSON-body receipt, excluding login/setup; sorted observation 95 of 100 (nearest-rank p95) must be ≤1,000 ms with zero unexpected errors and correct counts. Record hardware, runtime/database versions, fixture, individual timings and all failures. Existing Node HTTP timing, Vitest/Supertest and disposable PostgreSQL infrastructure can support a future harness; no performance harness or result is claimed here. This is a local course-project target, not a production SLA.

### Approved teammate refinements

The teammate decisions supplied for WP-03 finalization approve these refinements; they do not retroactively change the historical PR #73 scope or claim implementation or execution:

- Sort F-10 report categories in PostgreSQL using `COLLATE "C"`, retaining and grouping exact stored category values. This applies only to F-10 reporting; do not change database-wide collation or existing category/filter semantics.
- Within the same Repeatable Read transaction as the report aggregates, treat any active Loan (`returnedAt IS NULL`) with `dueAt IS NULL` as a data-integrity error. Return a sanitized HTTP 500 without report data or automatic repair. A returned Loan with a null due date does not trigger this active-Loan check. No schema changes are required.

## Acceptance criteria and STS

| AC | Expected result | STS |
|---|---|---|
| AC-F10-01 | Authorized Custodian receives category/serviceability totals | TEST-F10-01 |
| AC-F10-02 | Available, active and overdue counts reconcile | TEST-F10-02 |
| AC-F10-03 | Unauthorized users cannot access reports | TEST-F10-03 |
| AC-F10-04 | Report is internally consistent at one snapshot | TEST-F10-04 |
| AC-F10-05 | Read-only UI has loading, empty and failure states | TEST-F10-05 |
| AC-F10-06 | NFR-05 reporting operation meets p95 ≤1,000 ms with zero unexpected errors and correct counts on the specified local fixture | TEST-F10-06 |

| Test ID | Level | Inputs | Expected outcome |
|---|---|---|---|
| TEST-F10-01 | API/PostgreSQL | Categorized Assets/serviceability, empty inventory, uppercase, lowercase and non-ASCII categories | Defined response shape, exact stored values and PostgreSQL `COLLATE "C"` ascending category ordering; zero serviceability/totals match persistence |
| TEST-F10-02 | PostgreSQL | Active/returned/overdue Loans; null due dates on active and returned Loans | Counts reconcile; overdue is an active subset; invalid active null due date fails inside the report snapshot; returned null due date does not trigger that check |
| TEST-F10-03 | API/security | Borrower/anonymous/Custodian, query-bearing request and invalid active due date | 403/401/200 respectively; query parameters return 400; active null due date returns sanitized 500 without report data; persisted domain fields are unchanged and no repair occurs |
| TEST-F10-04 | PostgreSQL | Concurrent state changes | One internally consistent snapshot |
| TEST-F10-05 | UI | Loading/empty/database failure | Clear recoverable states |
| TEST-F10-06 | Performance | 100 Assets/500 Loans, 20 active/10 overdue, two readers, 10 warm-ups, 100 measured HTTP requests | Nearest-rank p95 ≤1,000 ms; zero unexpected errors; counts correct; record environment, timings and failures. NOT EXECUTED |

**TEST-F10-03 Option B:** The user reports teammate approval for controlled fault injection in a fresh runner-owned disposable PostgreSQL database. Verify container identity, local endpoint, database/role and PostgreSQL system identity before any writes. In a bounded transaction, disable only `Loan_dueAt_writer_guard`, create the active null-due-date Loan, re-enable that trigger and commit. Verify the persisted row independently, then exercise the real authenticated report and require sanitized 500 without report data or domain writes. Remove test rows, verify trigger restoration and verify a subsequent null-due-date insert is populated by F-06. Restore and clean up in failure paths; never use an arbitrary database URL, disable all triggers or alter replication settings. The earlier query-extension simulation remains separate evidence. Approval is for this isolated test, not for production or permanent schema changes.

## Definition of Done

Q-04 reporting scope confirmed; selected interface/performance baseline reviewed; contract/SDS/STS reviewed; report scope and snapshot behavior implemented; authorization/reconciliation tests pass; F-01–F-09 regression and release evidence are complete. This contract does not claim current implementation.
