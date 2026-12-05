# WP-08 acceptance handoff — incomplete candidate

## Identity and dependency gate

On 5 December 2026, fetched staging was `0a001c9f5ade911ace35a277eccaf4e6c52a9360`, main `89b448e4998012b6281e96de8a7edc5edee0fe95`. The WP-08 source starts at staging; this document is an uncommitted addition. WP-01/02 and shared shell, WP-05 and WP-06 are in the candidate; F-10 reporting API is present but `frontend/src/app/App.tsx` renders Reports unavailable. Correction: WP-07 is committed and pushed at `4be3433895ff06bc6bea532ec726641d1f5c5055` on `origin/test/s3-wp07-integrated-acceptance`; it is not integrated into this staging SHA. Do not silently attribute WP-07's extra tests to this source.

## Candidate regression — local Windows

Node 24.14.0, npm 11.9.0, PostgreSQL 16 pinned image; `npm ci` and `npm run db:generate` passed. `node node_modules/vitest/vitest.mjs run backend/tests/unit backend/tests/auth.api.test.ts backend/tests/f02.api.test.ts backend/tests/f03.contract.red.test.ts backend/tests/f04.api.test.ts backend/tests/f08.search.api.test.ts backend/tests/production-runtime.test.ts backend/tests/shutdown.test.ts`: 106 passed in 15 files. `npm run test -w frontend`: 226 passed. `npm run test:postgres`: 186 passed including 5 foundation, 12 seed and 11 F-06 migration/rollout; owned containers `bbae686b16e8` and `df407af6529c` removed. `npm run typecheck` and `npm run build` passed. `node scripts/e2e/startup-probe.mjs --baseline-no-artifacts`: B-01–B-11 passed, L-01 subset passed; owned API PID 14648 and Vite PID 7112 exited, container `bf5307c9a932` removed. These results do not constitute human accessibility acceptance.

## Feature and requirement audit

| Feature / expected behavior | Actual verification present | Status |
|---|---|---|
| F-01 auth and roles | `auth.api.test.ts`, `auth.postgres.test.ts`, B-01/02 | INCOMPLETE: deployed cookie/security checks pending |
| F-02 catalog and availability | `f02.api.test.ts`, `f02.postgres.test.ts`, B-03 | INCOMPLETE: final human acceptance pending |
| F-03 requests and ownership | `f03.postgres.test.ts`, B-04 | INCOMPLETE: independent final UAT pending |
| F-04 checkout | `f04.api.test.ts`, `f04.postgres.test.ts`, B-05 | INCOMPLETE: controlled two-checkout lock-wait test exists only in unintegrated WP-07 |
| F-05 returns | `f05.postgres.test.ts`, B-07 | INCOMPLETE: actual process restart of returned history remains unintegrated |
| F-06 due/overdue | `f06.checkout.postgres.test.ts`, `f06.loans.postgres.test.ts`, F-06 migration and rollout tests | INCOMPLETE: final candidate/UAT and complete populated upgrade evidence pending WP-07 |
| F-07 inventory | `f07.postgres.test.ts`, B-08 | INCOMPLETE: independent final UAT and manual review pending |
| F-08 search and filtering | `f08.search.api.test.ts`, B-03 and UI tests | INCOMPLETE: final human review pending |
| F-09 history | `f06.loans.postgres.test.ts`, B-09 | INCOMPLETE: actual API restart test unintegrated; human review pending |
| F-10 reporting | `f10.postgres.test.ts`, `f10.fault.postgres.test.ts` | INCOMPLETE: Reports UI, B-12 and invalidation absent |

The per-AC source of truth is the existing F-01–F-10 contract and traceability. This table is a feature summary, not a complete per-AC reconciliation. NFR-01/02 security, NFR-03 persistence, NFR-04 synchronized checkout, NFR-05 four-endpoint measurement, NFR-06 manual accessibility, NFR-07 deployment, NFR-08 recovery and NFR-09 independent final-source reproduction are INCOMPLETE at final acceptance. Existing F-10 local report measurement is historical evidence, not a four-endpoint final-candidate run.

## Independent UAT package — not executed

Tester: PENDING; tested commit: PENDING; deployed revision/digest: PENDING; date: PENDING. Each case requires actual result, PASS/FAIL/SKIPPED/INCOMPLETE, sanitized evidence and defect/retest version. Default status is INCOMPLETE. Use a separately authorized synthetic environment and distinct Borrower A/B and Custodian accounts; owner provisions credentials privately. Do not reset assessed data or record passwords, cookies or tokens. Existing detailed historical BB-UAT-01–08 instructions are in `docs/labs/lab-06/uat-handoff.md`; use fresh authorized fixtures, not the historic IDs.

| Case / contract | Steps and expected result | Actual / evidence / defect |
|---|---|---|
| BB-UAT-01 F-01 AC-F01-01/04 | Sign in as Borrower, reload, sign out and retry protected view; identity persists only until logout. | PENDING |
| BB-UAT-02 F-02 AC-F02-01/02 | Compare serviceable available, maintenance and active-loaned Assets; unavailable equipment cannot be requested. | PENDING |
| BB-UAT-03 F-03 AC-F03-01/03/06 | Create request; reload and verify same pending ID and no reservation/Loan. | PENDING |
| BB-UAT-04 F-03 AC-F03-07 | Repeat same pending request; rejection and unchanged records. | PENDING |
| BB-UAT-05 F-03 AC-F03-03/04 | B opens A's request detail; 404 and no disclosure; own record remains accessible. | PENDING |
| BB-UAT-06 F-04 AC-F04-02 | As Borrower attempt protected checkout using approved authenticated API procedure; 403 and no writes. | PENDING |
| BB-UAT-07 F-04 AC-F04-01/03 | Custodian confirms checkout; one Loan and fulfilled request persist across views. | PENDING |
| BB-UAT-08 F-04 AC-F04-07 | Two Borrowers request one Asset; checkout one, other remains pending and unavailable checkout rejected. | PENDING |
| BB-UAT-09 F-05/F-06 | Custodian returns once; repeat rejected; serviceability unchanged, due/overdue boundary and both histories correct. | PENDING |
| BB-UAT-10 F-07/F-08 | Create/edit synthetic inventory, reject duplicate code and forbidden reassignment/retirement, search/filter and verify refresh/order. | PENDING |
| BB-UAT-11 F-09 AC-F09-03/05/06 | Compare both authorized histories, ownership and historical null attribution; verify persistence after authorized restart. | PENDING |
| BB-UAT-12 F-10 AC-F10-01–06 | After UI integration reconcile report counts, role denial and invalidation after confirmed writes. | PENDING — UI absent |

The 100-row [per-AC inventory](wp08-per-ac-inventory.md) extracts current contract expectations and identifies candidate implementation/test areas. It is deliberately INCOMPLETE until exact assertion-by-assertion mappings and final acceptance are reviewed. V-01–V-32 and D.4.5 remain incomplete; do not treat this inventory as their completed reconciliation. The committed WP-07 branch includes `docs/sprints/sprint-3/evidence/wp07-manual-checklist.md` at `4be3433895ff06bc6bea532ec726641d1f5c5055`; use that route-by-route 360/768/1280 checklist for human review after integration. It is not a human result.

### Execution procedures for the 12 UAT cases

Common record for every case: independent tester ______; date ______; commit ______; deployed revision/digest ______; actual ______; PASS/FAIL/SKIPPED/INCOMPLETE ______; sanitized evidence ______; defect ID ______; retest version/result ______. Before testing, the owner provides an isolated authorized environment, two active Borrowers A/B, a Custodian, privately distributed credentials, and synthetic Assets: available S, maintenance M, active-loaned L, competing-request C and separate available return fixture R. Check expected initial state; stop affected cases if it differs. Use separate browser profiles. Never reset assessed data or repeat an uncertain write automatically.

1. **BB-UAT-01 — F-01 AC-F01-01/04:** At `#/login`, sign in as A; confirm identity and role links. Reload; sign out; reload `#/my-requests`. Expect retained login before sign-out and sign-in required afterwards.
2. **BB-UAT-02 — F-02 AC-F02-01/02:** As A open `#/equipment`, inspect S/M/L and each `#/equipment/<id>`. Expect only S SERVICEABLE and available; M and L cannot be requested. Attempt an unavailable request via authorized API test procedure and verify safe rejection/no write.
3. **BB-UAT-03 — F-03 AC-F03-01/03/06:** As A open S detail, choose request, submit once at `#/equipment/<id>/request`. Open `#/my-requests/<id>` and reload. Expect one PENDING request with stable ID and S still available, with no Loan.
4. **BB-UAT-04 — F-03 AC-F03-07:** With A's S request pending, submit another for S once. Expect duplicate conflict; original request ID and count unchanged.
5. **BB-UAT-05 — F-03 AC-F03-03/04:** As B open `#/my-requests` then directly enter A's saved `#/my-requests/<id>`. Expect B's own records only and indistinguishable not-found for A's record; confirm A's unchanged record.
6. **BB-UAT-06 — F-04 AC-F04-02:** With a synthetic pending request, use an authorized same-origin API client as A to POST its Custodian checkout endpoint with the session's CSRF token kept private. Expect 403 FORBIDDEN and no request/Loan change; a CSRF error alone does not prove role denial.
7. **BB-UAT-07 — F-04 AC-F04-01/03:** As Custodian open `#/requests`, locate R's pending request and confirm checkout once. Verify fulfilled request and one active Loan at `#/loans`, then as owner reload `#/my-loans`; expect same Loan and unavailable Asset.
8. **BB-UAT-08 — F-04 AC-F04-07:** With A and B each pending on available C, confirm one checkout at `#/requests`. Expect one Loan, only winner fulfilled and the other request still PENDING; attempt losing checkout and expect conflict/no second Loan.
9. **BB-UAT-09 — F-05 AC-F05-01/03/04 and F-06 AC-F06-01/04/05:** At `#/loans`, record R's checkout/due and serviceability, confirm return, then retry the return through authorized API. Expect 168-hour due, one return with actor/time, repeat 409, unchanged serviceability and history at `#/history`. Boundary-time verification requires controlled test clock/fixture; record separately.
10. **BB-UAT-10 — F-07 AC-F07-05/08 and F-08 AC-F08-01/02/03:** As Custodian use `#/inventory/models/new` and `#/inventory/assets/new` for approved synthetic data, try duplicate code and prohibited reassignment/retirement, then search/filter `#/equipment`. Expect safe rejection without history damage and ordered, correctly filtered results.
11. **BB-UAT-11 — F-09 AC-F09-03/05/06:** With owned, foreign and historical-null returned Loans, inspect `#/history` separately as A, B and Custodian. Expect own-only Borrower history, department Custodian history, correct order/actors and null fallback. After separately authorized actual API restart, reauthenticate and compare IDs/timestamps/attribution.
12. **BB-UAT-12 — F-10 AC-F10-01–06:** After Reports UI integration, as Custodian open `#/reports`; reconcile categories, serviceability, available/active/overdue to synthetic fixture, then confirm checkout, return and inventory change and verify report refresh. As Borrower directly attempt route/API; expect denial. Record unavailable UI as INCOMPLETE, never a pass.

### Human accessibility execution — pending

At each of 360, 768 and 1280 CSS pixels, repeat for Borrower and Custodian using `#/login`, `#/equipment`, `#/equipment/<id>`, `#/equipment/<id>/request`, `#/my-requests[/<id>]`, `#/my-loans[/<id>]`, `#/history`, `#/requests`, `#/loans`, `#/inventory/assets[/new or /<id>/edit]` and `#/inventory/models[/new or /<id>/edit]`; `#/reports` awaits integration. Record PASS/FAIL and defect for every route/width. Starting at browser chrome, use Tab/Shift+Tab only: focus must be visible, logical, unobscured and all primary actions reachable; labels, validation, loading/empty/error messages and long IDs must remain readable with no document overflow. Open the collapsed navigation, test aria-expanded state, Escape and focus return. For checkout and return dialogs verify initial focus, Tab and Shift+Tab wrapping, Escape, trigger focus restoration and inability to interact with the background. Test required/invalid values and retry; verify relationships in cards/tables with a screen reader. Do not infer human results from B-11.

### Defect and risk register / product DoD

| Reference | Severity / requirements | Observed and expected | Action / verification | Release gate |
|---|---|---|---|---|
| WP08-REPORT-01 | High / FR-12, F-10, UI-12 | Reports route explicitly unavailable; approved summary UI and invalidation required | Integrate owner implementation; execute B-12, role checks and refresh after checkout/return/inventory on final SHA | BLOCKER |
| WP08-WP07-01 | High / NFR-03/04/05, V-26–28 | `4be3433` tests exist on remote branch, not staging | Review and integrate through normal process; rerun controlled contention, restart, upgrade and four-endpoint HTTP measurements | BLOCKER |
| WP08-A11Y-01 | High / NFR-06 | Automated B-11 passed; full human keyboard, visual and screen-reader acceptance unperformed | Independent named tester executes checklist at all widths and records defects/retests | BLOCKER |
| WP08-DEP-01 | High / NFR-02/07 | Runtime Linux image includes cross-spawn 7.0.6; Windows injection advisories and unresolved transitive exposure | Dependency owner assesses compatible remediation and reruns audit/build; see dependency exposure above | REVIEW BEFORE RELEASE |
| WP08-DEP-02 | High / NFR-09 | ws 8.22.1 and Prisma 6.19.3 configuration chain vulnerable in development/build, absent from inspected runtime | Assess compatible fixes without forced major upgrade, rerun audit | REVIEW BEFORE RELEASE |
| WP08-DELIV-01 | High / D.4.5 | Submitted Deliverable 2 PDF is not available; historic claims cannot be checked | Obtain source from students and reconcile each original case with final SHA | BLOCKER |
| WP08-UAT-01 | High / final DoD | No final independent tester/version/results | Independent tester executes cases and defect retests on final version | BLOCKER |
| WP08-DEPLOY-01 | High / NFR-07 | No final release SHA/digest/revision or deployed persistence evidence | Authorized release coordinator completes release-stage checklist | BLOCKER |

| DoD criterion | Status / evidence and required action |
|---|---|
| All required behavior and AC implemented | INCOMPLETE: Reports UI missing; per-AC assertion reconciliation pending |
| All meaningful required tests executed | INCOMPLETE: staging lacks WP-07 additions; 106/186/226 local results do not cover final candidate |
| NFR targets verified | INCOMPLETE: four-endpoint final-candidate measurement, human and deployed security pending |
| API/data/UI contracts conform | INCOMPLETE: report UI missing and full cross-feature review pending |
| No unresolved critical accepted defect | INCOMPLETE: risk owner must disposition dependency findings and mandatory report gap |
| Substantive peer review and staging/main chain | INCOMPLETE: actual approvals and integration pending |
| Independent UAT and defect retests | INCOMPLETE: all 12 cases await independent execution |
| Clean setup/Docker/migration/seed reproducible | PASS local `0a001c9` independent checkout and Compose; repeat on final integrated SHA |
| Durable deployed version matches final SHA | INCOMPLETE: no final release/deployed verification |
| Current complete documents | INCOMPLETE: exact per-AC, V-01–32 final outcomes and original D.4.5 source reconciliation pending |
| Final PDF/video accessible | INCOMPLETE: final artifacts and independent access verification pending |
| Limitations and failures disclosed | PASS for known limitations in this handoff; maintain disclosure at final release |

## Dependency exposure

In the independently built `wp08repro1205-app` runtime image, `cross-spawn` 7.0.6 was present via argon2 0.44.0 → cross-env 10.1.0. Audit identifies GHSA-ghv9-86vm-4v8m (critical, >=7.0.0 <7.1.0), GHSA-m6qr-m48x-3xhh (high, >=7.0.4 <7.1.0), and GHSA-w3gc-668g-rf8f (high, >=7.0.0 <7.1.1). The image is Linux and no direct backend child-process invocation was found; transitive exploitability remains unproven. `ws` 8.22.1 via jsdom (GHSA-37g9-w4hg-h9qr, high, >=8.0.0 <8.23.0) was absent from the runtime image. Prisma 6.19.3 → @prisma/config 6.19.3 → deepmerge-ts 7.1.5 (GHSA-ggr8-5vv4-36mx, high, <8.0.0) and effect 3.21.0 (GHSA-7589-6fvf-x4pw, high, <=3.22.0) were absent from runtime. Audit reports non-major fixes for cross-spawn/ws and a major Prisma remedy; dependency-owner disposition and retest are required before release. Do not use `npm audit fix --force`.

## Independent clean reproduction — 5 December

Fresh `borrowbase-wp08-reproduction` checkout at staging `0a001c9f5ade911ace35a277eccaf4e6c52a9360` used a fresh `npm ci`; `npm run db:generate`, `npm run typecheck`, `npm run build`, 106 non-PostgreSQL backend tests, 226 frontend tests and guarded `npm run test:postgres` (186 tests) passed. The runner removed its owned containers `d64eaa88273c` and `e58a381c28eb`. Windows 10.0.26300, Node 24.14.0, npm 11.9.0, Docker 29.5.2, Compose 5.1.3 and pinned PostgreSQL 16 image. The isolated `wp08repro1205` Compose project used a separate project-scoped configuration because the repository Compose file hard-codes names, volume and port already used by the team; it built the repository Dockerfile, migrated, seeded and started the application. Health, readiness and frontend returned 200. A synthetic fulfilled request and returned Loan with linked actors were included in all-table data snapshots; after API restart and database container recreation with the owned persistent volume retained, snapshots matched and bounded readiness polling passed. The project containers, network and volume were removed. This proves local synthetic persistence, not deployed persistence. The separate checkout remains for reproducibility.

## Final Delivery and release index

- Part A: `docs/features.md`, contracts and matrix above; reporting UI unfinished.
- Part B: `docs/sprints/plan.md`, Lab 7 release safety and actual Git history; contribution/review evidence and AI-use declaration require human confirmation.
- Part C: `docs/srs.md`, `docs/system-sds.md`, `docs/traceability.md`, feature contracts; complete D.4.5 and V-01–32 actual-source reconciliation remains incomplete.
- Part D: this regression, `docs/labs/lab-06/defect-register.md`, UAT table above and `docs/sprints/sprint-3/browser-test-plan.md`; final independent UAT, DoD and deployment remain incomplete.
- Part E: demonstrate sign-in, search, request, rejection of duplicate/foreign access, checkout, return, history and report on the final deployed version; presenters, version, timestamps, video and link remain PENDING.

## Authorized release-stage checklist — all pending

1. Complete reporting UI, WP-07 integration and final regression; independent teammate reviews and approves the release against current required checks.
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
