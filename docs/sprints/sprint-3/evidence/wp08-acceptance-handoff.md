# WP-08 Acceptance Record — Candidate `5d8e482`

## Metadata and Scope

- **Tested commit:** `5d8e482662ed5945dd49fbcef9e277c53fad0e2f` (Merge PR #117 on `origin/sprint3-staging`)
- **Environment:** Isolated local instance at `http://127.0.0.1:13086/` (`wp08mac-9d22c3d5ece76537`, PostgreSQL 16 `wp08_uat_owned`); macOS 15.7.4 ARM64, Docker Desktop 4.102.0 / Engine 29.10.1 / Compose 5.8.1; application image `linux/amd64`. This is synthetic loopback UAT, not production deployment.
- **Test date:** 10 December 2026 (Asia/Bangkok)
- **Tester attribution:** `Thu Thu Wai_3486` (confirmed all manual frontend checks for BB-UAT-01–12 passed and confirmed all performed backend verification checks passed). Supporting API/database checks and targeted read-only Playwright checks were executed by the AI assistant against the same isolated instance and reviewed/confirmed by the tester; Thu Thu Wai is a project author, so these results do not constitute independent acceptance; independent tester execution/retest records and release review remain open, as does deployed verification.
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

### Outstanding human verification

Headless Chromium checks cannot replace human visual/assistive-technology review or independent peer sign-off. Remaining genuinely necessary items:

1. **Human NFR-06 review ([wp07-manual-checklist.md](wp07-manual-checklist.md)):** Human visual readability/contrast/spacing, keyboard-only traversal from browser chrome, and screen-reader form/error/dialog/table relationships across every applicable role/route at `360/768/1280px`. Record actual browser/assistive technology, expected/actual behavior and outcome; no human accessibility result has been confirmed yet. The noted dialog spacing is an unconfirmed observation, not an established blocking defect.
2. **Independent acceptance (`WP08-UAT-01`):** Independent tester execution/retest evidence and reviewer sign-off remain required. Team-author UAT and assistant checks do not establish independent acceptance; reuse relevant Lab 6 cases on the final version.

---

## Final UI candidate retest and release readiness

The UI refinement was developed on `fix/s3-dialog-inventory-usability`, based on `ad8cdfb` (merged PR #118). Frontend typecheck, build and **256/256 tests in 28 files** passed; targeted Chromium checks and screenshot inspection at 360/768/1280 CSS pixels covered card footers, required metadata, eligibility, navigation and retirement-dialog recovery. Browser mutation checks used fully intercepted fixtures, not the original UAT database. Review artifacts remain local and must be tied to the resulting commit when versioned; these are not CI or independent human results.

Following the refresh-button styling adjustment, developer-led frontend regression on 11 December 2026 passed 256/256 tests in 28 files. [PR #119 CI](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/48608663093) passed all six jobs, including PostgreSQL integration and the Chromium baseline, on `a393e30` (same tree as staging merge `f21c749`). Earlier [PR #118 CI](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/48566162736) remains attributed to `3ca6de9` / `ad8cdfb`.

The [Product DoD](../gate-2-contract.md#6-necessary-document-deltas) remains **INCOMPLETE** until the release and acceptance gates below are met.

### Read-only GCP release preflight

- **Backups and migrations.** Cloud SQL instance `borrowbase-pg` has automated backups enabled and seven retained backups. The last five succeeded, including the latest inspected backup `1796958000000` (completed `2026-12-11T04:47:36.344Z`). Restoration remains untested. The synthetic demonstration will use the existing PITR configuration. All five recorded migrations completed without a recorded rollback.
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

Repeat the read-only queries immediately after deployment, before adding synthetic Assets or starting Duo L UAT. Compare the six IDs, Asset codes, stored timestamps, status and captured Borrower ownership. Preserve the historical records and Asset codes. Post-deployment persistence is pending.

---

## Final acceptance status

Implementation, required CI checks, documentation reconciliation and local frontend UAT are complete within the recorded scopes. The original nine D.4.5 gaps are reconciled in traceability, with independent, human-accessibility and deployed obligations still open. These results are engineering evidence, not a final assessment grade or release approval.

---

## Dependency exposure

Dependency findings below retain their 5 December audit/image-inspection attribution; no fresh audit was run for this documentation commit. Severity is the recorded advisory classification, not a confirmed production exploit. Proposed dispositions are not owner-approved risk acceptances. A dependency change requires its own appropriate validation; unchanged tests were not rerun here.

| Ref | Severity / Scope | Technical Finding & Impact | Recommended Action | Gate |
|---|---|---|---|---|
| **WP08-DEP-01** | Critical/high advisories / `NFR-02`, `NFR-07` | `cross-spawn` `7.0.6` (`argon2` → `cross-env` → `cross-spawn`; `GHSA-ghv9-86vm-4v8m`, `GHSA-m6qr-m48x-3xhh`, `GHSA-w3gc-668g-rf8f`) is present in the Linux runtime image. Advisories target Windows command-argument injection and backend code has no direct child-process spawn, so applicability of the Windows mechanisms to this Linux deployment is not established; reachable transitive paths have not been cleared. | Proposed: owner records applicability/call-path review, then either validates compatible remediation or approves a bounded risk acceptance with rationale, owner and review date. No waiver or forced upgrade is inferred. | **REVIEW BEFORE RELEASE** |
| **WP08-DEP-02** | High / `NFR-09` | `ws` `8.22.1` (`jsdom`, `GHSA-37g9-w4hg-h9qr`) and Prisma `6.19.3` `@prisma/config` (`deepmerge-ts` `7.1.5` `GHSA-ggr8-5vv4-36mx`, `effect` `3.21.0` `GHSA-7589-6fvf-x4pw`) appear in dev/build `npm audit` only and are excluded from the built runtime image. Recorded exposure concerns build/test/migration tooling; absence from the inspected runtime does not clear tooling exposure. | Proposed: owner assesses untrusted-input/tooling exposure and compatible fixes, or explicitly accepts a time-bounded tooling risk. No Prisma major upgrade or indefinite deferral is required or approved by this record. | **REVIEW BEFORE RELEASE** |
| **WP08-RECOVERY-01** | High / `NFR-03`, `NFR-08` | One historical Dec 5 readiness timeout after DB container recreation (`ab43222`) was not reproduced in two subsequent controlled trials (DB ready `1,382`/`1,389 ms`, API ready `1,912`/`1,914 ms`, all 14 rows & authenticated reads unchanged). No production defect or correction was established; the later app-restart PASS tests a different operation and does not explain the original DB-recreation timeout. | Proposed: retain as a non-reproduced local observation with no demonstrated mandatory code fix. Release owner records the disposition; verify readiness/reconnect and persisted records in the authorized deployed check. Do not mark the observation fixed or invent a recovery-time SLA. | **REVIEW BEFORE RELEASE** |
| **WP08-A11Y-01** | High / `NFR-06` | Automated `B-11` and targeted `13086` checks passed; human visual/keyboard/screen-reader checklist remains incomplete. An earlier automated-browser review noted tight checkout-dialog button spacing; the subsequent UI refinement addresses this spacing, pending final human verification. | Complete every applicable role/route/width check in [wp07-manual-checklist.md](wp07-manual-checklist.md). | **FINAL ACCEPTANCE GATE** |
| **WP08-UAT-01** | High / Final DoD | `BB-UAT-01–12` confirmed by `Thu Thu Wai_3486`; independent external/peer sign-off not yet recorded. | Obtain genuinely independent tester/reviewer records, reusing relevant Lab 6 cases and retesting affected final-version journeys; identify version, expected/actual result and any defect retest. Team-author confirmation is not independent execution. | **FINAL ACCEPTANCE GATE** |
| **WP08-DEPLOY-01** | High / `NFR-07` | Main merge, Cloud Run deployment, digest match, and deployed smoke/persistence checks are not yet executed. | Execute pending release-stage checklist below. | **RELEASE GATE** |

---

## Final release and UAT checklist

Scope 3 technical preparation is complete. Owner risk acceptance and deployment authorization remain pending.

1. **Release owner and teammate, before merge.** Record `WP08-DEP-01/02` and `WP08-RECOVERY-01` dispositions with owner, rationale and review date where applicable. Review the staging-to-`main` PR. Confirm the backup meets the owner’s acceptable recovery point. Use the [captured persistence baseline](#pre-deployment-persistence-baseline) for the rollout comparison and share the confirmed synthetic account access privately.
2. **Release owner, after the reviewed merge.** Use the existing [deployment pipeline](../../../labs/lab-05/deployment.md#7-cicd-release-procedure). Record the exact `main` SHA, CI/CD run, image digests, public URL, and Cloud Run revision serving 100% of traffic. Verify HTTPS, Secure session cookies, backend access denials, domain smoke and retrieval of the same records across the rollout. Reuse the pipeline's passing public smoke result.
3. **Independent tester, after rollout.** Use the [deployed UAT handoff](#deployed-uat-handoff-for-duo-l) and the [human NFR-06 checklist](wp07-manual-checklist.md). Resolve blocking defects and retest affected journeys on the resulting deployed version. Record failed, skipped or incomplete checks and their impact.
4. **Documentation owner and reviewer, after acceptance.** Commit the final matrix, sanitized UAT and retest evidence, defect/debt dispositions and Product DoD review in the documentation-only PR to `main`. Keep the PR within the runbook’s documentation allowlist. Verify after merge that deployment was skipped and the tested revision still serves. Close [Issue #110](https://github.com/thu734/Inventory-and-Borrowing-System/issues/110) once all gates are met.

### Deployed UAT handoff for Duo L

Use the verified HTTPS URL after deployment. The release owner shares the tested SHA/tag and serving revision, confirms logins for Borrowers A and B and one Custodian, and supplies credentials privately. Use separate browser sessions for the three roles.

After deployment, register five uniquely coded synthetic Assets through the Custodian UI. Prepare four before the UAT baseline: one available Asset for request/cancel, one available Asset for competing checkout, one maintenance example and one available spare. Reserve the fifth for creation in case 6. Record the opening report counts after the first four registrations and before the scenarios that change them.

Use the existing synthetic records for A’s request link, loaned examples, one overdue Loan to return and one active Loan to keep for the retirement restriction. For case 4, create one pending request per Borrower through the app on the assigned checkout Asset. Mark unavailable prerequisites blocked. Use the deployed UI for fixture creation and preserve the existing seed and database.

| Case | Browser steps and expected result | Existing procedure and representative ACs |
|---|---|---|
| 1. Sign in and access | Try an empty Email and an incorrect password, then sign in as A, refresh and open an owned request. As B, open A’s link and a Custodian route. Private data is withheld and the Custodian route is denied. Sign out and reopen a private link. | BB-UAT-01/05/06, BB-EX-01–03. AC-F01-01/02/04/05/09, AC-F03-03/04, AC-F04-02. |
| 2. Find equipment | Search by Asset code or model, combine Category and Availability, then use a no-match search and clear it. Check that available Assets can be requested and loaned and maintenance examples cannot. | BB-UAT-02/10. AC-F02-02/04, AC-F08-01–04/08. |
| 3. Request and cancel | As A, request the first available Asset and reload My Requests. Repeat the request, then cancel the original and reload. One pending request persists before cancellation, the duplicate is refused, and the cancelled record remains visible with no active Loan. | BB-UAT-03–05. AC-F03-01/06/07/10/13–15. |
| 4. Competing checkout and due date | As Custodian, check out A’s pending request on the second Asset. Refresh and inspect B’s competing request and A’s active Loan. Expect one Loan, A fulfilled with no repeat checkout, B still pending with checkout unavailable, and A’s displayed due time seven days after checkout in Bangkok time. | BB-UAT-07/08, BB-EX-04. AC-F04-03–05/07/09, AC-F06-01/03/09. |
| 5. Overdue return and history | Confirm the selected Loan shows Overdue, then return it. After refresh it leaves active Loans, shows Late, the return time and Custodian in completed history, and the owning Borrower sees it there. The other Borrower sees only their own history. Catalog availability reflects the Asset’s unchanged serviceability. | BB-UAT-09/11. AC-F05-01/04/09/10, AC-F06-04/05/09, AC-F09-01–04. |
| 6. Inventory and restrictions | As Custodian, create one tagged test Model and register the fifth Asset, try registering the same Asset code again, then change the new Asset to Maintenance. It becomes unavailable. Try retiring an Asset with an active Loan and confirm the app rejects it and leaves its state unchanged. | BB-UAT-10. AC-F07-02/03/05/07/08/12/13. |
| 7. Report and reconcile | As Custodian, refresh Reports and reconcile totals, category and serviceability counts with Inventory, and available, active and overdue counts with Equipment and Loans. Compare with the opening snapshot and the checkout, return and inventory changes above. As Borrower, open the Reports route and confirm access is denied. | BB-UAT-12. AC-F10-01–04. |

Record tester, date, browser, SHA/tag and revision, starting records, expected and actual result, PASS/FAIL/BLOCKED and any retest link. Use screenshots for decisive UI results and omit credentials and session material. The release owner owns backend permission, exact time-boundary, migration and restart checks. The BB-UAT references above map earlier procedures to this run and retain their original evidence and versions.

### Assessed release identity

- **Application:** Use the full `main` SHA from the successful deployment run. If creating an assessment tag, point it to that exact commit and keep it fixed. The staging SHA identifies the integration candidate.
- **Deployed and tested:** Record the tested application SHA/tag, serving Cloud Run revision and app digest, HTTPS URL, deployment run and UAT date in the handoff, traceability and PDF.
- **Documentation closeout:** Link the documentation-only PR in the evidence and record its resulting `main` SHA separately in the PDF after merge. Use the tested release SHA/tag and serving revision for application version fields.

## Reproducible synthetic setup

The actual macOS reproduction applied all five migrations, seed and guarded fixtures, built the image, and returned HTTP 200 for `/api/health`, `/api/ready` and `/`. The first attempt required correcting agent-created restrictive checkout permissions, then stopped on host storage exhaustion and a read-only Docker filesystem. After user-managed storage recovery and Docker restart, the retained database was verified and affected corrupted dependency/runtime cache stages rebuilt; no reseed or fixture reset was performed. The later case-11 app restart is separately evidenced above. This is a recovered local reproduction, not an uninterrupted first-attempt PASS or independent tester sign-off.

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
