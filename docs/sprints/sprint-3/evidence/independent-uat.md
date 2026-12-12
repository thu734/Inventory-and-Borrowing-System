# BorrowBase — Final Delivery independent UAT

## Session and tested release

| Item | Record |
|---|---|
| Product team | Team MT |
| Independent test team | Team Duo L |
| Scheduled session | 12 December 2026, 14:00 ICT (Bangkok time) |
| Application URL | https://borrowbase-fniy3qjctq-as.a.run.app |
| Released application commit | `87e04e5272f2e7213c345b8663ab52d931c4eb72` (PR #122) |
| Serving Cloud Run revision | `borrowbase-00011-jnz` |
| Deployment | 12 December 2026, 10:12 ICT · [Deploy demo run 48923199642](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/48923199642) |
| Tester names, browser/version, actual start | |

Start after Team MT confirms the post-deployment persistence check and verifies that the recorded revision still serves the URL. Record the tested version with the results. The [WP-08 record](wp08-acceptance-handoff.md#consolidated-uat-results-bb-uat-0112) holds the mapped procedures and separately attributed engineering evidence.

### Release and deployment evidence (WP08-DEPLOY-01)

- [Final-main release run](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/48923199642) passed all six CI checks, the migration job and F-06 writer guard, rollout, and public smoke. Public GET checks covered health, readiness, the home page, anonymous session denial and a missing API route.
- Team MT independently verified Cloud Run service `borrowbase` in `cpe334-borrowbase` / `asia-southeast1`. The latest created and ready revision was `borrowbase-00011-jnz`, with 100% traffic. Service Ready, ConfigurationsReady and RoutesReady were True. Revision Ready, Active, ContainerHealthy, ContainerReady and ResourcesAvailable were True. The two-hour ERROR-or-higher log query returned no entries.
- The [release build and push](https://github.com/thu734/Inventory-and-Borrowing-System/actions/runs/48923199642/job/150468006133) recorded app image index `sha256:fb6f4396c6414528668b904ecf2d6d365892614649bbeda7d42d80ff39552207` and maintenance image index `sha256:feb5c8d276e75f76ef6defc8f90b8ee00bb60f085edca4db45c6b4e8a4fe0161`. Team MT independently observed Cloud Run runtime image digest `sha256:ec5d8d3d37a6259767a9c210f4de0715e2d492f99a977d921f4c59476d96d390`. Team MT’s authenticated, read-only `docker buildx imagetools inspect` lookup confirmed that the app index lists this exact digest as its `linux/amd64` manifest. The index-to-runtime match is verified.

WP08-DEPLOY-01 rollout, public smoke and [six-record persistence](wp08-acceptance-handoff.md#post-deployment-persistence-verification) are verified. [WP08-DEP-02 runtime exclusion](wp08-acceptance-handoff.md#dependency-exposure) passed on the exact deployed image. [Team MT’s deployed authentication, session security, RBAC and ownership checks](wp08-acceptance-handoff.md#deployed-authentication-session-security-and-access-verification) passed. Duo L execution and sign-off, human accessibility and Product DoD review remain pending.

## Accounts and starting conditions

| Label | Sign-in email | Role |
|---|---|---|
| A | `borrower@example.test` | Borrower |
| B | `uat-borrower-b@example.test` | Borrower |
| Custodian | `custodian@example.test` | Custodian |

Use separate browser profiles and credentials supplied privately by Team MT. The three synthetic accounts are accessible. At the final deployed site, confirm the expected opening state of nine Assets across four models and three categories, with six available, two on loan and one under maintenance. Capture the opening Reports counts before case 3. Mark affected cases BLOCKED if their starting states differ and ask Team MT for the next eligible fixture.

| Asset code | Assigned use |
|---|---|
| `BB-LAP-002` | Available, with no pending request from A. Use for request, duplicate rejection and cancellation. |
| `BB-ARD-001` | Available. Use for competing requests, checkout, rejected retirement while on loan, then return and history. |
| `BB-RPI-002` | Search and filter by its model/category and availability. |
| `BB-DMM-001` | Existing code for duplicate Asset rejection. |
| `BB-RPI-001` | Maintenance example. Its request action must be unavailable. |
| `BB-LAP-UAT6-D-001` | Inspect the existing overdue Loan in Active Loans and leave it unchanged. |
| `BB-LAP-001` | Inspect the existing late return in History and leave it unchanged. |
| `BB-OSC-001` | Reserved for the Digital Oscilloscope model in Lab Equipment. Confirm the Asset is absent at the start and create it in case 6. |

Team MT already added four synthetic Assets through an authorized SQL operation and confirmed that they appeared in the app. F-07 acceptance evidence comes from Duo L’s Custodian UI actions in case 6. Use only the assigned synthetic fixtures for writes. Preserve historical records and existing Asset codes. Leave credentials and session data out of screenshots and notes. If Duo L divides the work, enter the tester name for each scenario. A correctly disabled action can establish the UI-level restriction. Attribute backend rejection verification separately to Team MT.

## Scenarios

**Run order:** 1 → 2 → 3 → 4 → **6 → 5** → 7. Complete the active-Loan retirement check in case 6 **before returning `BB-ARD-001`** in case 5. If checkout is blocked, mark the dependent retirement and return checks blocked and retain any independent observations.

### 1. Authentication, role access and ownership

1. Try an empty Email and then an incorrect password. Sign in as A with the correct credentials and refresh. Open an existing request owned by A.
2. From B’s separate profile, open A’s request link and a Custodian Requests link. Sign out and reopen a private link.

**Expected** Invalid logins are refused. A stays signed in after refresh and can open their own record. B cannot see A’s record or access Custodian Requests. The signed-out link requires login.

**Maps to** BB-UAT-01/05/06, BB-EX-01–03 · AC-F01-01/02/04/05/09, AC-F03-03/04, AC-F04-02.

| Tester | Actual result and evidence | PASS / FAIL / BLOCKED |
|---|---|---|
| | | |

### 2. Equipment search, availability and filtering

1. As a Borrower, search for `BB-RPI-002` by code, then search by its model name. Combine its Category with Availability. Try a no-match search and clear the filters.
2. Compare the request options for available equipment, the loaned `BB-LAP-UAT6-D-001`, and the maintenance Asset `BB-RPI-001`.

**Expected** Search returns matching equipment and combined filters require both conditions. The no-match state is clear and clearing restores the catalog. Loaned and maintenance Assets cannot be requested.

**Maps to** BB-UAT-02/10 · AC-F02-02/04, AC-F08-01–04/08.

| Tester | Actual result and evidence | PASS / FAIL / BLOCKED |
|---|---|---|
| | | |

### 3. Request creation, duplicate rejection and cancellation

1. As A, request `BB-LAP-002`. Open My Requests, reload and record the request ID or detail link.
2. Attempt a second request for the same Asset. Cancel the original request and reload again.

**Expected** One pending request persists and the Asset remains available. A second pending request is refused. The original remains visible as Cancelled after reload, with no active Loan created.

**Maps to** BB-UAT-03–05 · AC-F03-01/06/07/10/13–15.

| Tester | Actual result and evidence | PASS / FAIL / BLOCKED |
|---|---|---|
| | | |

### 4. Competing requests, checkout and due dates

1. As A and B, submit one request each for `BB-ARD-001`. As Custodian, check out A’s request and refresh Requests and Loans.
2. Inspect both requests and A’s active Loan. Compare its displayed checkout and due times. Leave the Loan active for case 6.

**Expected** A’s request is Fulfilled and creates exactly one active Loan. B’s request stays Pending and checkout is unavailable while the Asset is on loan. A’s due time is seven days after checkout in Bangkok time.

**Maps to** BB-UAT-07/08, BB-EX-04 · AC-F04-03–05/07/09, AC-F06-01/03/09.

| Tester | Actual result and evidence | PASS / FAIL / BLOCKED |
|---|---|---|
| | | |

### 5. Overdue Loans, return and completed history

1. Inspect the existing Overdue Loan for `BB-LAP-UAT6-D-001` in Active Loans. In History, inspect the existing late return for `BB-LAP-001`.
2. **After case 6’s retirement check**, return A’s Loan for `BB-ARD-001` as Custodian. Refresh Loans, History and the catalog. Check the new history entry as A, B and Custodian.

**Expected** The existing overdue and late-return records remain unchanged. The new return disappears from Active Loans and appears in A’s and the Custodian’s history with the return time and attribution. B cannot see A’s history entry. `BB-ARD-001` becomes available again if Serviceable, with serviceability unchanged. B’s competing request stays Pending.

**Maps to** BB-UAT-09/11 · AC-F05-01/04/05/09/10, AC-F06-04/05/09, AC-F09-01–04.

| Tester | Actual result and evidence | PASS / FAIL / BLOCKED |
|---|---|---|
| | | |

### 6. Inventory administration and serviceability restrictions

1. While `BB-ARD-001` still has the active Loan from case 4, check the Retire action as Custodian. If it is enabled, attempt retirement and confirm. If it is disabled, record the disabled state. Refresh Inventory and Loans before continuing.
2. Attempt to register an Asset with the existing code `BB-DMM-001`. Then create the Digital Oscilloscope model in the Lab Equipment category and register `BB-OSC-001` against it through the Custodian UI. Set `BB-OSC-001` to Maintenance and refresh the catalog.

**Expected** The UI prevents retirement, either by disabling the action or by showing a rejection after submission. The Loan and Asset remain unchanged. The duplicate code is rejected with no second Asset created. The new Model and Asset persist, and Maintenance makes `BB-OSC-001` unavailable. Proceed to case 5 only after recording the retirement result while the Loan is active.

**Maps to** BB-UAT-10 · AC-F07-02/03/05/07/08/12/13.

| Tester | Actual result and evidence | PASS / FAIL / BLOCKED |
|---|---|---|
| | | |

### 7. Inventory reporting and reconciliation

1. As Custodian, refresh Reports. Compare category and serviceability totals with Inventory, available equipment with Equipment, and active/overdue counts with Loans.
2. Compare with the opening snapshot. As a Borrower, open the Reports link directly.

**Expected** Each breakdown sums to total Assets. Borrower access is refused. With successful execution and no unrelated changes, expect these opening → closing counts:

| Metric | Opening → closing |
|---|---|
| Total Assets | 9 → 10 |
| Available Assets | 6 → 6 |
| Active Loans | 2 → 2 |
| Overdue Loans | 2 → 2 |
| Serviceable Assets | 8 → 8 |
| Maintenance Assets | 1 → 2 |
| Retired Assets | 0 → 0 |

Expected final categories are Computers 5, Embedded 3 and Lab Equipment 2. Explain any discrepancy using the observed records.

**Maps to** BB-UAT-12 · AC-F10-01–04.

| Tester | Actual result and evidence | PASS / FAIL / BLOCKED |
|---|---|---|
| | | |

## Findings and retest

| Finding ID / case | Severity | Steps and observed impact | Evidence | Disposition | Fix commit / revision | Retest date, tester and result |
|---|---|---|---|---|---|---|
| | | | | | | |

## Independent acceptance

| Item | Duo L record |
|---|---|
| Tested SHA/tag and serving revision | |
| Cases passed / failed / blocked | |
| Unresolved findings or blockers | |
| Decision — Accepted / Accepted with minor limitations / Not accepted / Pending | |
| Tester name(s) and sign-off date/time (ICT) | |
