# WP-07 — integrated regression and final acceptance

This record preserves the WP-07 candidate results. See [final-main verification](../../../traceability.md#current-verification-baseline) and the [human accessibility checklist](wp07-manual-checklist.md) for later executions.

## Historical synchronization status — Issue #109

WP-07 correction commit `381459f17ef29191ba3b84042bafb82be73ae073` was merged locally with `origin/sprint3-staging` at `e5b77ea2418b8336da9a576c1fdd0f87d721bc84`. Staging includes PR #116 (Issue #108), its reporting UI and correction `e10ea02d9d200e7fc2459459b388de57058cdb7d`. PR #116's six checks succeeded on that head: [CI run 47497355969](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/47497355969). These are PR #116 results, not combined-branch results.

The corrected WP-07 local test and performance results below were obtained **before** synchronization and apply to `381459f`'s test content, not the merged source. The four p95 values remain 16.3657/9.6114/13.0768/21.8368 ms with zero unexpected errors. Earlier invalid-fixture/weak-validator measurements remain preliminary historical evidence. Combined-branch CI, including B-12 and active mutation-driven report invalidation, is **PENDING**; no combined B-12 pass is claimed. Human accessibility/visual review, independent UAT, final release/deployment and deployed persistence remain pending.

## Issue #109 mandatory corrections — 5 December

The earlier four-endpoint results in this document are preliminary: the original response validator did not establish exact records and the fixture did not consistently meet the 168-hour period. Their measurements remain historical, not NFR-05 passes. The WP-03 report-only 20.3616 ms remains separate historical evidence. The old table's `TEST-F05-09` restart label is incorrect: the approved restart mapping is **AC-F05-09 / TEST-F05-11**; TEST-F05-09 is the separate rollback test.

Tested source: `4be3433895ff06bc6bea532ec726641d1f5c5055` plus uncommitted corrections. SHA-256: `backend/tests/nfr05.http.postgres.test.ts` `B2C103A2F444EB3007FDD4D6EC1C48E936397C0FCC3A21493F51EDB45F010A72`; `backend/tests/f09.restart.postgres.test.ts` `BA6BB0D7FE0EC078CA90C9D187E486089BF1C0AA11187D073B708FAF522442C3`.

- The negative-validator test passed: repeated foreign Loans, duplicate owned Loans, wrong membership, incorrect availability/overdue and report aggregates are rejected. Every HTTP response is compared to ordered persisted DTO expectations for its actual reader.
- All 500 Loans satisfy exactly 168 hours and valid return timestamps. The owned fixture verifies 100 Assets, 500 Loans, 20 active on distinct Assets, 10 overdue and 480 returned; active due instants are at least 72 hours from the reference. Strict pre/equal/post overdue assertions pass.
- The actual API restart test compares both role histories before/after and requires both active collections to contain a real active control while excluding the returned Loan IDs, including the historical-null record. HTTP requests use fresh connections; owned PIDs changed from 9596 to 8112.
- Corrected p95 ms: catalog **16.3657**, Borrower Loans **9.6114**, Custodian Loans **13.0768**, report **21.8368**. Each endpoint used 10 warm-ups, 100 measured responses, exact expected data and zero unexpected errors. Individual timings are in ignored `.playwright-private/nfr05-http-performance.json`. This is local WP-07 evidence, not final integrated acceptance.
- Focused guarded runs: `BORROWBASE_TEST_SUITE=nfr05` 2/2 and `f09` 1/1. Full `npm run test:postgres` 191/191; backend unit/API/runtime 106/106; frontend 226/226; typecheck/build passed. No-artifact browser B-01–B-11 passed. Targeted containers `725aabd4d17c`, `2204359a04bd`, full-run containers `a542bf8a391d`, `583811b61e52`, and browser container `90a0b1448353` were removed; browser API/Vite children exited. Windows, Node 24.14.0, pinned PostgreSQL 16.

At the time of this pre-synchronization run, Issue #108 was a separate Reporting UI dependency. PR #116 is now integrated into staging; combined B-12, report invalidation and final acceptance remain pending verification.

## Historical pre-synchronization candidate and environment

- Worktree/branch: `borrowbase-sprint3-wp07` / `test/s3-wp07-integrated-acceptance`.
- Base candidate: `0a001c9f5ade911ace35a277eccaf4e6c52a9360` (`origin/sprint3-staging`, WP-06 merge).
- Execution: Windows, Node `v24.14.0`, npm lockfile, Docker Desktop local engine and the pinned PostgreSQL 16 image. The guarded runner generated disposable, labeled databases and removed its containers after every run.
- Applied migration sequence: `20261107043000_init`, `20261107070000_f03_pending_request_uniqueness`, `20261126090000_lab7_request_cancellation`, `20261128090000_f06_due_at`, `20261129090000_f06_writer_guard`.
- Sanitized local artifacts: `.playwright-private/f09-restart-persistence.json` records the two different owned API PIDs and persisted record IDs/timestamp; `.playwright-private/nfr05-http-performance.json` records all 400 NFR-05 timings. Neither contains credentials, cookies or raw authentication traffic.

## Requirement-to-test reconciliation

| Requirement / test | Pre-synchronization status | Evidence |
|---|---|---|
| TEST-REG-01; TEST-F04-06; NFR-04 controlled two-checkout contention | PASS | `backend/tests/f04.postgres.test.ts` creates two independent Prisma/app clients and a third lock-holder transaction. It observes two distinct PostgreSQL `pg_stat_activity` Asset lock waiters before release, then proves 201/409, one Loan, exactly one FULFILLED request and an untouched PENDING loser. |
| TEST-F09-06; TEST-F05-11 actual restart persistence | PASS | `backend/tests/f09.restart.postgres.test.ts` creates request/checkout/return through an actual API child process, verifies its owned PID is gone, starts a different PID against the same database and reads the returned record under Borrower and Custodian sessions. It also retains a historical `returnedBy: null` record. |
| TEST-F10-06; NFR-05 | PASS | `backend/tests/nfr05.http.postgres.test.ts` measures actual HTTP/JSON calls with two authenticated readers, 10 warm-ups and 100 samples per endpoint against 100 Assets / 500 Loans / 20 active / 10 overdue / 480 returned. Exact timings are private in `.playwright-private/nfr05-http-performance.json`. |
| Foundation, seed preservation and F-06 migration/writer cutover | PASS (existing coverage) | The five foundation assertions and twelve seed-preservation assertions were re-run in fresh owned databases; `prisma/tests/f06-migration.test.cjs` and `prisma/tests/f06-rollout.test.cjs` remain retained by `scripts/test-postgres.mjs`. No additional migration was introduced by WP-07. |
| B-01–B-12, L-01–L-05 and named manual NFR-06 visual checks | INCOMPLETE | Browser/manual acceptance has not been claimed. The task forbids manufacturing screenshots/traces; browser integration/manual review remains a release dependency. |
| Independent clean-checkout/Docker reproduction | INCOMPLETE | The isolated worktree was installed with `npm ci`, Prisma generated, and guarded Docker/PostgreSQL tests executed. A separately cloned clean checkout plus compose reproduction has not yet been executed. |

## Historical preliminary NFR-05 result

The run reported zero errors and the p95 values below. Its validator did not establish full record correctness and its fixture did not consistently satisfy 168 hours; these values are preliminary historical measurements, not a valid NFR-05 pass.

| Endpoint | p95 (ms) | Result |
|---|---:|---|
| `GET /api/v1/assets` | 12.5910 | PRELIMINARY |
| `GET /api/v1/me/loans` | 10.0394 | PRELIMINARY |
| `GET /api/v1/custodian/loans` | 12.0312 | PRELIMINARY |
| `GET /api/v1/custodian/reports/inventory` | 24.0062 | PRELIMINARY |

The earlier WP-03 report-only local p95 (`20.3616 ms`) remains historical evidence; it is not overwritten or represented as this integrated four-endpoint run.

## Regression totals

The final guarded PostgreSQL runner completed **189/189** assertions: auth 5, F-02 11, F-03 31, F-04 20, F-05 22, F-06 checkout 5, F-06 loans 13, F-07 40, foundation 5, seed 12, F-09 restart 1, NFR-05 1, F-10 11, F-10 fault 1, and F-06 migration/writer cutover 11. The frontend suite completed **226/226** assertions. The command output was retained locally at `.playwright-private/wp07-full-postgres.log`.

## Commands and resource ownership

`npm.cmd ci`, `npm.cmd run db:generate`, `npm.cmd run typecheck`, and `npm.cmd run test:postgres` were executed in this isolated worktree. Focused runs used `BORROWBASE_TEST_SUITE=f09` and `BORROWBASE_TEST_SUITE=nfr05`; this selector cannot accept a connection, container, port or database override. The runner verifies local Docker, exact image, generated nonce label, container ID, loopback bindings and database identity before writing, and removes only verified owned containers. The restart/performance tests stop only their spawned API children and prove PID termination before reuse.

## Historical pre-synchronization release blockers

Continuation, 5 December: freshly fetched `origin/sprint3-staging` remains `0a001c9f5ade911ace35a277eccaf4e6c52a9360`. WP-05/06 are merged, but `frontend/src/app/App.tsx` still renders Reports unavailable, so B-12 and report invalidation are INCOMPLETE. `node scripts/e2e/startup-probe.mjs --baseline-no-artifacts` passed automated B-01–B-11 and its L-01 subset; the runner confirmed its API and Vite processes exited and removed owned container `c843c93b56a4`. This does not establish L-02–L-05 or human accessibility acceptance. An earlier invocation of the default baseline inadvertently enabled private screenshots/traces; no such artifacts were used as acceptance evidence.

The earlier foundation/seed and F-06 tests establish their specific assertions; they do not establish a complete populated upgrade through all five migrations with snapshots of all related entities. That broader preservation requirement remains INCOMPLETE. Independent clean-checkout and isolated Compose reproduction also remain INCOMPLETE.

## Continuation: independent verification

The preceding paragraph records the earlier state and is superseded as follows. `prisma/tests/populated-upgrade.test.cjs` PASS: in an owned isolated schema it applies all five migrations in order, snapshots two users, one model, two Assets, two fulfilled requests and active/returned Loans, compares unchanged fields, validates relationship joins and actor attribution, checks null cancellation fields, 168-hour due-date backfill and the writer trigger. The test cleans its schema; the guarded runner removed containers `2a2b1eee0e1c` and `6e9918c3a6c7` after 190 passing PostgreSQL assertions. Existing F-06 and seed tests remain intact.

Independent checkout `borrowbase-wp07-independent` was cloned at base `0a001c9f5ade911ace35a277eccaf4e6c52a9360`; all eight changed/untracked candidate files were copied and individually matched with SHA-256 before verification. The new upgrade test hash was `5D6157FD560C145D0B639ADB5141485DC75BFFCB8F9FFCA2F073CBA83BB216F4`. `npm ci`, `npm run db:generate`, `npm run typecheck`, `npm run build`, `npm run test:unit` (27), `npm run test:api` (21), `npm run test -w frontend` (226), and `npm run test:postgres` (190) passed. The latter used new databases and removed containers `4625bb05e367` and `f30339a1d728`. Windows 10.0.26300, Node 24.14.0, npm 11.9.0, Docker 29.5.2, Compose 5.1.3, PostgreSQL 16 pinned image. Independent run p95 ms: catalog 11.9620, borrower loans 9.5033, custodian loans 11.6477, report 18.7637. Timings are retained in the independent checkout's ignored `.playwright-private/nfr05-http-performance.json`.

Isolated Compose project `wp07verify20261205` used the repository Dockerfile and pinned PostgreSQL image with a separate verification Compose configuration, project-scoped volume/network and ephemeral loopback port. Build, migrations, seed, `/api/health`, `/api/ready`, and `/` passed. Restart readiness passed on retry after an immediate connection failure; full data persistence across database recreation was not verified. `down --volumes --remove-orphans` removed its containers, network and volume. Existing Compose hard-coded team resources were not used. Runtime npm audit reported 5 findings (4 high, 1 critical): cross-spawn and Prisma CLI dependencies. The runtime Docker stage explicitly removes Prisma CLI/config, deepmerge-ts and effect; exposure of the remaining cross-spawn path requires further review. No dependency upgrades were performed.

At this pre-synchronization checkpoint, L-02 detail/filter, L-03 reference/form and L-04 history had partial automated coverage; L-05 and human review were incomplete, and the Reporting UI was not yet integrated. PR #116 now supplies the UI, but combined B-12/report invalidation and the [manual checklist](wp07-manual-checklist.md) remain pending.

## Historical final pre-review verification, 5 December

Fetched staging remains `0a001c9f5ade911ace35a277eccaf4e6c52a9360`; source code and tests remain the previously independently verified candidate. The no-artifact browser runner passed B-01–B-11, removed owned container `e8c15c564795`, and confirmed API and Vite exit. B-12 and reporting invalidation remain INCOMPLETE. L-01 has baseline coverage; L-02–04 have partial automated coverage, L-05 and human review are INCOMPLETE. The final guarded PostgreSQL suite passed 190 tests and removed owned containers `2437bba16d20` and `aebccb78184b`; frontend 226, backend unit 27 and auth API 21 passed, with typecheck and build. This auth API command does not establish a full standalone backend API-suite total. Final NFR-05 p95 ms: catalog 15.0665, borrower loans 9.4863, custodian loans 11.8521, report 19.7873; each has 100 measurements and zero reported errors. Full samples are in ignored `.playwright-private/nfr05-http-performance.json`; prior summaries above remain historical.

The isolated Compose project `wp07persist1205` seeded synthetic identities and Assets and created a fulfilled request and returned Loan with checkout/return actor relationships. It restarted the API, recreated the PostgreSQL container while retaining its owned volume, waited for readiness with bounded polling, and compared all data-only INSERT snapshots byte-for-byte before and after. Container IDs differed; health, readiness and frontend returned 200. Its containers, network and volume were removed. This uses a separate project-scoped Compose file because the repository file hard-codes team resource names and ports.

### Dependency review

`npm audit` reports six affected package entries: `cross-spawn` 7.0.6 (critical GHSA-ghv9-86vm-4v8m, high GHSA-m6qr-m48x-3xhh and GHSA-w3gc-668g-rf8f), `ws` 8.22.1 (high GHSA-37g9-w4hg-h9qr), `deepmerge-ts` 7.1.5 (high GHSA-ggr8-5vv4-36mx), `effect` 3.21.0 (high GHSA-7589-6fvf-x4pw), and the affected transitive dependants `@prisma/config` 6.19.3 and `prisma` 6.19.3. Paths: backend argon2 → cross-env → cross-spawn; frontend development jsdom → ws; Prisma CLI → @prisma/config → deepmerge-ts/effect. Audit reports a non-major fix available for cross-spawn and ws, and a major Prisma remediation for the latter chain; no remediation was applied.

Inspection of the built Linux runtime image found cross-spawn 7.0.6 present; ws, Prisma CLI/config, deepmerge-ts and effect were absent. The cross-spawn advisories are Windows command-spawning vulnerabilities; the runtime image is Linux and application-source inspection found no direct child-process spawning. This reduces the indicated runtime exposure but does not prove every transitive execution path safe. Build/development Windows environments retain the affected dependency; dependency owner review and compatible remediation remain open before release. At that earlier checkpoint the reporting UI was also incomplete; PR #116 has since integrated it. Complete L-02–L-05/manual NFR-06 checks, full D.4.5 reconciliation and deployed security remain incomplete; a review PR does not constitute acceptance or merge approval.

- Execute the integrated browser plan, distinguish automated results from the required manual 360/768/1280 keyboard/focus/menu/dialog/visual review, and record no fabricated manual outcome.
- Perform the separate clean-checkout and compose reproduction against the final merged source SHA.
- Re-run the final integrated suite after any further staging merge and attach its exact source SHA. Do not open a review PR until those release-level dependencies are resolved.
