# Verification plan — proposed production checks

The design prototype is not BorrowBase. Its screenshots are mockups, not final-delivery evidence. Approve the screen map and UI spec before making a production change.

## Establish baseline before refactoring

1. Start from a clean, verified latest main; preserve historical submitted release and unrelated local work.
2. Verify real app startup, existing regression, and disposable test database. Use committed migrations, safe synthetic fixtures and exact-origin configuration; guard against assessed or shared databases.
3. Add a bounded Playwright suite with real login, one worker initially, deterministic records, traces/screenshots on failure and no saved auth state or credentials in Git. Preserve existing lower-level tests for race conditions and transactions.
4. Run baseline behavioral tests against the original UI; plan tests for approved new layout/navigation and defects. Keep meaningful assertions when locators change. Do not classify all aesthetic differences as existing defects.

| Proposed browser scenario | Main expected outcome | Mapping |
|---|---|---|
| B-01 Login/logout/session | valid and invalid login; reload maintains valid session; logout and expired session block protected access | F-01 / NFR-01 |
| B-02 Navigation | role-specific task routes, direct URLs, legacy hashes, back/forward, reload; backend denial verified independently | F-01 / UI-NAV |
| B-03 Catalog | combined filters, clear/no-results, detail and request accessibility; computed desktop layout and mobile stack | F-02/F-08 / UI-CAT |
| B-04 Request | saved own pending record, duplicate rejection, owner cancellation and terminal state | F-03 / Lab 7 |
| B-05 Checkout | selected borrower/asset, 168-hour due, availability, competing pending record and rejected repeat | F-04/F-06 |
| B-06 Return | return once, active list and catalog refresh, history/actor and serviceability unchanged | F-05/F-09 |
| B-07 Inventory | initialized data, create/edit, duplicate rejection, immutable code, reject retirement on active loan and historical reassignment | F-07 / UI-INV |
| B-08 History | owner isolation, department view, ordering/late status, missing actor fallback | F-09 |
| B-09 Recovery | read retry, stale response, delayed submission, uncertain write reconciliation across navigation | UI-STATE / UI-FEEDBACK |
| B-10 Reports | authoritative counts, reconciliation, zero/empty, role denial, safe read retry | F-10 / UI-REPORT |
| B-11 Responsive | 360/1280px, supplemental 768px, no clipped actions/page overflow, labels, visible focus, keyboard and long text | NFR-06 / UI-RESP |

Test actual browser behavior, not CSS class presence alone. Use `getByRole` / accessible label locators where practical. Record exact commit, commands, outcomes, screenshot paths and viewport. Compare screenshots against approved design; human visual inspection complements automated tests. Do not substitute prototype checks for application restart/redeployment persistence, NFR-04 concurrency, NFR-05 performance, backend RBAC or independent UAT. All those remain separate final verification obligations.

## Prototype checks actually executed

Chromium through Python Playwright, loading the standalone HTML with its CSS and JavaScript inlined via `page.set_content`. Direct file and localhost browser navigation were blocked by the execution environment, so browser file loading/localStorage reload behavior was not independently demonstrated here. The original packaged HTML references the same local assets normally.

- 18 desktop screenshots at 1280px (16 page states plus 2 confirmations), 14 mobile screenshots at 360px, 1 tablet screenshot at 768px.
- Sampled page views had one primary heading and no unintended document-level horizontal overflow.
- Simulated checkout leaves competing request unavailable, simulated return confirms history update, required form validation, asset creation, search, request submission, role switch, reset and mobile menu were exercised. No page JavaScript errors observed in that run.
- Visual review of catalog and inventory screenshots found and corrected a desktop menu visibility issue and a route-focus outline on the main landmark. Screenshots were regenerated after corrections.

Not tested: actual BorrowBase APIs, PostgreSQL, sessions, transactions, concurrency, production routing, real browser storage persistence, accessibility audit or independent UAT. This is an illustrative prototype review, not a test result against any BorrowBase commit.
