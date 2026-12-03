# BorrowBase — UI design specification (Option E)

**Review draft** · Sprint 3 · 2 December 2026. Visual reference: `mockups/` and runnable prototype. This document supplements the System-Level SDS and feature contracts; it does not supersede approved FR/BR/AC/STS. The real repository was not accessed during this design-package task. Existing AC IDs, exact request/response shapes, constraints and supported deep links must be reconciled before approval.

## 1. Application shell

Horizontal desktop navigation, BorrowBase identity at left, current authenticated identity/role and logout at right. Active page indicator uses text and an underline; mobile collapses to a labeled keyboard-operable menu. Borrower: Equipment, My requests, My loans, History. Custodian: Equipment, Requests, Loans, Inventory, History, Reports. Hide Reports until F-10 is implemented and accepted for integration. Display only the relevant task view. Main page title and breadcrumbs orient the user; maintain focus and browser back/forward/reload behavior. Use current session identity, never a role selector in production. The prototype's role switch/reset are review controls only.

## 2. Shared design language

| Token | Value | Use |
|---|---|---|
| Primary | #4F46E5 | Primary actions, active navigation |
| Deep indigo | #312E81 | Strong emphasis |
| Indigo tint | #EEF0FF | Category icons, selected surfaces, information |
| Background | #F6F8FC | Page canvas |
| Surface | #FFFFFF | Forms, cards and tables |
| Ink | #172033 | Primary text |
| Secondary | #59667C | Secondary text and labels |
| Border | #E0E5EF | Separators and surfaces |
| Success | #166534 | Positive text, with label |
| Warning | #92400E | Pending/maintenance, with label |
| Error | #B42318 | Rejections, overdue, destructive action |

Use system sans-serif with optional existing Inter if available locally; do not require remote font downloads. Desktop title about 32px, mobile 26px; body 14px with 1.5 line height. Use 4/8px-based spacing, panels 12px radius, controls 8px radius, restrained shadows. Treat exact sizes as design targets, not a pixel-perfect test oracle. Maintain readable contrast and visible focus; verify actual contrast and keyboard use before acceptance. Buttons show text, icons support recognition and do not replace accessible names. Primary action is indigo filled, secondary neutral outline, destructive confirmation red. Busy controls disable duplicate submission while processing; do not use disabled style alone to communicate why actions are unavailable.

## 3. Screen conventions

See `screen-map.md` for role, feature and route mapping. Use real data, not the example counts or names in the mockups.

- Catalog: desktop 3-column card grid at wide widths; tablet 2 columns; mobile 1. Search by asset code/model name; exact category and availability AND filters, Apply and Clear. Use existing supported data source for categories; if complete category options are unavailable use a clearly labeled exact-text input instead of inventing an endpoint. Show individual asset code, model/category, serviceability and derived availability separately. Detail opens a real dedicated view and provides contextual request eligibility, rather than duplicating data below the full list. Pending requests do not reserve assets. No new asset metadata or images.
- Requests: compact list with asset identity, request date/status and permitted action. Borrower sees own records; custodian sees pending work and eligibility. Cancel own PENDING only; checkout selected request only; competitors remain pending. Preserve existing detail, filter and recovery behavior if required by the contract. Provide clear unavailable reason from authoritative data.
- Loans: active records, readable asset identity, dates and due/overdue; custodian can record return. Exactly 168 hours; strict overdue boundary; Bangkok display with authoritative timestamps. Return once, preserve serviceability and record receiving custodian. No renewal or fine controls.
- Inventory: separate Physical assets and Equipment models lists with Add/Edit routes, label required fields, group model selection/code/serviceability. Asset code immutable and non-reused. Reject retirement during active loan and reassignment after any history. Model name/category and optional description follow contract. The mock fixture has model IDs and history flags; actual asset DTO may not include equipmentModelId or history flag. Resolve from approved authoritative read data if possible; otherwise avoid guessing or presenting an editable selection as known. Existing backend rejects invalid transitions. Use existing validation bounds, not new mock limits. No delete action.
- History: returned-only rows, asset identity, checkout/due/return dates, late status, required actor attribution and existing identifiers available secondarily. Missing return actor renders Not recorded, not a fabricated name. Keep all contract-required fields accessible, including IDs omitted from the primary table; verify full field mapping.
- Reports: custodian-only F-10; display snapshot counts by approved category/serviceability and available, active and overdue totals; use approved response and server time. Counts of serviceability partition inventory, available assets and active-loaned assets are disjoint but need not exhaust inventory, overdue subset of active. Mock metrics are illustration only. No date filters, exports, trend charts or drill-down unless already approved.

## 4. Forms and interaction states

Visible labels above inputs; placeholders are examples, not labels. Mark required fields and place validation messages immediately below controls with accessible association. Read-only values have subtle gray styling. Preserve entered values on recoverable errors. Focus first invalid control where appropriate. Provide clear submit/cancel action and appropriate navigation, not mixed create and edit forms in the listing. Prevent silent draft loss and duplicate/uncertain mutations across route changes; keep pending and uncertain-write state in a stable owner or guard unsafe navigation. Reconcile uncertain writes before retry.

Define initial, loading, empty, no-results, submitting, success, warning, invalid, conflict, forbidden, not-found and safe server/network failure states. Use inline errors for field validation; persistent actionable error/retry for failed reads; concise dismissible success notices (about 5–6 seconds if nonessential, never the only record of successful operation). No stale message when a different task begins. Do not expose internal details or sensitive data in errors. Dialogs have accessible title, focus trapping, cancel, Escape where safe, return focus to trigger or logical next target. Use semantic labels and non-color status indicators. Avoid arbitrary confirmation steps for reversible actions.

## 5. Responsive design

Existing NFR-06: critical workflows at 360px and 1280px, keyboard operation, labels, visible focus, no unintended horizontal page overflow or clipped primary actions and clear states. Supplement with 768px tablet. The sample uses a mobile navigation collapse at 850px, single-column forms at 560px, and list rows with labeled fields on smaller screens. Production may adjust breakpoints to suit actual content, but must remain readable and keyboard/screen-reader usable. Ensure responsive tables preserve semantic relationships; no data lost to hidden columns. Long valid values and error messages must wrap; any intentionally scrollable table must not cause page overflow and must remain operable.

## 6. Regression and integration constraints

Keep AuthProvider above task views; preserve API client, exact-origin/session/CSRF behavior, backend permissions and existing test assertions. Centralize hash routing, legacy compatibility, route guards, stable mutation ownership and read invalidation. On confirmed writes and task re-entry revalidate affected catalog, requests, loans, history and inventory; reject stale responses and retain uncertainty safeguards. Fix inventory initialization before exposing dependent actions. Do not move domain rules or reporting calculations into the browser. Scope CSS and avoid global form overrides; review Bootstrap CSS compatibility and class collision risks if adopted. Do not copy demo fixtures, localStorage identity, simulated authorization or mutation code into production.

## 7. Proposed UI verification targets

These are proposed UI design targets; map to existing AC/STS IDs and approved new criteria before implementation rather than silently rewriting requirements. See `ui-verification-plan.md`.

| Target | Observable behavior |
|---|---|
| UI-NAV | Each permitted navbar destination opens one independent view; active indication, legacy links, reload and history navigation work |
| UI-CAT | Filters align deliberately at desktop, stack at mobile, keyboard-operable; detail is reachable and request action follows eligibility |
| UI-INV | Create/edit pages separate from lists, reference data loaded before dependent actions; errors preserve values |
| UI-STATE | Confirmed mutations refresh affected views; no stale results or lost uncertain outcomes |
| UI-FEEDBACK | Meaningful feedback for normal, empty, busy, validation, error, forbidden and conflict states; no obsolete controls |
| UI-RESP | Existing NFR-06 widths and keyboard/overflow targets met; supplement tablet screenshot |
| UI-REPORT | F-10 renders only approved authoritative metrics and error/empty states |

No implementation or real-app acceptance is implied by this review draft or its screenshots.
