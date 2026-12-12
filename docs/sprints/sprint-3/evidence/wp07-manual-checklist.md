# WP-07 / NFR-06 manual accessibility checklist

**PASS — human verification.** Thu Thu Wai (Team MT, member 3486) confirmed on 12 December 2026 that the required visual, keyboard and screen-reader checks passed for the applicable roles and routes at 360, 768 and 1280 CSS pixels. The confirmation gives the overall checklist outcome. The execution date, tested build, browser/version, assistive technology, per-cell observations and screenshots were not supplied separately.

The scope below is the existing checklist. Automated Chromium evidence remains separately attributed in the [WP-08 accessibility record](wp08-acceptance-handoff.md#nfr-06-accessibility--responsive-verification).

| Route / action and expected result |
|---|
| `#/login`: keyboard-only navigation; required and invalid input has associated readable errors, visible focus and no clipped controls. |
| Both roles: `#/equipment`, `#/equipment/<asset-id>`; search/filters and return; logical tab order, visible focus, non-clipped text/controls, preserved filters. |
| Borrower: `#/equipment/<asset-id>/request`, `#/my-requests`, `#/my-requests/<id>`, `#/my-loans`, `#/my-loans/<id>`, `#/history`; readable/reachable controls, errors, records and identifiers. |
| Custodian: `#/requests` and `#/loans`: checkout and return confirmations; initial focus inside dialog, `Tab`/`Shift+Tab` trapped, background inert, `Escape` closes and returns focus to trigger. |
| Custodian: `#/inventory/assets` (`/new`, `/<id>/edit`) and `#/inventory/models` (`/new`, `/<id>/edit`); labels, validation messages, drafts and actions fit without clipping or overflow. |
| Both roles: `#/history`: inspect long names and expanded identifiers by keyboard; attribution and table/card relationships accessible via screen reader without page overflow. |
| Both roles: collapsed navigation `Menu`, `Tab` through links, `Escape` and link selection; `aria-expanded` announced, focus returns appropriately, direct-entry/role boundaries hold. |
| Custodian `#/reports`: keyboard access, visible focus, accessible summary/table labels, non-clipped values and refresh after confirmed writes. |
