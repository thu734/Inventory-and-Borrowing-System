# Sprint 3 browser acceptance scenarios

The real-stack Playwright baseline exercises the application through the browser, API and isolated PostgreSQL fixtures. The scenarios below are implemented by `scripts/e2e/baseline.mjs`, launched with `npm run test:e2e:baseline`. The existing smoke check is `npm run test:e2e:smoke`. Run both through the existing Linux CI workflow; execution results and tested versions belong in the [traceability matrix](../../traceability.md).

## Scenarios

| ID | Executable acceptance assertions |
|---|---|
| B-01 Authentication | Required-field validation sends no login request. Invalid or inactive credentials remain anonymous. Valid login shows the authenticated identity; reload retains the session, logout revokes it, and expired/revoked access returns to sign-in. |
| B-02 Navigation and access | Borrower and Custodian receive their permitted navigation. Legacy own-record links resolve only to own-record routes; direct entry, reload, Back/Forward, skip-link focus and route preservation work. Cross-role requests are denied, foreign details are concealed, and forbidden routes do not issue protected reads. Reports is absent from navigation until #108. |
| B-03 Catalog | Search, category and availability filters produce the expected matching and empty results. Clearing restores results. Asset detail opens its canonical UUID route, requests that ID, displays supported fields without catalog filters, and exposes a request action only when permitted. Back to equipment retains the applied filter. Preserve assetCode/id server ordering. |
| B-04 Borrowing requests | One eligible request creates one persisted record. Pending navigation and repeated submission do not duplicate writes; owner isolation and duplicate conflicts hold. Cancellation persists only for the owner and only while pending. Uncertain outcomes remain visible across navigation and are not resubmitted. |
| B-05 Checkout | Checkout creates one Loan for the selected request with the correct Borrower, Asset and due date. A competing request remains pending; unavailable and repeated checkouts do not create another Loan. |
| B-06 Borrower loans | My Loans contains only the Borrower's active loans, dates and status. Foreign loans and Borrower return actions are absent; direct unauthorized reads are rejected. |
| B-07 Returns | A confirmed Custodian return persists return time and actor, removes the Loan from active results, adds it to history and refreshes catalog availability without changing serviceability or competing request state. Repeated return conflicts. |
| B-08 Inventory | Model/Asset references load before dependent Asset creation. Create, edit, duplicate and validation outcomes persist correctly; drafts survive rejected writes. Referenced Models cannot be reassigned and active Assets cannot be retired. The current combined inventory adapter remains; dedicated Inventory Models routing is deferred to #107. |
| B-09 History | Borrower history is owner-scoped; Custodian history is department-scoped. Verify required fields, ordering, lateness, actor attribution, missing-return fallback, empty state and retry. Record identifiers must remain keyboard-accessible for both roles; long codes and expanded UUIDs must remain contained. Returned loans are absent from active loans. |
| B-10 Recovery | Read failures can be retried. A delayed or uncertain mutation does not report false success, automatically retry, or send a duplicate. Reconciliation uses authoritative reads; committed mutations refresh dependent views without stale responses overwriting newer data. |
| B-11 Responsive and keyboard behavior | At 360px, 768px and 1280px, verify page overflow, reachable primary actions, labels, menu expansion/closure, task-heading focus, Escape/return focus and representative long content. Include both roles and key form, list, detail, loading and error states. Use populated records, maximum-length Asset codes/model names and expanded record identifiers; retain L-02 detail/filter and L-04 history assertions. |

B-12 Reports is part of final integrated acceptance once the F-10 route and reporting UI are present. WP-07 does not infer a manual or real-browser pass from component/API tests; until that run is recorded, classify B-12 as **INCOMPLETE**, not PASS or SKIPPED.

## Current execution status

B-01–B-11 passed the guarded no-artifact real-stack baseline on the WP-07 candidate, including an L-01 subset. L-02 detail/filter, L-03 inventory reference/form and L-04 history assertions have partial automated coverage through B-03/B-08/B-09/B-11 and component tests. L-05 visual review remains pending. B-12 and report invalidation remain incomplete until the reporting UI is integrated. All named manual accessibility and visual checks remain pending; see the [manual checklist](evidence/wp07-manual-checklist.md).
