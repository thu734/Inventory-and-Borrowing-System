# Proposed screen and navigation map

Each top-level link activates one task view, not an anchor that scrolls to an unrelated section of a combined workspace. Preserve supported legacy hash URLs through compatibility handling. Route labels below are proposed, not verified existing routes. Shared authentication lives above task views.

| Role | Screen / route | Feature | Data and action |
|---|---|---|---|
| Both | `#/login` | F-01 | Real session login/logout; prototype has demo-only access |
| Both | `#/equipment` | F-02, F-08 | Assets, model name/category, code, serviceability, availability; exact AND filters |
| Both | `#/equipment/:id` | F-02, F-03 | Fetch existing asset detail; borrower can request eligible asset |
| Borrower | `#/my-requests` | F-03 + approved Lab 7 change | Own requests; cancel own PENDING request only |
| Borrower | `#/my-loans` | F-03, F-06 | Own active loans, due/overdue |
| Custodian | `#/requests` | F-04 | Pending queue, checkout only with valid eligibility; retain existing supported queue/detail/filter behavior |
| Custodian | `#/loans` | F-04–06 | Department active loans, record return once |
| Custodian | `#/inventory/assets` | F-07 | Individually tagged assets; separate model and asset lists |
| Custodian | `#/inventory/assets/new` / `:id/edit` | F-07 | Existing POST/PATCH form; immutable asset code; serviceability; reassignment constraints |
| Custodian | `#/inventory/models` | F-07 | Name/category/optional description |
| Custodian | `#/inventory/models/new` / `:id/edit` | F-07 | Existing model creation/editing |
| Both | `#/history` | F-09 | Own or department completed history; dates, late status and actor attribution |
| Custodian | `#/reports` | F-10 | Approved inventory snapshot, category/serviceability totals, available/active/overdue counts |

Checkout, return, cancellation and request submission use contextual confirmation dialogs in this proposal. Reuse existing approved confirmation requirements; do not require extra confirmations solely to match the mockup if they add friction. Keep legacy own-record detail routes and any contract-required detail retrieval. The prototype uses read-only list context for requests/loans rather than inventing detail endpoints.

Inventory create and edit are real separate routes in the prototype. Save success returns to the appropriate list; cancel returns without submitting. No product dashboard, profile management, image uploads, report exports, trend graphs or unapproved fields.
