# WP-07 manual acceptance checklist — pending

Tester/date/build: ____________________  Browser: ____________________

Member 2 reports an isolated synthetic environment prepared at `http://127.0.0.1:13085/` for candidate `b706f43`; see the [WP-08 handoff](wp08-acceptance-handoff.md) for its status, accounts, fixture preconditions and ownership. An independent tester must execute and record this checklist. Preparation and automated checks are not human acceptance; leave the running environment intact during handoff.

Run each row at 360, 768 and 1280 CSS pixels for each applicable role. Record PASS or FAIL in each cell; attach a defect reference for failures. Do not treat automated results as a human review.

| Route / action and expected result | 360 | 768 | 1280 |
|---|---|---|---|
| `#/login`: use keyboard only; required and invalid input has associated readable errors, visible focus and no clipped controls. | | | |
| Both roles: navigate `#/equipment`, open `#/equipment/<asset-id>`; use search and filters, then return; tab order is logical, focus visible, text and controls fit and filters remain. | | | |
| Borrower: `#/equipment/<asset-id>/request`, `#/my-requests`, `#/my-requests/<id>`, `#/my-loans`, `#/my-loans/<id>`, `#/history`: submit/cancel only eligible requests; controls, errors, records and identifiers remain readable and reachable. | | | |
| Custodian: `#/requests` and `#/loans`: open checkout and return confirmations; initial focus is inside dialog, Tab and Shift+Tab stay inside, background cannot be operated, Escape closes and returns focus to trigger. Confirmed actions update relevant pages. | | | |
| Custodian: `#/inventory/assets`, `#/inventory/assets/new`, `#/inventory/assets/<id>/edit`, `#/inventory/models`, `#/inventory/models/new`, `#/inventory/models/<id>/edit`: labels, required/invalid input, validation messages, drafts and actions work without clipping or page overflow. | | | |
| Both roles: `#/history`: inspect long names and expanded identifiers using keyboard; attribution and table/card relationships are accessible without horizontal page overflow. | | | |
| Both roles: open navigation menu where collapsed, Tab through links, use Escape and select a link; menu state is announced, focus returns appropriately and direct-entry/legacy routes respect role boundaries. | | | |
| Custodian `#/reports`: verify keyboard access, visible focus, accessible summary/table labels, no clipped values and refresh after confirmed checkout, return and inventory changes. Reporting UI is integrated; this human check remains pending. | pending | pending | pending |
