# WP-08 Acceptance Record — Candidate `5d8e482`

## Metadata and Scope

- **Tested commit:** `5d8e482662ed5945dd49fbcef9e277c53fad0e2f` (Merge PR #117 on `origin/sprint3-staging`)
- **Environment:** Isolated local instance at `http://127.0.0.1:13086/` (`wp08mac-9d22c3d5ece76537`, PostgreSQL 16 `wp08_uat_owned`); macOS 15.7.4 ARM64, Docker Desktop 4.102.0 / Engine 29.10.1 / Compose 5.8.1; application image `linux/amd64`. This is synthetic loopback UAT, not production deployment.
- **Test date:** 10 December 2026 (Asia/Bangkok)
- **Tester attribution:** `Thu Thu Wai_3486` (confirmed all manual frontend checks for BB-UAT-01–12 passed and confirmed all performed backend verification checks passed). Supporting API/database checks and targeted read-only Playwright checks were executed by the AI assistant against the same isolated instance and reviewed/confirmed by the tester; Thu Thu Wai is a project author, so these results are developer verification. See [final acceptance status](#final-acceptance-status) for subsequent release and independent evidence.
- **CI baseline:** [CI #74](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/47622112461) passed all six jobs (`Typecheck and build`, `Unit, API and UI tests`, `PostgreSQL integration tests`, `Docker build`, `Playwright Chromium baseline` `B-01–B-12`, and `CI evidence summary`) on PR #117 final head `24e89b151b479b79126d203ec69d00fdbcccbdb0` (identical tree to `5d8e482`; last test-code edit in PR #117 was `b706f43`, CI run `47514346430`; historical PR #115 counts remain attributed to CI #70 `47502346158` on `95466cd` / `e0755ef`). Central matrix and Deliverable 2 D.4.5 reconciliation: [docs/traceability.md](../../../traceability.md#current-verification-baseline); per-AC inventory: [wp08-per-ac-inventory.md](wp08-per-ac-inventory.md).

---

## Consolidated UAT Results (BB-UAT-01–12)

Frontend outcomes below were explicitly confirmed by the tester; supporting API/database execution is attributed separately. Human exact-clock boundary execution in case 09 was not performed: existing automated assertions supply that evidence. Cases used synthetic fixtures (`WP08-UAT-S`, `M`, `L`, `C`, `R`, `H1`, `H2`) with accounts `borrower@example.test` (Borrower A), `borrower-b@example.test` (Borrower B), and `custodian@example.test` (Custodian). Credentials, cookies, and CSRF tokens are omitted from evidence.

| Case ID & Purpose | Expected Outcome | Actual Outcome | Frontend (Confirmed) | Backend (Verified) | Tester Attribution | Repository-Relative Evidence |
|---|---|---|---|---|---|---|
| **BB-UAT-01**<br>Authentication & session lifecycle (`F-01`, Issue #66) | Required-field checks send no POST; wrong password fails safely; Borrower login persists across reload; logout revokes access to `#/my-requests`. | Required-field validation, `401` failure, `200` login/identity, reload persistence, `204` logout, and `401` post-logout protection at `#/my-requests` all succeeded. | **PASS** | **PASS** (Network: `login` 401/200, `me` 200, `logout` 204, `me` 401; CI #74 `auth.api.test.ts`, `B-01`) | `Thu Thu Wai_3486` | [BB-UAT-01-authentication-session-access.png](uat-screenshots/BB-UAT-01-authentication-session-access.png); [backend/tests/auth.api.test.ts](../../../../backend/tests/auth.api.test.ts); [scripts/e2e/baseline.mjs](../../../../scripts/e2e/baseline.mjs) |
| **BB-UAT-02**<br>Equipment catalog & availability (`F-02`) | Only `SERVICEABLE` Assets without an active Loan (`S`, `C`, `H1`, `H2`, `ThinkPad`) are available; `MAINTENANCE` (`M`, `Raspberry Pi`) and loaned (`L`) cannot be requested; unavailable API requests fail with no writes. | UI displayed available vs unavailable states accurately; Borrower A API requests on `WP08-UAT-M` and `WP08-UAT-L` both returned `409 ASSET_UNAVAILABLE` with identical before/after DB digest (`52438733...`). | **PASS** | **PASS** (`409 ASSET_UNAVAILABLE` ×2; `domainUnchanged: true`) | `Thu Thu Wai_3486` | [BB-UAT-02-equipment-availability.png](uat-screenshots/BB-UAT-02-equipment-availability.png); [BB-UAT-02-5d8e482-backend.json](uat-technical/BB-UAT-02-5d8e482-backend.json); [backend/tests/f02.postgres.test.ts](../../../../backend/tests/f02.postgres.test.ts) |
| **BB-UAT-03**<br>Saved borrowing request persistence (`F-03`) | Submitting request for `WP08-UAT-S` persists one `PENDING` request with stable UUID across reload; Asset stays available with zero Loans. | Created `18dc924d-cde9-42b6-a02d-2d9d6dd1df64` (`PENDING`, `borrower@example.test`), retained ID/status after reload; `WP08-UAT-S` remained `SERVICEABLE` with `0` Loans. | **PASS** | **PASS** (Persisted `PENDING` row verified; `0` Loans on `S`) | `Thu Thu Wai_3486` | [BB-UAT-03-persisted-pending-request.png](uat-screenshots/BB-UAT-03-persisted-pending-request.png); [BB-UAT-03-5d8e482-saved-state.json](uat-technical/BB-UAT-03-5d8e482-saved-state.json); [backend/tests/f03.postgres.test.ts](../../../../backend/tests/f03.postgres.test.ts) |
| **BB-UAT-04**<br>Duplicate pending request denial (`F-03`) | Repeating request for `WP08-UAT-S` while `PENDING` is rejected with conflict; original request and count remain unchanged. | UI showed `"You already have a pending request for this asset."`; API attempt returned `409 DUPLICATE_PENDING_REQUEST`, preserving 1 `PENDING` request (`18dc924d...`) and `0` Loans (`0ecc7487...`). | **PASS** | **PASS** (`409 DUPLICATE_PENDING_REQUEST`; `domainUnchanged: true`) | `Thu Thu Wai_3486` | [BB-UAT-04-duplicate-request-rejection.png](uat-screenshots/BB-UAT-04-duplicate-request-rejection.png); [BB-UAT-04-5d8e482-backend.json](uat-technical/BB-UAT-04-5d8e482-backend.json); [backend/tests/f03.postgres.test.ts](../../../../backend/tests/f03.postgres.test.ts) |
| **BB-UAT-05**<br>Ownership, signed-out denial & cancellation (`F-03`, `BB-EX-01–03`, Lab 7) | Borrower B sees only own list and indistinguishable `404` for A's request; signed-out deep link requires sign-in; unauthorized cancels (`404` B / `403` Custodian) fail; owner cancel persists `CANCELLED` (`409` repeat/checkout); new `S` request permitted. | B received `"Resource not found."` (`404`); signed-out deep link denied; pre-cancel B `404 NOT_FOUND` & Custodian `403 FORBIDDEN` left state unchanged; A cancelled `18dc924d...` (`CANCELLED`, `2026-12-10T11:43:23.865`); repeat cancel & Custodian checkout returned `409 REQUEST_NOT_PENDING`; A created new `PENDING` request `4e0e525a-0810-4392-af4a-6c73b9eeb1b1`. | **PASS** | **PASS** (Pre-cancel `404`/`403`, persisted `CANCELLED`, post-cancel `409` ×2, re-request `PENDING`) | `Thu Thu Wai_3486` | [BB-UAT-05-ownership-rejection.png](uat-screenshots/BB-UAT-05-ownership-rejection.png); [BB-UAT-05-successful-cancellation.png](uat-screenshots/BB-UAT-05-successful-cancellation.png); [pre-cancel JSON](uat-technical/BB-UAT-05-5d8e482-pre-cancel.json); [post-cancel JSON](uat-technical/BB-UAT-05-5d8e482-post-cancel.json) |
| **BB-UAT-06**<br>Borrower checkout role denial (`F-04`) | Authenticated Borrower POST to Custodian checkout endpoint with valid Origin/CSRF returns `403 FORBIDDEN` with zero domain writes. | Assistant-executed Borrower A API checkout on `4e0e525a-0810-4392-af4a-6c73b9eeb1b1` with valid CSRF returned `403 FORBIDDEN`; DB digest unchanged; confirmed by tester. | **PASS** (tester confirmation; role-denial API executed by assistant) | **PASS** (`403 FORBIDDEN` with valid CSRF; `domainUnchanged: true`) | `Thu Thu Wai_3486` (confirmed); API run by assistant | [BB-UAT-06-5d8e482-backend.json](uat-technical/BB-UAT-06-5d8e482-backend.json); [backend/tests/f04.postgres.test.ts](../../../../backend/tests/f04.postgres.test.ts) |
| **BB-UAT-07**<br>Custodian checkout & due date (`F-04`, `F-06`) | Custodian checks out `WP08-UAT-R` request `30000000-...-0004` once; request `FULFILLED`, one active Loan with `dueAt = checkedOutAt + 168h`, visible to Borrower on reload; fulfilled cancel rejected `409`. | UI showed `FULFILLED` and Borrower `#/my-loans` `ACTIVE` (`10/12 18:50` → `17/12 18:50`); Loan `dfecb1b3-2a25-4147-b0a0-9cb9507932fe` persisted (`11:50:49.996` → `17T11:50:49.996`, 168h); fulfilled cancel returned `409 REQUEST_NOT_PENDING`. | **PASS** | **PASS** (168h `dueAt` Loan persisted; `409 REQUEST_NOT_PENDING`; `domainUnchanged: true` on denial) | `Thu Thu Wai_3486` | [BB-UAT-07-successful-checkout-and-active-loan.png](uat-screenshots/BB-UAT-07-successful-checkout-and-active-loan.png); [BB-UAT-07-5d8e482-backend.json](uat-technical/BB-UAT-07-5d8e482-backend.json); [backend/tests/f06.checkout.postgres.test.ts](../../../../backend/tests/f06.checkout.postgres.test.ts) |
| **BB-UAT-08**<br>Competing requests (`F-04`, `BB-EX-04`) | With A and B pending on `WP08-UAT-C`, checking out A creates 1 active Loan and fulfills A; B stays `PENDING`/unavailable; refreshed UI blocks checkout and API rejects `409`. | Loan `59f0ae46-9fff-4c35-bb71-83b6a195e101` created for A; B (`30000000-...-0003`) stayed `PENDING` with disabled `"Checkout unavailable"`; Custodian API attempt on B returned `409 ASSET_UNAVAILABLE` with 1 total Loan on `C`. | **PASS** | **PASS** (1 Loan on `C`, loser `PENDING`, `409 ASSET_UNAVAILABLE`; `domainUnchanged: true`) | `Thu Thu Wai_3486` | [BB-UAT-08-competing-requests-checkout-rejection.png](uat-screenshots/BB-UAT-08-competing-requests-checkout-rejection.png); [BB-UAT-08-5d8e482-backend.json](uat-technical/BB-UAT-08-5d8e482-backend.json); [backend/tests/f04.postgres.test.ts](../../../../backend/tests/f04.postgres.test.ts) |
| **BB-UAT-09**<br>Return & due-date boundary (`F-05`, `F-06`) | Custodian returns `WP08-UAT-R` once (`returnedById`, `returnedAt`, `SERVICEABLE`, available, removed from active Loans, visible in both histories); repeat return `409`; strict pre/equal/post due boundary holds. | UI confirmed `R` removed from active Loans, restored available (`SERVICEABLE`), and listed in History; `dfecb1b3...` recorded `returnedAt 2026-12-10T12:00:29.842` and `returnedById` (`custodian@example.test`), repeat return `409 LOAN_ALREADY_RETURNED`. Exact `-1ms/0ms/+1ms` due-date boundary evidence reused from CI #74 (`f06.overdue.test.ts`, `f06.loans.postgres.test.ts`, `nfr05.http.postgres.test.ts`). | **PASS** (normal-time return/history only; human exact-boundary execution not performed) | **PASS** (Return persistence, `409 LOAN_ALREADY_RETURNED`, reused strict boundary assertions) | `Thu Thu Wai_3486` | [BB-UAT-09-availability-after-return.png](uat-screenshots/BB-UAT-09-availability-after-return.png); [BB-UAT-09-5d8e482-backend.json](uat-technical/BB-UAT-09-5d8e482-backend.json); [backend/tests/unit/f06.overdue.test.ts](../../../../backend/tests/unit/f06.overdue.test.ts); [backend/tests/f06.loans.postgres.test.ts](../../../../backend/tests/f06.loans.postgres.test.ts) |
| **BB-UAT-10**<br>Inventory admin & catalog search/filter (`F-07`, `F-08`) | Create/edit synthetic Model/Asset (`WP08 UAT Admin` / `WP08-UAT-ADMIN-01`); reject duplicate code, historical model reassignment, and active-loan retirement; search/filter returns ordered AND results. | UI showed duplicate rejection (`"This Asset code is already in use, including retired inventory."`) and category `WP08 UAT` filter (8 results); API verified 1 admin Asset (`bed48b71-a9ae-49d5-802a-20ba2e4ea465`), `409 ASSET_MODEL_IMMUTABLE` on `R`, and `409 ACTIVE_LOAN_RESTRICTION` on `C` with unchanged DB. | **PASS** | **PASS** (`409 ASSET_MODEL_IMMUTABLE`, `409 ACTIVE_LOAN_RESTRICTION`, `domainUnchanged: true`) | `Thu Thu Wai_3486` | [BB-UAT-10-duplicate-asset-rejection.png](uat-screenshots/BB-UAT-10-duplicate-asset-rejection.png); [BB-UAT-10-inventory-and-filtering.png](uat-screenshots/BB-UAT-10-inventory-and-filtering.png); [BB-UAT-10-5d8e482-backend.json](uat-technical/BB-UAT-10-5d8e482-backend.json) |
| **BB-UAT-11**<br>Role-scoped history & restart persistence (`F-09`) | Borrower A sees `R` + `H1` (null receiver fallback); B sees `H2`; Custodian sees `R`, `H2`, `H1` ordered; all IDs, timestamps, and attributions persist identically across isolated app restart without DB reset. | UI showed `R` (On time, Custodian checkout/return), `H2` (Late, Custodian), `H1` (Late, `"Return Custodian not recorded"`). API verified role scopes (`2`/`1`/`3` records) & foreign/missing Loan `404`. **Isolated app container `wp08mac-9d22c3d5ece76537-app-1` restarted** (`2026-12-10T10:52:34Z` → `12:28:43Z`, DB untouched); `/api/ready` returned `200`; DB digest (`9d7376b7...`) and role history/report digest (`f9e03800...`) matched before/after. | **PASS** | **PASS** (Role-scoped API + completed isolated app restart persistence check) | `Thu Thu Wai_3486` | [BB-UAT-11-persisted-loan-history.png](uat-screenshots/BB-UAT-11-persisted-loan-history.png); [BB-UAT-11-5d8e482-restart.json](uat-technical/BB-UAT-11-5d8e482-restart.json); [BB-UAT-11-12-5d8e482-backend.json](uat-technical/BB-UAT-11-12-5d8e482-backend.json) |
| **BB-UAT-12**<br>Inventory reporting & role denial (`F-10`) | Custodian `#/reports` reconciles exactly with DB snapshot; query params rejected (`400`); anonymous (`401`) and Borrower (`403`/forbidden route) denied; writes refresh report. | `#/reports` reconciled identically with PostgreSQL (`totalAssets: 10`, `availableAssets: 6`, `activeLoans: 2`, `overdueLoans: 1`; Categories `Computers: 1`, `Embedded: 1`, `WP08 UAT: 8` in C-collation; `SERVICEABLE: 8`, `MAINTENANCE: 2`, `RETIRED: 0`). API verified `401 UNAUTHENTICATED`, `403 FORBIDDEN` (A/B), `200` (Custodian), `400 INVALID_INPUT` on query. Post-write refresh and Borrower direct-route behavior are covered by the tester’s session-wide frontend confirmation; no separate mutation-by-mutation observation is claimed. CI #74 `B-12` remains automated evidence. | **PASS** | **PASS** (Exact DB/API match, `401`/`403`/`400` checks, reused `B-12` / `f10.postgres.test.ts`) | `Thu Thu Wai_3486` | [BB-UAT-12-inventory-reporting.png](uat-screenshots/BB-UAT-12-inventory-reporting.png); [BB-UAT-11-12-5d8e482-backend.json](uat-technical/BB-UAT-11-12-5d8e482-backend.json); [scripts/e2e/reports.assertions.mjs](../../../../scripts/e2e/reports.assertions.mjs) |

---

## Lab 6, Partner `BB-EX`, and Lab 7 Case Reuse

Per Final Delivery sections 3.4 and 4.2, prior acceptance scenarios were re-executed on candidate `5d8e482`:

| Source Case | Sprint 3 Mapping & Final-Version Result |
|---|---|
| Lab 6 `BB-UAT-01–08` ([uat-handoff.md](../../../labs/lab-06/uat-handoff.md#a6-detailed-eight-uat-cases)) | Re-executed as WP-08 `BB-UAT-01–08` after shared task navigation, refresh, and 168h due-date changes — **PASS**. |
| Lab 6 Issue #66 Email/Password validation ([defect-register.md](../../../labs/lab-06/defect-register.md)) | Re-executed in `BB-UAT-01` (missing Email/Password sends no login POST; valid login succeeds) — **PASS**. |
| Partner `BB-EX-01–03` (logout/fresh-session private URL & missing vs foreign `404` + own control) | Re-executed in `BB-UAT-05` with saved request `18dc924d-cde9-42b6-a02d-2d9d6dd1df64` and `00000000-0000-4000-8000-000000000000` — **PASS**. |
| Partner `BB-EX-04` (fulfilled vs pending competing-request UI after refresh) | Re-executed in `BB-UAT-08` on `WP08-UAT-C` (`30000000-...-0002` fulfilled, `...-0003` pending/`Checkout unavailable`) — **PASS**. |
| Lab 7 `AC-F03-10–16` / `AC-F04-10–13` (cancellation & checkout denials) | Re-executed in `BB-UAT-05` and `BB-UAT-07` (`404`/`403` pre-cancel, persisted `CANCELLED`, `409` repeat/cancelled/fulfilled checkout/cancel) — **PASS**. |

---

## NFR-06 Accessibility & Responsive Verification

### Completed automated coverage (scoped)

1. **Reused CI #74 `B-11` (`scripts/e2e/baseline.mjs`):** Verified at `360px`, `768px`, and `1280px` CSS widths in Chromium against PostgreSQL: zero horizontal overflow (`scrollWidth <= innerWidth + 1`), `:focus-visible`, `Skip to content` focus, `Scroll completed history` keyboard `ArrowRight`, `Record identifiers` `Enter` disclosure, `Cancel request` / `Return` / `Checkout` modal focus/trap/`Escape`/trigger-focus return, max-length wrapping (120-char Model, 128-char Asset code, 80-char Category), and `aria-invalid` validation on list, request, checkout, return, inventory-create, and reporting screens.
2. **Targeted read-only Playwright checks on `http://127.0.0.1:13086/` (`5d8e482`, 10 December 2026, `domainUnchanged: true`):**
   - Collapsed `Menu` at `360px` & `768px`: `aria-expanded` toggles `false` → `true` → `false`, `Tab` focuses `Equipment`, `Escape` closes and returns focus to `Menu`.
   - Zero horizontal overflow and `:focus-visible` across the recorded `21` sampled combinations of `360px`, `768px`, `1280px` on `#/equipment/<id>`, `#/my-requests/<id>`, `#/my-loans/<id>`, `#/inventory/assets/new`, `#/inventory/assets/<id>/edit`, and `#/inventory/models/<id>/edit`.
   - Checkout confirmation dialog (`#/requests/<id>`) at `360px`, `768px`, `1280px`: initial focus on `Cancel`, `Tab` → `Confirm checkout`, `Shift+Tab` → `Cancel`, zero overflow, `Escape` closes and returns focus to trigger.

### Completed human verification

**WP08-A11Y-01 — PASS.** Thu Thu Wai (Team MT, member 3486) confirmed that the required human accessibility checks passed. The [manual checklist](wp07-manual-checklist.md) preserves the scope and records the limits of the confirmation. The earlier tight dialog spacing observation did not establish a product defect.

---

## Final UI candidate retest and release readiness

The UI refinement was developed on `fix/s3-dialog-inventory-usability`, based on `ad8cdfb` (merged PR #118). Frontend typecheck, build and **256/256 tests in 28 files** passed; targeted Chromium checks and screenshot inspection at 360/768/1280 CSS pixels covered card footers, required metadata, eligibility, navigation and retirement-dialog recovery. Browser mutation checks used fully intercepted fixtures, not the original UAT database. Review artifacts remain local and must be tied to the resulting commit when versioned; these are not CI or independent human results.

Following the refresh-button styling adjustment, developer-led frontend regression on 11 December 2026 passed 256/256 tests in 28 files. [PR #119 CI](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/48608663093) passed all six jobs, including PostgreSQL integration and the Chromium baseline, on `a393e30` (same tree as staging merge `f21c749`). Earlier [PR #118 CI](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/48566162736) remains attributed to `3ca6de9` / `ad8cdfb`.

See the [Product DoD assessment](#product-definition-of-done).

### Read-only GCP release preflight

- **Backups and migrations.** Cloud SQL instance `borrowbase-pg` has automated backups enabled and seven retained backups. The last five succeeded, including the latest inspected backup `1796958000000` (completed `2026-12-11T04:47:36.344Z`). The release owner accepted this backup as the recovery point on 12 December 2026 (Bangkok time), subject to its age remaining acceptable at rollout. The existing backup and PITR configuration is retained. Restoration remains untested. All five recorded migrations completed without a recorded rollback.
- **Recovery candidate.** `borrowbase-00010-qm9` was Ready, Active and ContainerHealthy. Its exact serving image digest `sha256:ae606337fb2e3d61c47c37e3ebaa5ac64fbbde9544658b67477b6adc4abd795c` exists in Artifact Registry. The [original deployment log](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/46274487557/job/141382986113) records commit `89b448e4998012b6281e96de8a7edc5edee0fe95`, that application manifest, and its commit-tag manifest list `sha256:dde650bf25d13b6d27995b912bfc5d806202439d1f2d7f2244d18c5da987f904`.
- **Recovery assessment.** [`deploy/release.sh`](../../../../deploy/release.sh) resolves the full commit tag and matches a revision by exact digest or by a single matching `linux/amd64` child in the same repository's manifest list. It selects the first image match and validates readiness before switching traffic. The historical index/child relationship explains the digest difference. Confirm the tag still resolves as expected and the selected revision is the intended compatible target before any authorized recovery. Recovery remains unexecuted.
- **UAT starting state.** The earlier public probe returned health/readiness 200 and anonymous catalog 401. The read-only Cloud SQL inspection established the synthetic dataset. Access to all three synthetic accounts was confirmed. Final fixture assignments will be checked on the deployed release.

### Pre-deployment persistence baseline

The release owner captured these records on 12 December 2026 (Bangkok time) through read-only Cloud SQL Studio queries. Exact execution time was not recorded. The source was project `cpe334-borrowbase`, Cloud SQL instance `borrowbase-pg`, database `borrowbase`, with application commit `89b448e` serving on `borrowbase-00010-qm9`.

**Existing Loans.** All timestamps are UTC. Status is derived from the timestamps. All four Loans belong to the synthetic Demo Borrower. Checkout and return Custodian attribution IDs were not retrieved.

| Loan ID | Asset code | Status | checkedOutAt (UTC) | dueAt (UTC) | returnedAt (UTC) |
|---|---|---|---|---|---|
| `54fe8bf2-be90-4735-9f36-a08dab7405fb` | `BB-LAP-001` | RETURNED | `2026-11-17T13:44:24.522Z` | `2026-11-24T13:44:24.522Z` | `2026-11-29T16:16:15.692Z` |
| `9e06b10b-1c06-48df-a2e3-676c831c9251` | `BB-LAP-UAT6-E-001` | OVERDUE | `2026-11-21T14:59:01.052Z` | `2026-11-28T14:59:01.052Z` | NULL |
| `46c1b61d-6807-4e82-be69-bf948124fd6f` | `BB-LAP-UAT6-D-001` | OVERDUE | `2026-11-21T15:11:41.681Z` | `2026-11-28T15:11:41.681Z` | NULL |
| `10adad68-a9c5-487a-95c4-a6ad2ce3bbd0` | `BB-LAP-UAT6-A-001` | RETURNED | `2026-11-27T18:07:54.307Z` | `2026-12-04T18:07:54.307Z` | `2026-11-29T18:04:35.683Z` |

**Existing pending requests.** Both belong to synthetic UAT Borrower B.

| Request ID | Asset code | Borrower ID | Status | createdAt (UTC) |
|---|---|---|---|---|
| `645e6f94-cf61-4ccd-99b6-1d9650163a6a` | `BB-LAP-UAT6-D-001` | `d83f13ef-1d40-4a9d-87e3-5b9a81c7b2d6` | PENDING | `2026-11-19T11:02:59.681Z` |
| `8d13c6b4-1ae4-4410-aa85-110cca365193` | `BB-LAP-UAT6-A-001` | `d83f13ef-1d40-4a9d-87e3-5b9a81c7b2d6` | PENDING | `2026-11-22T15:54:42.839Z` |

### Post-deployment persistence verification

**PASS — Team MT, 12 December 2026 (Bangkok time).** Read-only Cloud SQL Studio queries against `borrowbase` after release `87e04e5` on revision `borrowbase-00011-jnz` returned the four Loans and two requests above. Expected and actual values match for all six IDs, Asset codes, statuses, timestamps and captured Borrower ownership. The two active overdue Loans still have null return times. Checkout and return Custodian IDs were outside the captured baseline. Exact query time was not supplied.

Team MT reported the four authorized synthetic Asset additions as fixture preparation. Post-deployment counts matched the supplied nine-Asset baseline: 3 Users, 4 EquipmentModels, 9 Assets, 10 BorrowRequests and 4 Loans. The PASS is based on the six-row comparison. No business records were changed by the verification.


### Deployed authentication, session security and access verification

Team MT ran these technical checks on 12 December 2026 against the deployed BorrowBase demo, release `87e04e5`, revision `borrowbase-00011-jnz`. The team used Chrome DevTools Network, Application and Console in authenticated Borrower sessions. This record is separate from Duo L independent UAT.

| Check | Expected | Actual | Result |
|---|---|---|---|
| Borrower login | HTTP 200 | HTTP 200 | PASS |
| Authenticated `GET /api/v1/auth/me` | HTTP 200 | HTTP 200 | PASS |
| Session cookie | Secure and HttpOnly present | Both attributes present in DevTools | PASS |
| Demo Borrower GET on `/api/v1/custodian/reports/inventory` | HTTP 403 | HTTP 403 | PASS |
| UAT Borrower B GET on own request `645e6f94-cf61-4ccd-99b6-1d9650163a6a` | HTTP 200 | HTTP 200 | PASS |
| Demo Borrower GET on the same request | HTTP 404 | HTTP 404 | PASS |
| `GET /api/v1/auth/me` after sign-out | HTTP 401 | HTTP 401 | PASS |

Initial manual navigation returned `INVALID_INPUT`. The cause was undetermined. Direct browser `fetch()` GET retests with the authenticated identities confirmed produced the expected ownership results. An initial session check returned 200 before sign-out had occurred. After sign-out, the retest returned 401.

---

## Final acceptance status

- **Team MT technical verification.** Final-main CI, rollout, public smoke, six-record persistence, image identity and runtime package exclusion, authentication, session security, RBAC and ownership passed within their recorded scopes on `87e04e5` / `borrowbase-00011-jnz`. [PR #121 documentation-only run](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/48943785750) passed path classification and skipped release verification and deployment. The serving revision remained unchanged.
- **Duo L independent acceptance.** The [executed UAT record](independent-uat.md) holds the reported decision, case results, fixture retest and confirmation gaps for the same release.
- **Scope 4B documentation findings.** PR #121 updated the current traceability baseline and replaced the stale deployed fixture instructions. The current matrix now points to executed acceptance evidence. Historical WP-08 evidence retains its original version and attribution.
- **PR #122 CI incident.** The first two attempts of browser baseline workflow [run #81](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/48864641277) for PR #122 failed before browser execution during retrieval of the pinned PostgreSQL image (authentication token timeout, then manifest HTTP 500). Commit `8e609c9` added a bounded pull retry for the same digest. [Candidate CI run 48868062158](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/48868062158) passed.

### Final-main CI execution

All six required CI jobs passed on `87e04e5` in [run 48923199642](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/48923199642). Passing counts below are per invocation. Repeated PostgreSQL suites are shown separately.

| Check | Command or scope | Pass / fail / skip |
|---|---|---|
| Typecheck, build and offline deployment checks | `npm run typecheck`, backend/frontend build, deployment script syntax, PostgreSQL safety and deployment unit tests | Typecheck/build/syntax passed. Safety 2/0/0 and deployment unit tests 49/0/0. |
| Backend unit and API | In `backend`, `npm test -- --exclude '**/*.postgres.test.ts'` | 107/0/0, 15 files |
| Frontend | `npm run test:ui` | 256/0/0, 28 files |
| PostgreSQL isolated runner | `npm run test:postgres` | Vitest 184/0/0 and migration/rollout Node tests 12/0/0 |
| PostgreSQL dedicated CI runs | Feature suites, foundation, seed and F-06 migration/cutover | Feature 163/0/0, foundation 5/0/0, seed 12/0/0 and migration/cutover 11/0/0. Several suites also ran in the isolated runner. |
| Browser and browser guards | `npm run test:e2e:baseline` plus safety/listener checks | B-01–B-12 12/0/0, guards 9/0/0 |
| Docker and evidence summary | Image build and required-check aggregation | Both passed. Rollout and public smoke passed separately. |

### Product Definition of Done

**PENDING.** Evidence reviewed against the [Gate 2 Product DoD](../gate-2-contract.md#6-necessary-document-deltas).

| Criterion | Status | Evidence or remaining requirement |
|---|---|---|
| Required behavior and AC implemented | PASS | F-01–F-10 and approved Lab 7 cancellation are integrated. See the [requirement matrix](../../../traceability.md#current-requirement-coverage) and [per-AC inventory](wp08-per-ac-inventory.md). |
| Meaningful required tests enabled and executed | PASS | [Final-main CI](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/48923199642) passed all six jobs including B-01–B-12. Human verification is assessed separately below. |
| NFR targets verified | PASS | NFR-05 passed the PostgreSQL performance workload on `87e04e5`. Final-main B-11 passed and Thu Thu Wai confirmed the [human NFR-06 checklist](wp07-manual-checklist.md) passed. |
| Current API, data and UI contract conformance | PASS | Final automated and deployed technical results support the mapped contract assertions. The human NFR-06 checklist also passed. |
| No unresolved critical accepted defect | PASS | Duo L reported no unresolved product defect. Case 7 fixture reconciliation is resolved. Accepted dependency and recovery risks remain recorded below. |
| Substantive peer review and staging-to-main chain | PASS | MoeD3482 approved candidate `8e609c9` in [PR #122](https://github.com/thu734/Inventory-and-Borrowing-System/pull/122), which merged as `87e04e5` after candidate CI passed. Part B requires the supporting review excerpts from selected feature chains. |
| Independent UAT and retests | PASS | Duo L reported 7/7 PASS and Accepted on 12 December. The [execution record](independent-uat.md) preserves the independent retest and per-step evidence limits. |
| Reproducible clean setup, Docker, migration and seed | PASS | Thu Thu Wai confirmed the [clean-checkout reproduction](#reproducible-synthetic-setup). The recorded macOS setup passed after host recovery. Final-main CI separately verified clean build, database setup and regression. |
| Durable deployed version corresponds to final SHA | PASS | WP08-DEPLOY-01 confirms deployed revision, image correspondence and public readiness. The six original persistence records match the baseline. |
| Current and complete documents | PENDING | Final documentation is prepared locally. Teammate review and integration are pending. |
| Final PDF and video accessible | PENDING | Assemble the PDF with evidence and release identity, verify the video and links are accessible to assessors, then submit. |
| Limitations and failed/skipped checks disclosed | PASS | The UAT confirmation gaps, image retrieval failure, untested restore and accepted tooling/dependency risks are recorded. |

---

## Dependency exposure

Dependency findings retain their 5 December audit and image-inspection attribution. The release owner approved the three dispositions below on 12 December 2026 (Bangkok time). The verification outcomes are recorded in the table.

| Ref | Severity / Scope | Technical Finding & Impact | Owner disposition or remaining action | Gate |
|---|---|---|---|---|
| **WP08-DEP-01** | Critical/high advisories / `NFR-02`, `NFR-07` | `cross-spawn` `7.0.6` (`argon2` → `cross-env` → `cross-spawn`; `GHSA-ghv9-86vm-4v8m`, `GHSA-m6qr-m48x-3xhh`, `GHSA-w3gc-668g-rf8f`) is present in the Linux runtime image. The cited advisories concern Windows command or argument injection. Release CI and the Cloud Run runtime use Linux, and backend source has no direct child-process spawn. | The owner approved deferring the compatible dependency update on the documented Windows-specific applicability rationale. The affected dependency remains present. | **DEFERRAL APPROVED** |
| **WP08-DEP-02** | High / `NFR-09` | `ws` `8.22.1` (`jsdom`, `GHSA-37g9-w4hg-h9qr`) and Prisma `6.19.3` `@prisma/config` (`deepmerge-ts` `7.1.5` `GHSA-ggr8-5vv4-36mx`, `effect` `3.21.0` `GHSA-7589-6fvf-x4pw`) appear in dev/build `npm audit` only and are excluded from the built runtime image. Recorded exposure concerns build/test/migration tooling; absence from the inspected runtime does not clear tooling exposure. | The owner accepted the bounded build, test and migration tooling risk. On 12 December 2026 (Bangkok time), Team MT used GCP Cloud Shell to pull the exact deployed `linux/amd64` image `sha256:ec5d8d3d37a6259767a9c210f4de0715e2d492f99a977d921f4c59476d96d390` for `87e04e5` / `borrowbase-00011-jnz`. In an isolated container with networking disabled, inspection of `/app/node_modules` returned `PASS: runtime packages absent`. Expected and actual: `ws`, `deepmerge-ts`, `effect` and `@prisma/config` were absent. | **PASS — RUNTIME EXCLUSION VERIFIED** |
| **WP08-RECOVERY-01** | High / `NFR-03`, `NFR-08` | One historical Dec 5 readiness timeout after DB container recreation (`ab43222`) was not reproduced in two subsequent controlled trials (DB ready `1,382`/`1,389 ms`, API ready `1,912`/`1,914 ms`, all 14 rows & authenticated reads unchanged). No production defect or correction was established; the later app-restart PASS tests a different operation and does not explain the original DB-recreation timeout. | The owner accepted the non-reproduced observation. Deployed readiness and the [six-record persistence comparison](#post-deployment-persistence-verification) passed on `87e04e5` / `borrowbase-00011-jnz`. | **OBSERVATION ACCEPTED — CHECKS VERIFIED** |
| **WP08-A11Y-01** | High / `NFR-06` | Automated B-11 and the targeted Playwright samples passed. A historical dialog spacing observation prompted a UI refinement. | Thu Thu Wai confirmed the [human checklist](wp07-manual-checklist.md) passed. | **PASS — HUMAN VERIFICATION** |
| **WP08-UAT-01** | High / Final DoD | Historical `BB-UAT-01–12` confirmed by `Thu Thu Wai_3486`. Duo L subsequently tested the deployed release independently. | See the [executed handoff and decision](independent-uat.md#independent-acceptance). | **ACCEPTED BY DUO L** |
| **WP08-DEPLOY-01** | High / `NFR-07` | PR #122 merged and the release workflow passed rollout and public smoke. Team MT confirmed the serving revision, 100% traffic and the Artifact Registry index-to-runtime image match. | See the [deployment evidence](independent-uat.md#release-and-deployment-evidence-wp08-deploy-01). Runtime exclusion, record-level persistence and [Team MT’s deployed authentication, session security and access checks](#deployed-authentication-session-security-and-access-verification) passed within their recorded scopes. | **ROLLOUT AND TEAM MT CHECKS VERIFIED** |

---

## Final defects and technical debt

| Item | Disposition and evidence |
|---|---|
| Lab 6 #66, Minor | Closed after the [corrected staging retest](../../../labs/lab-06/defect-register.md#3-independent-retest-and-acceptance) at `4e42d1a`. Team MT reverified required-field behavior on `5d8e482`; [Duo L Case 1](independent-uat.md#1-authentication-role-access-and-ownership) shows the missing-Email validation on the released demo. |
| Duo L Case 7 | Resolved fixture discrepancy. [The independent retest](independent-uat.md#findings-and-retest) passed on the same release after restoring the fixture. Duo L reported no open product defect. |
| Process-local login limiter | The combined identifier/IP limit is local to one process and resets on restart. A shared limiter is a follow-up if distributed abuse protection becomes necessary. |
| Dependency and recovery debt | Owner dispositions and runtime exclusions are recorded above. Backup restoration remains untested. A restore rehearsal would be required to demonstrate restoration capability. |

## Final release and UAT checklist

Scope 3 technical preparation is complete. On 12 December 2026 (Bangkok time), the release owner authorized final deployment through the existing CI/CD pipeline and independent UAT on the existing BorrowBase service and synthetic `borrowbase` database, subject to teammate review, required CI and the release safeguards below. Preserve historical records and existing Asset codes.

1. **Release owner and teammate, before merge.** Review the staging-to-`main` PR and require the applicable CI checks. Confirm that the approved backup is still recent enough at rollout. Use the [captured persistence baseline](#pre-deployment-persistence-baseline) for the rollout comparison and share the confirmed synthetic account access privately.
2. **Release owner, after the reviewed merge.** Use the existing [deployment pipeline](../../../labs/lab-05/deployment.md#7-cicd-release-procedure). Record the exact `main` SHA, CI/CD run, image digests, public URL, and Cloud Run revision serving 100% of traffic. Confirm the final app image excludes the packages in `WP08-DEP-02`. Verify HTTPS, Secure session cookies, backend access denials, domain smoke, readiness and retrieval of the same records before independent UAT writes. Reuse the pipeline’s passing public smoke result.
3. **Independent tester, after rollout.** Use the [deployed UAT handoff](#deployed-uat-handoff-for-duo-l). Resolve blocking defects and retest affected journeys on the resulting deployed version. Record failed, skipped or incomplete checks and their impact.
4. **Documentation owner and reviewer, after acceptance.** Commit the final matrix, sanitized UAT and retest evidence, defect/debt dispositions and Product DoD review in the documentation-only PR to `main`. Keep the PR within the runbook’s documentation allowlist. Verify after merge that deployment was skipped and the tested revision still serves. Close [Issue #110](https://github.com/thu734/Inventory-and-Borrowing-System/issues/110) once all gates are met.

### Deployed UAT handoff for Duo L

The [executed independent UAT handoff](independent-uat.md) records the deployed fixtures, scenario order and retest. The earlier local BB-UAT evidence above retains its original version and attribution.

### Assessed release identity

- **Application:** Use the full `main` SHA from the successful deployment run. If creating an assessment tag, point it to that exact commit and keep it fixed. The staging SHA identifies the integration candidate.
- **Deployed and tested:** Record the tested application SHA/tag, serving Cloud Run revision and app digest, HTTPS URL, deployment run and UAT date in the handoff, traceability and PDF.
- **Documentation closeout:** Link the documentation-only PR in the evidence and record its resulting `main` SHA separately in the PDF after merge. Use the tested release SHA/tag and serving revision for application version fields.

## Reproducible synthetic setup

Thu Thu Wai (Team MT, member 3486) confirmed successful clean-checkout reproduction. The existing macOS execution evidence shows that the recovered local run applied all five migrations, seed and guarded fixtures, built the image, and returned HTTP 200 for `/api/health`, `/api/ready` and `/`. The first attempt required correcting agent-created restrictive checkout permissions, then stopped on host storage exhaustion and a read-only Docker filesystem. After user-managed storage recovery and Docker restart, the retained database was verified and affected corrupted dependency/runtime cache stages rebuilt; no reseed or fixture reset was performed. The later case-11 app restart is separately evidenced above. This evidence is Team MT reproduction after host recovery. Duo L’s sign-off applies to deployed UAT.

#### Member 2: prepare an isolated environment for independent testers

Use this local setup for reproduction or supplemental checks. Preserve existing UAT projects and data. For a new reproduction, create a separate project and free port; never seed or rerun the one-shot fixtures against an existing project. Use the standalone, credential-free root [Compose template](../../../../compose.wp08-uat.yaml), never the default `compose.yaml` with shared names and ports.

For a clean macOS checkout, install Git, Docker Desktop (running, with Linux/amd64 emulation available on Apple Silicon), Compose supporting `up --wait`, and the standard `openssl`, `curl` and `lsof` commands. No host Node/npm installation is needed: build, migration and seed use the existing Dockerfile. From the repository root at the reviewed candidate, run the following in a fresh **bash** shell (`bash` from Terminal). Keep this shell open through handoff and cleanup. It stops on failure; do not rerun a partially completed setup against an existing fixture database.

```bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
git rev-parse HEAD  # record the actual application/setup revision
export WP08_UAT_PROJECT="wp08mac-$(openssl rand -hex 8)"
export WP08_UAT_PORT=13086  # separate from the retained environment's 13085
if lsof -nP -iTCP:"$WP08_UAT_PORT" -sTCP:LISTEN >/dev/null; then
  echo 'Choose a free loopback port before setup' >&2
  exit 1
fi
# A fresh project must have no pre-existing resources; do not reuse another project.
if [ -n "$(docker container ls -aq --filter "label=com.docker.compose.project=$WP08_UAT_PROJECT")" ]; then
  echo 'Project has existing containers; choose a fresh project name' >&2
  exit 1
fi
for resource in volume network; do
  if [ -n "$(docker "$resource" ls --quiet --filter "label=com.docker.compose.project=$WP08_UAT_PROJECT")" ]; then
    echo 'Project already exists; choose a fresh project name' >&2
    exit 1
  fi
done
# Hex avoids URL/shell interpolation problems. Never print these values in evidence.
export WP08_DB_PASSWORD="$(openssl rand -hex 24)"
export CSRF_SECRET="$(openssl rand -hex 32)"
export SEED_BORROWER_PASSWORD="$(openssl rand -hex 16)"
export SEED_CUSTODIAN_PASSWORD="$(openssl rand -hex 16)"
wp08() { docker compose --project-directory "$PWD" -p "$WP08_UAT_PROJECT" -f compose.wp08-uat.yaml "$@"; }
wp08 config --quiet
wp08 up -d --wait --wait-timeout 90 db
wp08 --profile maintenance build maintenance
wp08 --profile maintenance run --rm maintenance npm run db:migrate
wp08 --profile maintenance run --rm maintenance npm run db:seed
wp08 exec -T db psql -v ON_ERROR_STOP=1 -U wp07 -d wp08_uat_owned   < docs/sprints/sprint-3/evidence/wp08-uat-fixtures.sql
wp08 up -d --build app
api_ready=false
for attempt in {1..30}; do
  if curl --fail --silent --max-time 2 "http://127.0.0.1:$WP08_UAT_PORT/api/ready" >/dev/null; then
    api_ready=true
    break
  fi
  sleep 1
done
[ "$api_ready" = true ]
for route in /api/health /; do
  curl --fail --silent --max-time 2 "http://127.0.0.1:$WP08_UAT_PORT$route" >/dev/null
done
printf 'Prepared project %s at http://127.0.0.1:%s/\n' "$WP08_UAT_PROJECT" "$WP08_UAT_PORT"
```

`config --quiet` validates configuration without starting services; use generated temporary environment values and do not publish resolved configuration containing secrets. The template scopes containers, network, images and volume to the selected project, publishes only the app on loopback and has no database host port or shared resource names. Both database URLs, PostgreSQL configuration and healthcheck match the fixture guard (`wp08_uat_owned`, user `wp07`). `NODE_ENV=development` intentionally allows local HTTP session cookies, as required for this loopback setup; this is not a production configuration. Docker build and pulls need network access and sufficient disk space. A port claimed after the preflight makes app startup fail; choose another free port in a fresh setup rather than changing an in-use environment.

Stop on any failed command. Database startup waits up to 90 seconds; API readiness allows 30 attempts with two-second request timeouts and one-second delays. Seeded accounts are `borrower@example.test` and `custodian@example.test`; the fixture adds `borrower-b@example.test` with A's password hash. Share the generated seed passwords privately with testers; retain project/port and credentials securely for the session, never in committed files or evidence. The one-shot fixture refuses existing fixture rows and checks expected state. Expected final table: C SERVICEABLE/0 active/2 pending; H1 and H2 SERVICEABLE/0/0; L SERVICEABLE/1/0; M MAINTENANCE/0/0; R SERVICEABLE/0/1; S SERVICEABLE/0/0. UAT is sequential and mutates fixtures; record case order and use a fresh owned project for repeats. Independent acceptance remains separate from the author-confirmed frontend outcomes above.

Only after every tester finishes and evidence is saved, in the same shell and checkout, verify the recorded project identity and remove **that new project only**. Never substitute `wp08human1205`:

```bash
case "$WP08_UAT_PROJECT" in wp08mac-*) ;; *) echo 'Unexpected project' >&2; exit 1 ;; esac
wp08 ps -a  # compare project and containers with the recorded setup identity
# After confirming ownership:
wp08 down --volumes --remove-orphans --rmi local
for resource in container volume network; do
  docker "$resource" ls --quiet --filter "label=com.docker.compose.project=$WP08_UAT_PROJECT"
done
unset WP08_DB_PASSWORD CSRF_SECRET SEED_BORROWER_PASSWORD SEED_CUSTODIAN_PASSWORD
```

Cleanup destroys this synthetic project's data. Do not clean up while testing is in progress. If the shell is lost, recover its project identity and secrets from the private session record before using Compose; never guess an existing project or reset assessed data.
