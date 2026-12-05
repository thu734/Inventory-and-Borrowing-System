# WP-08 acceptance handoff — integrated candidate, final acceptance pending

## Integrated update — 6 December 2026

PR #115 is merged at staging `8dbc22262bfb3ee3deaf65117f23259384faf16e`; its source `95466cd1b0aea99d013d434040ba626d1fea9c39` is an ancestor. PR #116 / Issue #108 is integrated. WP-08 PR #117 is open with published documentation head `de2db9f45e917b2db316ff9bc9fe33c380a79938` (remote verified 6 December 2026), including normal staging merge `ab432225f0b182b5d71476df0302969e12ec6e87` and targeted acceptance tests. [CI run #72](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/47532772215) passed all six checks for head `de2db9f` on synthetic merge `4b7671b92d3e558c6cf3803f139ba00a63bee214` (107 backend and 248 frontend tests, F-04 PostgreSQL 25/25, B-01–B-12): Typecheck and build; Unit, API and UI tests; PostgreSQL integration tests; Docker build; Playwright Chromium baseline; and CI evidence summary. These checks support scoped automation, not independent or deployed acceptance.

[CI run #70](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/47502346158) tested synthetic merge `e0755ef` of `95466cd` into `e5b77ea`. On Ubuntu 26.04, all six jobs succeeded: typecheck/build; 106 backend and 247 frontend unit/API/UI tests; guarded PostgreSQL integration; Docker build; Chromium B-01–B-12; and evidence summary. This is source-equivalent for application and test files, not a CI run on the local WP-08 merge. The PostgreSQL job includes controlled checkout lock-wait contention, API process restart and returned history, five-migration populated upgrade and corrected four-endpoint HTTP verification. Its `NFR05_HTTP` records 100 samples and zero unexpected errors per endpoint; p95 milliseconds were catalog 9.009855, Borrower Loans 5.102033, Custodian Loans 8.483778 and inventory report 9.938872. Historical measurements below retain their original scope. Human and deployed acceptance remain incomplete.

F-10 reporting is now present: CI B-12 passed; `reports.ui.test.tsx` covers exact server values, active-report invalidation and stale-response rejection. The five-migration upgrade, checkout contention and return/history restart tests are also integrated. The original submitted Deliverable 2 PDF containing D.4.5 is still unavailable; `docs/sprints/sprint-3/gate-2-contract.md` identifies the missing source. The targeted F02 and F04 tests are included in `b706f43`; they were added after CI #70, so its results must not be attributed to them.

## Member 2 preparation — completed, independent execution pending

Member 2 completed technical acceptance preparation, scoped AC evidence mapping, automated verification, UAT procedures, synthetic fixtures and isolated environment setup. Independent peer review, execution of the 12 UAT cases, accessibility review at 360/768/1280 CSS pixels, D.4.5 reconciliation, dependency-owner and WP08-RECOVERY-01 dispositions, final DoD/acceptance approval, authorized production release and deployed verification, and submission artifact verification remain open. A Member 2 preparation result is not an independent acceptance result.

On 5 December Member 2 reported preparing the synthetic UAT environment from `F:\KMUTT CPE SE Project\borrowbase-wp08-final-reproduction` at `b706f4322f2445a059ff662c4efe1ce6d80c3ae4`, with a repository-specific `safe.directory` exception and no tracked checkout modifications. Docker Engine 29.5.2 used project `wp08human1205`, database `wp08_uat_owned` (user `wp07`), containers `wp08human1205-app-1` and `wp08human1205-db-1`, volume `wp08human1205_data` and network `wp08human1205_default`. Compose configuration and both database targets were verified; PostgreSQL was healthy, all five migrations and the synthetic seed completed, and the fixture transaction committed with all seven Assets matching expected serviceability, active-Loan and pending-request counts. The production application image built and started, `/api/health`, `/api/ready` and `/` returned HTTP 200, and the BorrowBase sign-in page rendered in a browser. The reported environment is running at `http://127.0.0.1:13085/` and is loopback-only; it is not a public or production deployment. These observations are Member 2's reported preparation evidence; terminal output and a browser screenshot are available from Member 2 but have not been inspected here. No independent UAT, accessibility or deployed test has been marked PASS. Do not restart, reset or remove the running environment during handoff.

The following identity and local regression paragraphs are **historical**, tested before integration; they are not the current branch status.

## Identity and dependency gate

On 5 December 2026, fetched staging was `0a001c9f5ade911ace35a277eccaf4e6c52a9360`, main `89b448e4998012b6281e96de8a7edc5edee0fe95`. At that time the WP-08 source started at staging and this document was an uncommitted addition. WP-01/02 and shared shell, WP-05 and WP-06 are in the candidate; F-10 reporting API is present but `frontend/src/app/App.tsx` renders Reports unavailable. Correction: WP-07 is committed and pushed at `4be3433895ff06bc6bea532ec726641d1f5c5055` on `origin/test/s3-wp07-integrated-acceptance`; it is not integrated into this staging SHA. Do not silently attribute WP-07's extra tests to this source.

## Candidate regression — local Windows

Node 24.14.0, npm 11.9.0, PostgreSQL 16 pinned image; `npm ci` and `npm run db:generate` passed. `node node_modules/vitest/vitest.mjs run backend/tests/unit backend/tests/auth.api.test.ts backend/tests/f02.api.test.ts backend/tests/f03.contract.red.test.ts backend/tests/f04.api.test.ts backend/tests/f08.search.api.test.ts backend/tests/production-runtime.test.ts backend/tests/shutdown.test.ts`: 106 passed in 15 files. `npm run test -w frontend`: 226 passed. `npm run test:postgres`: 186 passed including 5 foundation, 12 seed and 11 F-06 migration/rollout; owned containers `bbae686b16e8` and `df407af6529c` removed. `npm run typecheck` and `npm run build` passed. `node scripts/e2e/startup-probe.mjs --baseline-no-artifacts`: B-01–B-11 passed, L-01 subset passed; owned API PID 14648 and Vite PID 7112 exited, container `bf5307c9a932` removed. These results do not constitute human accessibility acceptance.

## Feature and requirement audit

| Feature / expected behavior | Actual verification present | Status |
|---|---|---|
| F-01 auth and roles | `auth.api.test.ts`, `auth.postgres.test.ts`, B-01/02 | INCOMPLETE: deployed cookie/security checks pending |
| F-02 catalog and availability | `f02.api.test.ts`, `f02.postgres.test.ts`, B-03 | INCOMPLETE: final human acceptance pending |
| F-03 requests and ownership | `f03.postgres.test.ts`, B-04 | INCOMPLETE: independent final UAT pending |
| F-04 checkout | `f04.api.test.ts`, `f04.postgres.test.ts`, B-05 | INCOMPLETE: integrated controlled lock-wait test passed CI #70; independent UAT pending |
| F-05 returns | `f05.postgres.test.ts`, B-07 | INCOMPLETE: integrated returned-history process restart passed CI #70; independent UAT pending |
| F-06 due/overdue | `f06.checkout.postgres.test.ts`, `f06.loans.postgres.test.ts`, F-06 migration and rollout tests | INCOMPLETE: populated upgrade passed CI #70; independent UAT pending |
| F-07 inventory | `f07.postgres.test.ts`, B-08 | INCOMPLETE: independent final UAT and manual review pending |
| F-08 search and filtering | `f08.search.api.test.ts`, B-03 and UI tests | INCOMPLETE: final human review pending |
| F-09 history | `f06.loans.postgres.test.ts`, `f09.restart.postgres.test.ts`, B-09 | INCOMPLETE: API restart passed CI #70; human review pending |
| F-10 reporting | `f10.postgres.test.ts`, `reports.ui.test.tsx`, B-12 | INCOMPLETE: automated checks passed CI #70; human and deployed checks pending |

The per-AC source of truth is the existing F-01–F-10 contract and traceability. This table is a feature summary, not a complete per-AC reconciliation. NFR-01/02 security, NFR-03 persistence, NFR-04 synchronized checkout, NFR-05 four-endpoint measurement, NFR-06 manual accessibility, NFR-07 deployment, NFR-08 recovery and NFR-09 independent final-source reproduction are INCOMPLETE at final acceptance. Existing F-10 local report measurement is historical evidence, not a four-endpoint final-candidate run.

## Independent UAT package — not executed

Tester: PENDING; tested commit: PENDING; deployed revision/digest: PENDING; date: PENDING. Each case requires actual result, PASS/FAIL/SKIPPED/INCOMPLETE, sanitized evidence and defect/retest version. Default status is INCOMPLETE. Use a separately authorized synthetic environment and distinct Borrower A/B and Custodian accounts; owner provisions credentials privately. Do not reset assessed data or record passwords, cookies or tokens. Existing detailed historical BB-UAT-01–08 instructions are in `docs/labs/lab-06/uat-handoff.md`; use fresh authorized fixtures, not the historic IDs.

| Case / contract | Steps and expected result | Actual / evidence / defect |
|---|---|---|
| BB-UAT-01 F-01 AC-F01-01/04 | Sign in as Borrower, reload, sign out and retry protected view; identity persists only until logout. | PENDING |
| BB-UAT-02 F-02 AC-F02-01/02 | Compare serviceable available, maintenance and active-loaned Assets; unavailable equipment cannot be requested. | PENDING |
| BB-UAT-03 F-03 AC-F03-01/03/06 | Create request; reload and verify same pending ID and no reservation/Loan. | PENDING |
| BB-UAT-04 F-03 AC-F03-07 | Repeat same pending request; rejection and unchanged records. | PENDING |
| BB-UAT-05 F-03 AC-F03-03/04/10–15 | Ownership and signed-out deep-link denial, then cancellation of S, persisted CANCELLED and invalid-transition denial. | PENDING |
| BB-UAT-06 F-04 AC-F04-02 | As Borrower attempt protected checkout using approved authenticated API procedure; 403 and no writes. | PENDING |
| BB-UAT-07 F-04 AC-F04-01/03 | Custodian confirms checkout; one Loan and fulfilled request persist across views. | PENDING |
| BB-UAT-08 F-04 AC-F04-07 | Two Borrowers request one Asset; checkout one, other remains pending and unavailable checkout rejected. | PENDING |
| BB-UAT-09 F-05/F-06 | Custodian returns once; repeat rejected; serviceability unchanged, due/overdue boundary and both histories correct. | PENDING |
| BB-UAT-10 F-07/F-08 | Create/edit synthetic inventory, reject duplicate code and forbidden reassignment/retirement, search/filter and verify refresh/order. | PENDING |
| BB-UAT-11 F-09 AC-F09-03/05/06 | Compare both authorized histories, ownership and historical null attribution; verify persistence after authorized restart. | PENDING |
| BB-UAT-12 F-10 AC-F10-01–06 | Reconcile report counts, role denial and invalidation after confirmed writes. | PENDING — human execution |

The 100-row [per-AC inventory](wp08-per-ac-inventory.md) distinguishes named automated evidence from final acceptance; scoped mappings do not establish every clause. V-01–V-32 retain historical and integrated updates in `docs/traceability.md`; original D.4.5 reconciliation remains blocked by the missing submitted PDF. Use the integrated [WP-07 route checklist](wp07-manual-checklist.md) at 360/768/1280 for human review. It is not a human result.

### Lab 6 reuse and final-version retesting

Final Delivery sections 3.4 and 4.2 require relevant independent Lab 6 cases to be reused after changes, with final-version results. The source expectations are [Lab 6 A.6](../../../labs/lab-06/uat-handoff.md#a6-detailed-eight-uat-cases); the [independent partner record](https://github.com/LaeLaeKaungNyunt/cpe334-campusbite/blob/ad1b922b49464187cc235e68f5baade37a354b3c/docs/labs/lab-06/uat-results-duol-testing-mt.md) includes four additional BB-EX checks. Historical acceptance applies to its original baseline, not Sprint 3. Reuse case identities below with current fixture IDs and routes; never use the old cloud mutation snippets or fixture UUIDs on this environment.

| Existing source | Adaptation within the existing 12 cases / affected final retest |
|---|---|
| Lab 6 BB-UAT-01–08 | WP-08 BB-UAT-01–08 retain authentication, availability, saved request, duplicate, ownership, role denial, checkout and competing-request journeys. Retest all on the final version after task navigation, refresh and due-date changes. |
| Partner BB-EX-01/02 | Case 05 reuses post-logout and fresh-session private-detail denial with the newly saved request address. |
| Partner BB-EX-03 | Case 05 compares a missing valid UUID with foreign-record denial, then confirms B's own request remains readable. |
| Partner BB-EX-04 | Case 08 rechecks fulfilled/pending controls and exactly one active Loan after refresh. This remains UI evidence; it is not an API replay assertion. |
| Lab 6 controlled Email correction, Issue #66 | Case 01 repeats missing Email/Password browser validation and valid login; [original correction/retest](../../../labs/lab-06/defect-register.md) remains historical. |
| Lab 7 cancellation, AC-F03-10–16 / AC-F04-10–13 | Case 05 cancels S only after duplicate/ownership checks, verifies persisted CANCELLED and safe denial; case 07 checks fulfilled cancellation denial. Existing automated ordered-race evidence remains separate from human results. |
| Sprint 2–3 F-05–F-10 and shared shell | Cases 09–12 add return/due boundaries, administration/search, history/null attribution/restart and reporting/invalidation. Cases 01–12 and the existing WP-07 checklist cover affected role routes, focus, responsive states and recovery. |

Execute in order 01–12, retaining S for cases 03–05 and R/C for cases 06–09. For each source adaptation record its source ID within the existing case evidence, independent tester, starting state, expected/actual, final SHA/revision and defect/retest outcome. After any relevant fix, repeat the affected journey and its dependent checks on the corrected final version; do not copy historical PASS values. Local candidate acceptance and final deployed confirmation must identify their respective versions. All executions remain pending.

### Execution procedures for the 12 UAT cases

#### Member 2: prepare an isolated environment for independent testers

The existing `wp08human1205` environment at `b706f43` is reported running at `http://127.0.0.1:13085/`; preserve it during handoff. Recreating a separate environment does not require resetting or restarting it. Use the standalone, credential-free root [Compose template](../../../../compose.wp08-uat.yaml), never the default `compose.yaml` with shared names and ports. The former Windows procedure depended on an untracked `compose.wp08-verification.yaml`; the template replaces that dependency.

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

Do not execute this setup merely to validate the instructions. `config --quiet` validates configuration without starting services; use generated temporary environment values and do not publish resolved configuration containing secrets. The template scopes containers, network, images and volume to the selected project, publishes only the app on loopback and has no database host port or shared resource names. Both database URLs, PostgreSQL configuration and healthcheck match the fixture guard (`wp08_uat_owned`, user `wp07`). `NODE_ENV=development` intentionally allows local HTTP session cookies, matching the retained local setup; this is not a production configuration. Docker build and pulls need network access and sufficient disk space. A port claimed after the preflight makes app startup fail; choose another free port in a fresh setup rather than changing an in-use environment.

Stop on any failed command. Database startup waits up to 90 seconds; API readiness allows 30 attempts with two-second request timeouts and one-second delays. Seeded accounts are `borrower@example.test` and `custodian@example.test`; the fixture adds `borrower-b@example.test` with A's password hash. Share the generated seed passwords privately with testers; retain project/port and credentials securely for the session, never in committed files or evidence. The one-shot fixture refuses existing fixture rows and checks expected state. Expected final table: C SERVICEABLE/0 active/2 pending; H1 and H2 SERVICEABLE/0/0; L SERVICEABLE/1/0; M MAINTENANCE/0/0; R SERVICEABLE/0/1; S SERVICEABLE/0/0. Historical fixture execution passed on disposable `wp08fixture1205`; this is not a new macOS execution result. UAT is sequential and mutates fixtures; record case order and use a fresh owned project for repeats. All independent UAT results remain pending.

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

Common record for every case: independent tester ______; date ______; commit ______; deployed revision/digest ______; actual ______; PASS/FAIL/SKIPPED/INCOMPLETE ______; sanitized evidence ______; defect ID ______; retest version/result ______. Before testing, the owner provides an isolated authorized environment, two active Borrowers A/B, a Custodian, privately distributed credentials, and synthetic Assets: available S, maintenance M, active-loaned L, competing-request C and separate available return fixture R. Check expected initial state; stop affected cases if it differs. Use separate browser profiles. Never reset assessed data or repeat an uncertain write automatically.

1. **BB-UAT-01 — F-01 AC-F01-01/04/09:** At `#/login`, try missing Email with nonempty Password, then missing Password with populated Email; expect required-field feedback and no login POST. Try an incorrect password; expect safe failure without protected data. Then sign in as A; confirm identity and role links. Reload; sign out; reload `#/my-requests`. Expect retained login before sign-out and sign-in required afterwards.
2. **BB-UAT-02 — F-02 AC-F02-01/02:** As A open `#/equipment`, inspect S/M/L and each `#/equipment/<id>`. Expect only S SERVICEABLE and available; M and L cannot be requested. Attempt an unavailable request via authorized API test procedure and verify safe rejection/no write.
3. **BB-UAT-03 — F-03 AC-F03-01/03/06:** As A open S detail, choose request, submit once at `#/equipment/<id>/request`. Open `#/my-requests/<id>` and reload. Expect one PENDING request with stable ID and S still available, with no Loan.
4. **BB-UAT-04 — F-03 AC-F03-07:** With A's S request pending, submit another for S once. Expect duplicate conflict; original request ID and count unchanged.
5. **BB-UAT-05 — F-03 AC-F03-03/04/10–15; F-04 AC-F04-10:** As B open `#/my-requests` then directly enter A's saved `#/my-requests/<id>`. Expect B's own records only; compare A's detail with `#/my-requests/00000000-0000-4000-8000-000000000000`, expecting indistinguishable not-found and no private data. Reopen B's C request as a positive control and confirm A's unchanged S request. Save A's private detail address; after logout and in a fresh signed-out context open it and expect sign-in with no protected detail (partner BB-EX-01–03). Reauthenticate A. Only now exercise Lab 7 cancellation on S: before cancellation, B's attempt on A's request must be concealed as 404 and Custodian cancellation denied as 403, using authorized same-origin API calls with each session's CSRF token kept private; confirm unchanged state. As A confirm Cancel once, reload and expect the same request ID persisted as CANCELLED with cancellation timestamp, S still available and no Loan. Retry cancellation and attempt Custodian checkout of that cancelled request via authorized API: expect 409 and unchanged request/Asset/Loan state. A can then create a new PENDING request for S; retain both records. Do not cancel C or R.
6. **BB-UAT-06 — F-04 AC-F04-02:** With a synthetic pending request, use an authorized same-origin API client as A to POST its Custodian checkout endpoint with the session's CSRF token kept private. Expect 403 FORBIDDEN and no request/Loan change; a CSRF error alone does not prove role denial.
7. **BB-UAT-07 — F-04 AC-F04-01/03:** As Custodian open `#/requests`, locate R's pending request and confirm checkout once. Verify fulfilled request and one active Loan at `#/loans`, then as owner reload `#/my-loans`; expect same Loan and unavailable Asset. As the owner, attempt cancellation of the fulfilled R request through the authorized API; expect 409 and unchanged fulfilled request/Loan.
8. **BB-UAT-08 — F-04 AC-F04-07:** With A and B each pending on available C, confirm one checkout at `#/requests`. Expect one Loan, only winner fulfilled and the other request still PENDING; attempt losing checkout and expect conflict/no second Loan. Refresh and verify the fulfilled request has no checkout action, the loser remains pending/unavailable, and the same single active Loan remains (partner BB-EX-04; UI restriction is separate from API denial evidence).
9. **BB-UAT-09 — F-05 AC-F05-01/03/04 and F-06 AC-F06-01/04/05:** At `#/loans`, record R's checkout/due and serviceability, confirm return, then retry the return through authorized API. Expect 168-hour due, one return with actor/time, repeat 409, unchanged serviceability and history at `#/history`. Boundary-time verification requires controlled test clock/fixture; record separately.
10. **BB-UAT-10 — F-07 AC-F07-05/08 and F-08 AC-F08-01/02/03:** As Custodian use `#/inventory/models/new` and `#/inventory/assets/new` for approved synthetic data, try duplicate code and prohibited reassignment/retirement, then search/filter `#/equipment`. Expect safe rejection without history damage and ordered, correctly filtered results.
11. **BB-UAT-11 — F-09 AC-F09-03/05/06:** With owned, foreign and historical-null returned Loans, inspect `#/history` separately as A, B and Custodian. Expect own-only Borrower history, department Custodian history, correct order/actors and null fallback. After separately authorized actual API restart, reauthenticate and compare IDs/timestamps/attribution.
12. **BB-UAT-12 — F-10 AC-F10-01–06:** As Custodian open `#/reports`; reconcile categories, serviceability, available/active/overdue to the synthetic fixture, then confirm checkout, return and inventory change and verify report refresh. As Borrower directly attempt route/API; expect denial. Record actual results and any defect; do not infer human acceptance from CI.

For the Sprint 2–3 endpoints exercised in cases 09–12, include authorized same-origin API checks for anonymous and wrong-role denial where applicable, plus foreign/missing Borrower Loan/history access with own-record positive controls. Confirm denied mutations leave state unchanged. Hidden navigation alone is insufficient. Use the existing feature contracts and per-AC mappings for endpoint/error expectations; retain scoped CI results separately rather than claiming every automated security assertion was independently executed.

For each case use evidence filename `BB-UAT-<01–12>-<tested-short-sha>-<date>.md`; record role, initial fixture identifiers, numbered actions, expected and actual observations, independent tester, date, result and defect/retest reference. Keep credentials and tokens out of evidence. For the accessibility matrix use `a11y-<role>-<width>-<route>-<tested-short-sha>.md` and record the same fields, including browser and assistive technology.

### Human accessibility execution — pending

At each of 360, 768 and 1280 CSS pixels, repeat for Borrower and Custodian using `#/login`, `#/equipment`, `#/equipment/<id>`, `#/equipment/<id>/request`, `#/my-requests[/<id>]`, `#/my-loans[/<id>]`, `#/history`, `#/requests`, `#/loans`, `#/inventory/assets[/new or /<id>/edit]`, `#/inventory/models[/new or /<id>/edit]` and Custodian `#/reports`. Record PASS/FAIL and defect for every applicable role/route/width. Starting at browser chrome, use Tab/Shift+Tab only: focus must be visible, logical, unobscured and all primary actions reachable; labels, validation, loading/empty/error messages and long IDs must remain readable with no document overflow. Open the collapsed navigation, test aria-expanded state, Escape and focus return. For checkout and return dialogs verify initial focus, Tab and Shift+Tab wrapping, Escape, trigger focus restoration and inability to interact with the background. Test required/invalid values and retry; verify relationships in cards/tables with a screen reader. Do not infer human results from B-11.

### Defect and risk register / product DoD

| Reference | Severity / requirements | Observed and expected | Action / verification | Release gate |
|---|---|---|---|---|
| WP08-REPORT-01 | High / FR-12, F-10, UI-12 | Previously unavailable Reports route integrated in PR #116; B-12 and UI checks passed CI #70 | Independent human UAT and deployed checks remain required | IMPLEMENTATION GAP RESOLVED; HUMAN GATE OPEN |
| WP08-WP07-01 | High / NFR-03/04/05, V-26–28 | WP-07 integrated in PR #115; controlled contention, restart, upgrade and HTTP tests passed CI #70 | Review release CI and deployed persistence | INTEGRATION GAP RESOLVED; RELEASE GATE OPEN |
| WP08-A11Y-01 | High / NFR-06 | Automated B-11 passed; full human keyboard, visual and screen-reader acceptance unperformed | Independent named tester executes checklist at all widths and records defects/retests | BLOCKER |
| WP08-DEP-01 | High / NFR-02/07 | Runtime Linux image includes cross-spawn 7.0.6; Windows injection advisories and unresolved transitive exposure | Dependency owner assesses compatible remediation and reruns audit/build; see dependency exposure above | REVIEW BEFORE RELEASE |
| WP08-DEP-02 | High / NFR-09 | ws 8.22.1 and Prisma 6.19.3 configuration chain vulnerable in development/build, absent from inspected runtime | Assess compatible fixes without forced major upgrade, rerun audit | REVIEW BEFORE RELEASE |
| WP08-DELIV-01 | High / D.4.5 | Submitted Deliverable 2 PDF is not available; historic claims cannot be checked | Obtain source from students and reconcile each original case with final SHA | BLOCKER |
| WP08-UAT-01 | High / final DoD | No final independent tester/version/results | Independent tester executes cases and defect retests on final version | BLOCKER |
| WP08-DEPLOY-01 | High / NFR-07 | No final release SHA/digest/revision or deployed persistence evidence | Authorized release coordinator completes release-stage checklist | BLOCKER |
| WP08-RECOVERY-01 | High / NFR-03/08 | Original readiness timeout after database recreation remains unexplained; subsequent two controlled recreations with the original application process passed, with authenticated reads and data unchanged | Reviewer dispositions the non-reproduced observation and decides any final-environment follow-up | OPEN; REVIEW BEFORE RELEASE |

**Recovery follow-up:** On 5 December, `recovery-check.cjs` in the retained independent reproduction checkout ran against a fresh project `wp08recover1205` at application source `ab43222`. The existing app container and its start timestamp remained identical while PostgreSQL was recreated twice with its volume retained. Database readiness was observed at 1,382/1,389 ms and API readiness at 1,912/1,914 ms (elapsed since starting each recreation). A synthetic authenticated Borrower session read requests, active Loans and returned history before and after each recreation; exact responses and all 14 data-dump rows matched, including a fulfilled request and returned Loan. Health/readiness were 200 before trials. PostgreSQL logs show the retained directory and ready state; the application log shows one startup. No original application restart occurred during either trial. Both trials passed; the original timeout remains unexplained and is not erased. This is a local observation, not a guarantee of deployment recovery or an approved recovery-time target. NFR-03 requires persistence through app restart/DB reconnect; NFR-08 addresses safe failure and uncertain writes, not a specified reconnect latency. No production defect or correction is established. The project containers, volume, network and two local images were removed; label queries were empty.

| DoD criterion | Status / evidence and required action |
|---|---|
| All required behavior and AC implemented | INCOMPLETE: Reports integrated and 100 ACs have scoped mappings; full clause-level and independent acceptance pending |
| All meaningful required tests executed | INCOMPLETE: six PR checks passed for `b706f43`; independent acceptance and release checks pending |
| NFR targets verified | INCOMPLETE: corrected four-endpoint HTTP test passed CI #70; human and deployed security pending |
| API/data/UI contracts conform | INCOMPLETE: report UI and B-12 integrated; full independent cross-feature review pending |
| No unresolved critical accepted defect | INCOMPLETE: risk owner must disposition dependency findings and the non-reproduced WP08-RECOVERY-01 observation |
| Substantive peer review and staging/main chain | INCOMPLETE: WP-07 and reporting integrated to staging; WP-08 review and main integration pending |
| Independent UAT and defect retests | INCOMPLETE: all 12 cases await independent execution |
| Clean setup/Docker/migration/seed reproducible | PASS local `ab43222` independent reproduction; Member 2 reports isolated setup at `b706f43`; release environment remains unverified |
| Durable deployed version matches final SHA | INCOMPLETE: no final release/deployed verification |
| Current complete documents | INCOMPLETE: 100 scoped AC mappings recorded; V-01–32 final outcomes and original D.4.5 source reconciliation pending |
| Final PDF/video accessible | INCOMPLETE: final artifacts and independent access verification pending |
| Limitations and failures disclosed | PASS for known limitations in this handoff; maintain disclosure at final release |

## Dependency exposure

Fresh `npm audit --json` on 5 December reports six vulnerable package entries, not six independent advisories; `npm ls` establishes the paths. The following is a proposed disposition for an owner, not an accepted risk or upgrade authorization. Production-image presence is from the preceding isolated runtime-image inspection; dependency versions were unchanged in this candidate.

| Advisory / package | Severity and path / exposure | Conditions and proposed owner action |
|---|---|---|
| GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f; cross-spawn 7.0.6 | Critical/high/high; backend → argon2 0.44.0 → cross-env 10.1.0 → cross-spawn; present in Linux runtime | Advisories concern Windows command or argument injection under their respective spawn/input conditions. Linux deployment reduces applicability of those Windows-specific mechanisms but does not prove all reachable paths safe. Owner assess call paths and compatible non-major remediation, then audit/build/test and inspect image. |
| GHSA-37g9-w4hg-h9qr; ws 8.22.1 | High; frontend → jsdom 27.4.0 → ws; development/test, absent from inspected runtime | Unbounded automatic pong response memory exhaustion requires the affected WebSocket use. Owner assess test/build exposure and compatible non-major fix, then retest/audit. |
| GHSA-ggr8-5vv4-36mx; deepmerge-ts 7.1.5 | High; Prisma 6.19.3 → @prisma/config 6.19.3 → deepmerge-ts; build/migration tooling, absent from inspected runtime | Recursive object merge can exhaust stack; assess whether untrusted recursive configuration reaches it. Audit proposes Prisma 7.10.1, a major change; owner must assess compatibility and migration implications before any upgrade, then rerun migrations/build/tests/audit. |
| GHSA-7589-6fvf-x4pw; effect 3.21.0 | High; Prisma 6.19.3 → @prisma/config 6.19.3 → effect; build/migration tooling, absent from inspected runtime | TemplateLiteral schema regex can permit ReDoS under relevant input and schema use; evaluate actual exposure. Audit proposes Prisma 7.10.1 major change; owner decides and retests as above. |

`prisma` and `@prisma/config` are additional audit entries caused by the last two transitive advisories, not separate advisory IDs. No package or lockfile was modified. Compatible remediation must be validated by the owner; npm's proposed non-major availability is not itself proof of compatibility.

In the independently built `wp08repro1205-app` runtime image, `cross-spawn` 7.0.6 was present via argon2 0.44.0 → cross-env 10.1.0. Audit identifies GHSA-ghv9-86vm-4v8m (critical, >=7.0.0 <7.1.0), GHSA-m6qr-m48x-3xhh (high, >=7.0.4 <7.1.0), and GHSA-w3gc-668g-rf8f (high, >=7.0.0 <7.1.1). The image is Linux and no direct backend child-process invocation was found; transitive exploitability remains unproven. `ws` 8.22.1 via jsdom (GHSA-37g9-w4hg-h9qr, high, >=8.0.0 <8.23.0) was absent from the runtime image. Prisma 6.19.3 → @prisma/config 6.19.3 → deepmerge-ts 7.1.5 (GHSA-ggr8-5vv4-36mx, high, <8.0.0) and effect 3.21.0 (GHSA-7589-6fvf-x4pw, high, <=3.22.0) were absent from runtime. Audit reports non-major fixes for cross-spawn/ws and a major Prisma remedy; dependency-owner disposition and retest are required before release. Do not use `npm audit fix --force`.

## Independent clean reproduction — 5 December

Integrated local merge `ab432225f0b182b5d71476df0302969e12ec6e87` was cloned into `borrowbase-wp08-final-reproduction` without reusing `node_modules`. On Windows, Node 24.14.0/npm 11.9.0, Docker 29.5.2/Compose 5.1.3, `npm ci`, `npm run db:generate`, `npm run typecheck` and `npm run build` passed; npm reported six vulnerable package entries (five high, one critical), requiring the dependency-owner review below. A project-scoped Compose override using repository Dockerfile and pinned PostgreSQL 16 was necessary to avoid the repository Compose configuration's shared names and ports. Commands: `docker compose -p wp08final1205 -f compose.wp08-verification.yaml up -d --build db`, `docker compose -p wp08final1205 -f compose.wp08-verification.yaml --profile maintenance run --rm maintenance npm run db:migrate`, the same command with `npm run db:seed`, and `docker compose -p wp08final1205 -f compose.wp08-verification.yaml up -d --build app`. All five migrations applied, seed and image build/start succeeded; `/api/health`, `/api/ready` and `/` returned 200. Fixture SQL added a synthetic fulfilled request and returned Loan. A first attempt restarted the app, recreated the database with its volume retained, and timed out waiting for `/api/ready` without restarting the app again; a later direct readiness probe returned 200. It did not complete a before/after snapshot comparison. A second controlled recreation followed by app restart compared all 13 `pg_dump --data-only --column-inserts` rows byte-for-byte, passed, and all three endpoints returned 200. This proves local persistence across recreation plus application restart; recovery with the app continuously running remains open as WP08-RECOVERY-01. `docker compose -p wp08final1205 -f compose.wp08-verification.yaml down --volumes --remove-orphans --rmi local` removed the owned app/database containers, network, volume and images; subsequent project-label queries returned no containers, volumes or networks. The independent checkout remains for review. No deployed persistence is claimed.

Fresh `borrowbase-wp08-reproduction` checkout at staging `0a001c9f5ade911ace35a277eccaf4e6c52a9360` used a fresh `npm ci`; `npm run db:generate`, `npm run typecheck`, `npm run build`, 106 non-PostgreSQL backend tests, 226 frontend tests and guarded `npm run test:postgres` (186 tests) passed. The runner removed its owned containers `d64eaa88273c` and `e58a381c28eb`. Windows 10.0.26300, Node 24.14.0, npm 11.9.0, Docker 29.5.2, Compose 5.1.3 and pinned PostgreSQL 16 image. The isolated `wp08repro1205` Compose project used a separate project-scoped configuration because the repository Compose file hard-codes names, volume and port already used by the team; it built the repository Dockerfile, migrated, seeded and started the application. Health, readiness and frontend returned 200. A synthetic fulfilled request and returned Loan with linked actors were included in all-table data snapshots; after API restart and database container recreation with the owned persistent volume retained, snapshots matched and bounded readiness polling passed. The project containers, network and volume were removed. This proves local synthetic persistence, not deployed persistence. The separate checkout remains for reproducibility.

## Final Delivery and release index

- Part A: `docs/features.md`, contracts and matrix above; reporting UI integrated, independent acceptance pending.
- Part B: `docs/sprints/plan.md`, Lab 7 release safety and actual Git history; contribution/review evidence and AI-use declaration require human confirmation.
- Part C: `docs/srs.md`, `docs/system-sds.md`, `docs/traceability.md`, feature contracts; complete D.4.5 and V-01–32 actual-source reconciliation remains incomplete.
- Part D: this regression, `docs/labs/lab-06/defect-register.md`, UAT table above and `docs/sprints/sprint-3/browser-test-plan.md`; final independent UAT, DoD and deployment remain incomplete.
- Part E: demonstrate sign-in, search, request, rejection of duplicate/foreign access, checkout, return, history and report on the final deployed version; presenters, version, timestamps, video and link remain PENDING.

## Authorized release-stage checklist — all pending

1. Review integrated reporting, WP-07 and current CI evidence; independent teammate reviews and approves the release against current required checks.
2. Review `.github/workflows/`, `docs/labs/lab-05/deployment.md`, `deploy/` and `docs/sprints/sprint-2/f06-rollout-safety.md`; verify migration/writer compatibility and backup/recovery decisions. Do not roll back to an incompatible schema/client.
3. After separately authorized main integration, record exact release SHA, CI workflow/run and immutable Artifact Registry image digest; compare with the Cloud Run serving revision and traffic.
4. With release-owner authorization, verify health/readiness, authentication/ownership/role denial, synthetic request/checkout/return/history/report and durable records after authorized restart or redeployment. Do not mutate assessed records without authorization.
5. Obtain independent UAT and human accessibility results, resolve blockers, freeze final evidence and verify submission PDF/video access. None of these are claimed here.

After separately authorized release, the operator can execute these read-only verification commands in an authenticated shell. Populate the actual full reviewed release SHA and serving revision; compare the resulting digests, taking the OCI index/amd64 child distinction in `docs/labs/lab-05/deployment.md` into account. These commands were not executed here.

```powershell
git fetch origin
git rev-parse origin/main
gh run list --workflow deploy.yml --limit 10
gh run view <RUN_ID>
gcloud artifacts docker images describe "asia-southeast1-docker.pkg.dev/cpe334-borrowbase/borrowbase/borrowbase:<RELEASE_SHA>" --project=cpe334-borrowbase --format="value(image_summary.fully_qualified_digest)"
gcloud run services describe borrowbase --region=asia-southeast1 --project=cpe334-borrowbase --format="yaml(status.traffic,status.url,status.latestReadyRevisionName)"
gcloud run revisions describe <SERVING_REVISION> --region=asia-southeast1 --project=cpe334-borrowbase --format="yaml(spec.containers[0].image,status.conditions)"
```

Expected: reviewed main SHA and successful release workflow, matching immutable image digest/amd64 child, Ready revision and approved traffic. After separately authorized deployment, run the repository `deploy/smoke_test.py` against the verified service URL and execute approved synthetic role/ownership and domain cases. A restart/redeploy and durable-record comparison require separate release-owner authorization and are not executed or claimed here.

## PR #117 description replacement — prepared for review, not submitted

Related to #110. This PR prepares final product acceptance evidence; it does not assert that final acceptance is complete.

PR #117 / Issue #110 is open at documentation head `de2db9f45e917b2db316ff9bc9fe33c380a79938`, including staging `8dbc222`, Reporting UI PR #116 and WP-07 PR #115. CI #72 passed all six checks on synthetic merge `4b7671b` (107 backend and 248 frontend tests; B-01–B-12). The SRS, feature inventory, SDS, traceability, browser plan, per-AC inventory and acceptance handoff preserve historical evidence while recording integrated results and open gates. The prepared UAT application remains at `b706f43`; `de2db9f` changed documentation only. Subsequent setup and mapping corrections await review and have no new CI result.

Historical CI #70 tested synthetic merge `e0755ef` (WP-07 source `95466cd`, base `e5b77ea`): six jobs passed, including typecheck/build, 106 backend and 247 frontend tests, guarded PostgreSQL suites, Docker build and B-01–B-12. Controlled contention, returned-history process restart, five-migration populated upgrade and corrected NFR-05 tests are included. Four-endpoint p95 was 9.009855/5.102033/8.483778/9.938872 ms, 100 samples each and zero unexpected errors. Those counts and measurements belong to CI #70, not a new measurement on `b706f43`.

The earlier independent `ab43222` checkout passed locked installation, Prisma generation, typecheck and production build; its disposable Compose verification resources were removed. Synthetic persisted records matched after database recreation and app restart. An earlier no-app-restart readiness wait timed out and was not reproduced in two later controlled trials; WP08-RECOVERY-01 remains open for reviewer disposition. Member 2 reports the separate `b706f43` UAT environment is now prepared and running at `http://127.0.0.1:13085/`, with five migrations, seed, fixtures and health/readiness/frontend checks successful. It is loopback-only and is retained for independent testing.

The 100-row AC inventory identifies 100 scoped named automated mappings or regression samples; scoped evidence need not cover every clause in an AC. The 13 targeted criteria are classified clause by clause in the inventory. New local F02 targeted suites passed 11 frontend and 4 backend tests: the physical-Asset click-through/UUID POST and sanitized injected catalog failure. Their test blobs are `b424f6fccdb525549b684566c72d6756a8b8849e` and `85e0dd6b3c6f74f36f658c013084dc355863c7be`. The local F04 checkout security suite passed 25 cases, including five new authorization cases, with test blob `6280afd45adb881b12019754106e0d4334e05007`; all three use parent `ab43222` and none of the new assertions ran in CI #70. The S/M/L/C/R and historical-null UAT fixture was verified in an owned disposable database; human testing has not occurred. All final acceptance results remain incomplete. V-01–V-32 remain subject to their recorded independent or release gates. Obtain the original submitted Deliverable 2 PDF before claiming D.4.5 reconciliation. Member 2 has prepared the 12 UAT cases and role/route/width accessibility matrix; an independent tester executes them and records defects and independent retests. Disposition dependency advisories and the original unexplained recovery observation; perform authorized release/deployed checks and verify submission artifacts. Do not merge as final acceptance or release until these gates are satisfied.
