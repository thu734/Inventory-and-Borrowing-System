# WP-03 F-10 API evidence

## RED

- Source: `3b2855b62644f09c1c172faff887ca560c7f15d9`, uncommitted test and runner addition.
- Command: `npm run test:postgres`. RED test file SHA-256: `750FC38515A17BA53B31B0EFFB207E8E3C2C31990081EE9CC08DD76D98EA68CB`.
- The original test file was subsequently extended; its exact RED patch was not retained separately. The source and original test hash identify it but do not reconstruct that diff.
- Owned container `5a5c25be3dcd`, dedicated migrated F-10 database. Real Custodian login returned 200; `GET /api/v1/custodian/reports/inventory` returned 404 where the test expected 200. One test failed for the missing route; runner exited 1 and reported removal of the verified owned container.
- At the time of this original RED, mixed-case/non-ASCII collation and null active-loan due-date policies were proposed, not yet approved; subsequent approval and verification are recorded below.

## Local implementation results

- Earlier guarded `npm run test:postgres`: F-10 7 tests passed; existing PostgreSQL suites 163 passed; F-06 migration/rollout 11 passed; zero failures. The F-10 tests include empty and mixed aggregates, role and query checks, sanitized errors, synthetic inactive/invalid sessions, a repeatable-read concurrent return barrier, the strict equality boundary and the performance fixture. The subsequent field-level no-write hardening is recorded below.
- Snapshot: a second Prisma client commits the existing Custodian return transaction after the reader's first aggregate and before its later loan counts. The response retains the original active/overdue and availability counts. The fixture is restored only in the owned disposable database.
- Performance: 100 Assets, 500 Loans, 20 active, 10 overdue, 480 returned; 10 warm-ups, 100 measured responses from two authenticated readers. All responses matched the independent fixed fixture oracle. Nearest-rank p95 was 18.3059 ms (observation 95), with 0 unexpected errors. All individual measurements are recorded in `wp03-f10-performance.json`. Windows 11 x64, AMD Ryzen 5 7535HS, 12 logical CPUs, 25,042,907,136 bytes RAM, Node 24.14.0, npm 11.9.0, PostgreSQL 16 pinned by the runner image digest. This is a local measurement, not a production SLA.
- Backend regression 106 passed; frontend regression 111 passed; typecheck, production build, actionlint and `git diff --check` passed. The browser baseline was not rerun for WP-03.
- Final run's verified owned PostgreSQL containers `7290bff3c10a` and `b8c9ade334c8` were removed. The previous RED and failed test-order run also reported cleanup. No unknown database was selected.
- CI locally adds the F-10 suite to the PostgreSQL job and preserves the merged browser job and evidence gate. GitHub Actions has not run this uncommitted work.

## Unresolved decisions and readiness

The teammate decisions supplied for WP-03 finalization approve `C` category ordering and a sanitized 500 for active Loans with null due dates; the [F-10 contract and embedded STS](../contracts/F-10-inventory-reporting.md) record those requirements. See the later refinement verification below. No complete F-10 acceptance is claimed; UI/B-12 are out of scope here.

## Contract review and test hardening

- The historical proposal and impacts are recorded separately in `wp03-contract-decisions.md`; both decisions were subsequently approved, without implying production implementation or verification.
- TEST-F10-03 now compares all persisted fields of every Model, Asset, BorrowRequest and Loan in a nonempty fixture before and after a successful report and rejected query, Borrower and anonymous requests. It does not assert that authentication/session records are unchanged.
- The TEST-F10-04 barrier pauses the report after its first query completes within the Repeatable Read transaction; a separately constructed Prisma client commits the existing return operation before the reader resumes. Active/overdue counts and Asset availability must remain from the original snapshot. No separate READ COMMITTED negative-control run was performed.
- TEST-F10-06 directly verifies 100 Assets, 500 Loans, 20 active on distinct Assets, 10 overdue and 480 returned; every measured response is compared with the fixed fixture oracle. The original 100 saved timings independently recompute to observation 95 = 18.3059 ms. The hardening rerun recorded 100 correct responses, zero unexpected errors and p95 30.1907 ms; raw timings are in `wp03-f10-performance-hardening.json`. The measurement artifact is written only after all measurements succeed; a failing or interrupted run may leave an older private artifact, so never infer its result from the file alone.
- The original RED patch was not retained, as noted above; its hash is not a substitute for a reproducible diff. GitHub Actions and the Linux real-stack browser job remain unverified for this worktree. The F-10 CI addition leaves the WP-02 Chromium job and evidence dependencies intact.
- Hardening verification: `npm run test:postgres` passed 8 F-10 tests, 163 existing PostgreSQL tests and 11 F-06 migration/rollout tests. Backend regression passed 106 tests; frontend regression passed 111; typecheck, build, actionlint and `git diff --check` passed. The runner removed owned containers `37fca764cb85` and `8e0e34901709`; a subsequent query for the run's exact ownership label found none. No GitHub Actions run is claimed.

## Approved refinements: testability stop

The user supplied teammate approval for both F-10 decisions. The F-10 contract's embedded STS now specifies the category ordering and active/returned null-due-date cases. The F-06 cutover migration repairs existing nulls and its enabled BEFORE INSERT OR UPDATE trigger fills any new null `dueAt` for every Loan. At this point the real-PostgreSQL invalid-row test was blocked; the later approved Option B run below resolves that active-row case using controlled fault injection. The earlier query-result simulation remains separate evidence.

## Approved refinement verification

- RED: `npm run test:postgres` on the previous report implementation produced 3 failures and 8 passes in F-10: the real mixed-case/non-ASCII C-collation assertion differed from the database-default result, and both simulated null-due-date checks observed no integrity query. Owned container `10719aac3e4a` was removed. The source was staging `3b2855b62644f09c1c172faff887ca560c7f15d9` plus the uncommitted WP-03 changes and test additions.
- GREEN: the report uses query-local PostgreSQL `COLLATE "C"` and validates active null due dates inside its Repeatable Read transaction. The real PostgreSQL category test and existing real snapshot and valid-data tests passed. A test-only Prisma query extension simulates active and returned null-due-date query results; it verifies transaction scope/isolation, sanitized 500 without report data for the active case, success for the returned case, and unchanged persisted domain rows. This is not real PostgreSQL invalid-row coverage.
- The final guarded run passed 11 F-10 tests, 163 existing PostgreSQL tests and 11 F-06 migration/rollout tests. Backend and frontend regressions passed 106 and 111 tests; typecheck, build, actionlint and diff check passed. The runner removed its verified containers `f329f62aaee2` and `3e2a3addf544`. No trigger, schema, migration or deployment configuration was modified.
- Performance: the same 100-Asset/500-Loan fixture, two readers, 10 warm-ups and 100 correct measured responses yielded nearest-rank p95 19.8148 ms and zero unexpected errors. Raw samples are in `wp03-f10-performance-refinements.json`. This is a local measurement, not GitHub CI or production evidence.

## Option B: real PostgreSQL fault injection

- The user reports explicit teammate approval for Option B. Command: `npm run test:postgres`, source commit `6fafb660bb1af86ef37363c10ed9c430db5dacdb` plus the uncommitted test and runner changes. The runner created PostgreSQL 16 container `38fecc4e2be3`, owner nonce `c512fe2cb13316a23615fdc8`, and dedicated database `borrowbase_sys01_f10_fault_c512fe2cb13316a23615fdc8`. The test checked the exact container ID/name/image/label, local Docker endpoint, loopback port, database name and role, then matched the PostgreSQL system identifier from container-local `psql` and the TCP Prisma connection. No supplied arbitrary database was accepted.
- In a bounded transaction the test disabled only `Loan_dueAt_writer_guard`, compared all non-internal trigger states, inserted an active Loan with null `dueAt`, re-enabled the trigger and committed. A separate query confirmed the persisted nulls. Authenticated HTTP returned sanitized 500 with no data; before/after comparisons found no domain writes. The invalid Loan was removed; a fresh null-due-date insert received checkout + 168 hours and the trigger states matched the original. Finally, owned test rows were removed and no invalid active Loan remained. This is real PostgreSQL evidence, distinct from the earlier simulated query-result test.
- The guarded run passed 1 real fault test, 11 existing F-10 tests, 163 existing PostgreSQL tests and 11 F-06 migration/rollout tests. The runner reported removal of containers `38fecc4e2be3` and `ac7a6ca149b0`. A direct fault-test invocation without runner proof and a runner invocation with inherited ownership variables both failed before database access. Backend/frontend regression: 106/111 passed; typecheck, build, actionlint and diff check passed. GitHub Actions and deployment were not executed.
- TEST-F10-06 captured 100 correct measured responses, zero unexpected errors and nearest-rank p95 20.3616 ms. Raw samples are in `wp03-f10-performance-option-b.json`; this is a local measurement.
