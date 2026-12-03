# WP-02 local browser baseline evidence

Status: local automated results only; manual visual/accessibility review, Linux real-stack execution, teammate review and actual GitHub Actions execution remain pending. No production deployment or final acceptance is claimed.

## Phase D final local verification

On Windows, the uncommitted worktree based on `79b9f15c7e65fdefed55c9be563930f6b8d0d5e0` produced these results: `npm run test:e2e:baseline`: B-01 through B-11 each passed (11 passed, 0 failed, 0 skipped); `npm run test:postgres`: 163 PostgreSQL tests and 11 F-06 migration/rollout tests passed; backend regression: 106 passed; frontend regression: 111 passed; PostgreSQL/E2E safety and listener tests: 9 passed. Typecheck, production build, actionlint, and `git diff --check` passed. The browser runner verified loopback process and database identity before writes; API PID 30528 and Vite PID 7080 exited, and container `e45038293056` was removed. PostgreSQL regression containers `dddeb850fb4d` and `3ec5f8cb74ec` were removed. Exact owner-label queries for both runs returned no containers. No GitHub Actions execution or full Linux real-stack execution is claimed. Human visual/accessibility review and teammate review remain outstanding.

## CI integration details

The local workflow adds a separate Ubuntu Chromium job using Node 24.14.0, locked dependencies, the pinned Playwright CLI and `npm run test:e2e:baseline`. The existing guarded runner owns its disposable PostgreSQL 16 container and application processes. Browser setup, safety checks, baseline failures and cleanup errors fail the job; the existing evidence summary includes the job and rejects any result other than success. Raw traces and screenshots are not uploaded. This describes configuration, not a GitHub Actions execution result. Human visual and accessibility review remains outstanding.

Phase C local verification: `actionlint .github/workflows/pr-ci.yml` passed; the workflow's actual enforcement shell returned 0 for synthetic browser success and 1 each for failure, cancellation and skip. Nine PostgreSQL/E2E safety and listener tests passed. A Windows rerun of `npm run test:e2e:baseline` passed B-01 through B-11 (11 passed, 0 failed, 0 skipped); container `215568eb3809` and application PIDs 4120 and 40696 were reported removed/exited, and an exact owner-label Docker query returned no container. WSL Ubuntu has Docker but no Linux Node executable, so the full Linux stack and GitHub Actions job have not been executed.

- Source commit: `79b9f15c7e65fdefed55c9be563930f6b8d0d5e0`, with the uncommitted WP-02 working-tree changes.
- Command: `npm run test:e2e:baseline`; final local Windows run: B-01–B-11 each PASS, process exit 0, no skipped cases. Chromium 159.0.8154.6 via Playwright 1.65.2, Node 24.14.0, PostgreSQL 16.
- Final run: owned container `fef339107cfa`, database `borrowbase_sys01_e2e_37691c3322fd0fccc66e2457`; loopback API PID 20932 and Vite PID 32096 verified before writes; both exited and the owned container was removed. No secret is recorded here.
- The runner's baseline test source SHA-256: `4CBD04A35D8552FD2138F8A096C8C1074B060A911178FEFF79BDD1CB1269153B`; orchestrator SHA-256: `F7B994CB2E9D771F478C255B4A676FDC33940B867B410BE4C2AED5329A54EDA4`. These are working-file hashes, not commit IDs.
- 1280px and 360px checks and supplementary 768px checks were executed. Synthetic screenshots and raw traces are local under ignored `.playwright-private/`; raw traces may contain session data and must not be uploaded wholesale. A complete named human visual/accessibility review has not been performed.

## Baseline defects and bounded corrections

| Defect | Requirement | Observed RED and correction | Status |
|---|---|---|---|
| WP02-RESP-01 | NFR-06 page overflow and keyboard access | Custodian history measured 1341px at a 1280px viewport; after a section shrink fix, Borrower history measured 1096px at 360px. Added shrinkable history/grid sizing and a labeled focusable history scroll region, with an ArrowRight scroll assertion. | Automated checks pass on the uncommitted worktree; human review pending. |
| WP02-RESP-02 | NFR-06 long valid values and no page overflow | Maximum-length synthetic catalog data measured 2561px at a 1280px viewport. Added bounded wrapping for catalog heading, action and detail text. | Automated checks pass on the uncommitted worktree; human review pending. |

Severity for both: usability regression affecting required responsive workflows. Owner assignment and substantive peer review: pending. The RED observations were produced during local development against the source commit plus the then-current uncommitted harness; no RED commit or separate retained RED trace is claimed. The final working-tree files, not a GREEN commit, produced the passing result.
