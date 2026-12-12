# F-01 — Sprint 1 End-to-End Integration Verification

**Project:** BorrowBase — Inventory and Borrowing System

**Issue:** #15 — Integrate and Verify End-to-End Borrowing Workflow

**Integration branch:** `sprint1-staging`

**Evidence branch:** `docs/sprint1-integration-evidence`

**Tested commit:** `3710af0`

**Verification date:** November 12, 2026

## 1. Objective

Verify that the Sprint 1 features work together as an integrated Inventory and Borrowing System.

The expected workflow begins with Borrower authentication and equipment selection, continues through borrowing request creation and Custodian checkout, and ends with an active Loan visible to the Borrower.

## 2. Integrated Features

| Feature | Function |
|---|---|
| F-01 Authentication | Login, logout, sessions, and role-based access |
| F-02 Equipment Catalog | Equipment listing, details, and availability |
| F-03 Borrowing Requests | Request creation and Borrower request history |
| F-04 Custodian Checkout | Pending request queue, checkout, and active Loans |
| SYS-01 Database | PostgreSQL and Prisma persistence |

F-02 and F-04 are present in the merged staging branch through PR #20 and PR #21, respectively.

## 3. Automated Verification Results

| Verification | Result |
|---|---|
| Backend unit and API tests, excluding PostgreSQL suites | 61 passed, 0 failed |
| Frontend component tests | 37 passed, 0 failed |
| F-04 real PostgreSQL integration tests | 11 passed, 0 failed |
| Backend TypeScript check | Passed |
| Frontend TypeScript check | Passed |
| Backend production build | Passed |
| Frontend production build | Passed |
| Git whitespace check | Passed |
| Working tree before evidence changes | Clean |

**Total executed and passing tests across the three successful test runs: 109.**

The categories above are separate test runs. PostgreSQL-specific suites for F-01, F-02 and F-03 were not individually rerun during this integration verification.

### Commands executed

```powershell
npm run typecheck
npm run build
npm run test -w frontend
npm run test -w backend -- --exclude "**/*.postgres.test.ts"
npm run test -w backend -- tests/f04.postgres.test.ts
git diff --check
git rev-parse --short HEAD
git status --short --branch
```

## 4. PostgreSQL Integration Verification

The F-04 PostgreSQL tests used the existing disposable database:

`borrowbase_sys01_f02_test`

Before execution, the following conditions were confirmed:

- `DATABASE_URL` selected the disposable test database.
- `SYS01_TEST_DATABASE=true` was set for the test process.
- Prisma reported that the database schema was up to date.
- No destructive reset was performed against the development database.

### Verified database scenarios

| Test ID | Result |
|---|---|
| TEST-F04-01 — Request listing, filtering and detail | Passed |
| TEST-F04-02 — Authentication and authorization | Passed |
| TEST-F04-03 — Borrower request to Custodian checkout | Passed |
| TEST-F04-04 — Maintenance, retired, and active Loan conflicts | Passed |
| TEST-F04-05 — Repeated checkout rejected | Passed |
| TEST-F04-06 — Concurrent checkout protection | Passed |
| TEST-F04-07 — Competing request remains PENDING | Passed |
| TEST-F04-08 — Invalid input, CSRF and rollback | Passed |

These tests verify that successful checkout creates one active Loan, updates the selected request and makes equipment unavailable.

They also verify that rejected checkout operations do not leave partially fulfilled requests or extra Loans.

### Safety-guard behavior

After the successful 11-test run, the temporary database environment variables were removed.

A subsequent accidental rerun was rejected during test initialization because no explicitly authorized disposable database was selected.

That command executed zero tests. The rejection demonstrates the database safety guard working as intended; it is not an application checkout failure.

## 5. Browser Workflow Verification

The integrated workflow was previously verified manually on the F-04 feature implementation before its merge into staging.

Observed behavior:

1. Demo Borrower submitted a request for `BB-LAP-001`.
2. Demo Custodian viewed the PENDING request.
3. Custodian confirmed checkout.
4. The request was fulfilled and an active Loan was created.
5. The equipment catalog displayed `BB-LAP-001` as unavailable.
6. The Custodian dashboard displayed the new active Loan.
7. Demo Borrower signed in and saw `BB-LAP-001` under My Active Loans.

The implementation used for this demonstration was subsequently merged into `sprint1-staging`.

## 6. Final Integration Evidence Status

The F-04 browser workflow was successfully verified before its
implementation was merged into sprint1-staging.

The integrated staging implementation was subsequently verified
using automated backend, frontend and PostgreSQL tests.

Verification results:
- Backend non-PostgreSQL tests: 61 passed.
- Frontend tests: 37 passed.
- F-04 PostgreSQL integration tests: 11 passed.
- Total: 109 passed across separate successful runs.
- TypeScript checks and production builds: PASS.

The recorded automated verification used commit 3710af0.
A separate post-merge staging browser rerun is not claimed
by these results.

Q-02 behavior was verified by TEST-F04-07:
competing requests remain PENDING after another request is fulfilled.

The original browser demonstration and automated verification
are retained as separate forms of evidence.

## Historical feature/recovery verification — November 2026

The following November 7 results are historical feature/recovery evidence. Later [integrated verification](../evidence/Sprint-1-integration-verification.md) records S1 business-endpoint role denial and cross-Borrower request/Loan isolation, closing the earlier cross-feature gap for the sampled checks. No test was rerun in this editorial audit.

Recovery verification on 7 November 2026 at implementation commit `3cfc16c` (tree-identical to original `9564bd9`): `npm ci`, Prisma validation/client generation, 35 backend tests (including five real PostgreSQL authentication tests), six mocked-API UI tests, both typechecks/builds and stacked-diff whitespace checks passed. PostgreSQL used isolated disposable `borrowbase_sys01_f01` with `SYS01_TEST_DATABASE=true`; no reset or shared schema changes. The original commits were transferred with `-x`: `d7a3ace` → `2641e73`, `939362f` → `9eb3cb8`, `9564bd9` → `3cfc16c`. Prior browser evidence below remains applicable because application code and screenshots are unchanged; it was not rerun during recovery. Historical commit references below describe the original runs, not the recovered branch's commit identities.

On 7 November 2026 at 12:27 Asia/Bangkok, the existing F-01 PostgreSQL suite was rerun against the isolated disposable `borrowbase_sys01_f01` database with `SYS01_TEST_DATABASE=true`: `npm run test -w backend -- tests/auth.postgres.test.ts` — **1 file, 5 tests passed, 0 failed** at implementation/evidence commit `939362f`, with documentation-only working-tree edits. The existing generated client worked; no schema, migration, seed or SYS-01 regression change was needed. A separate temporary-fixture PostgreSQL check confirmed that a Custodian can pass the role guard and that the same valid session returns 401 after its User becomes inactive; its temporary User/Session records were removed. This supplemental check is not an additional repository test.

The November 7 non-database rerun passed 10 backend unit tests, 20 memory-backed API tests and 6 mocked-API frontend tests, plus both typechecks and builds. Together with the five PostgreSQL authentication tests, these provide 35 backend and 6 frontend passing tests across the recorded runs. Earlier verification also passed Prisma validation/client generation. SYS-01's separate five-test regression previously passed and was not repeated for these documentation-only corrections.

Genuine prior browser QA verified Borrower/Custodian login, session restoration after refresh, logout, invalid-password feedback and backend-unavailable recovery. The five committed screenshots are in [F-01 browser evidence](../../../../artifacts/screenshots/sprint-1/f01/). Subsequent live layout measurements at 360, 390, 768 and 1280px found document scrollWidth equal to viewport width with no overflowing elements; keyboard Tab focus on the password input showed a visible 3px outline. Browser-assisted QA is distinct from the mocked UI tests; no repository-native Playwright E2E suite is claimed.

AC-F01-01–04 and AC-F01-07–09 have passing local test/browser evidence. For AC-F01-05, isolated F-01 guard checks are supplemented by the later integrated Borrower denial at real F-04 endpoints and foreign-owner 404 checks for F-03 requests/Loans. For AC-F01-06, credential hashing, session handling and local cookie/cache/response checks are verified, but deployed HTTPS/Secure-cookie behavior and comprehensive production log secrecy remain unverified. These limitations do not imply failed local tests or completed future domain authorization. Genuine red–green TDD history is not established by these passing results.

The three known high-severity Prisma dependency findings remain unresolved, as disclosed in [SYS-01](../../../sys01-database.md#dependency-audit); no Prisma upgrade is included. Login limiting remains process-local as described above. Existing team-design proposals still require review; local verification does not imply teammate approval.
