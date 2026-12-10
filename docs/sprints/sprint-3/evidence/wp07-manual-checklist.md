# WP-07 / NFR-06 manual accessibility checklist — pending human review

Human execution: **NOT EXECUTED**. Browser/version, assistive technology and execution date must be recorded when performed; functional UAT confirmation does not fill these cells.

Candidate, environment, tester attribution and technical scope are recorded once in the [acceptance record](wp08-acceptance-handoff.md#metadata-and-scope).

Existing CI `B-11` and targeted Playwright checks provide automated samples of overflow, focus, menus and dialogs. They do not prove every route/state or human visual and screen-reader behavior; do not rerun them solely to complete this checklist. Human review must cover all applicable rows and both roles, with separate outcomes per role if they differ. Each width remains unverified until actually executed.

Run each row at 360, 768 and 1280 CSS pixels for each applicable role. Record PASS or FAIL in each cell; attach a defect reference for failures.

| Route / action and expected result | 360 | 768 | 1280 |
|---|---|---|---|
| `#/login`: keyboard-only navigation; required and invalid input has associated readable errors, visible focus and no clipped controls. | | | |
| Both roles: `#/equipment`, `#/equipment/<asset-id>`; search/filters and return; logical tab order, visible focus, non-clipped text/controls, preserved filters. | | | |
| Borrower: `#/equipment/<asset-id>/request`, `#/my-requests`, `#/my-requests/<id>`, `#/my-loans`, `#/my-loans/<id>`, `#/history`; readable/reachable controls, errors, records and identifiers. | | | |
| Custodian: `#/requests` and `#/loans`: checkout and return confirmations; initial focus inside dialog, `Tab`/`Shift+Tab` trapped, background inert, `Escape` closes and returns focus to trigger. | | | |
| Custodian: `#/inventory/assets` (`/new`, `/<id>/edit`) and `#/inventory/models` (`/new`, `/<id>/edit`); labels, validation messages, drafts and actions fit without clipping or overflow. | | | |
| Both roles: `#/history`: inspect long names and expanded identifiers by keyboard; attribution and table/card relationships accessible via screen reader without page overflow. | | | |
| Both roles: collapsed navigation `Menu`, `Tab` through links, `Escape` and link selection; `aria-expanded` announced, focus returns appropriately, direct-entry/role boundaries hold. | | | |
| Custodian `#/reports`: keyboard access, visible focus, accessible summary/table labels, non-clipped values and refresh after confirmed writes. | | | |
