# BorrowBase production UI specification — Option E

Version 0.2 · Approved visual direction and navigation

This specification defines expected production UI behavior and supplements the [SRS](srs.md), [System SDS](system-sds.md), and feature contracts without changing their domain/API rules. See the [browser test plan](sprints/sprint-3/browser-test-plan.md) for executable acceptance scenarios. Approved visual references are in [Option E mockups](sprints/sprint-3/option-e/mockups/); prototype controls, records and test results are not production evidence.

## 1. Design system

Use the approved Option E composition: white horizontal header, compact page heading/breadcrumbs, neutral canvas, restrained bordered panels, readable operational lists and Indigo actions. Retain one task page at a time, with content-driven height; do not reproduce screenshot blank space or the demonstration footer. No desktop sidebar.

| Token | Value | Use |
|---|---|---|
| Primary | `#4F46E5` | Primary action, links, active navigation |
| Primary hover | `#3730A3` | Primary hover/pressed emphasis; existing BorrowBase token |
| Deep Indigo | `#312E81` | Strong emphasis |
| Indigo tint | `#EEF0FF` | Selected/information surfaces |
| Canvas | `#F6F8FC` | Option E page background |
| Surface | `#FFFFFF` | Panels/forms/tables |
| Ink | `#172033` | Main text |
| Secondary | `#59667C` | Supporting text |
| Border | `#E0E5EF` | Dividers and surface boundaries |
| Positive | `#166534` | Available/serviceable/success text |
| Warning | `#92400E` | Pending/maintenance text |
| Error | `#B42318` | Failure/overdue/destructive confirmation |

Primary Indigo is unchanged from SRS D-07. Canvas/neutral refinements are approved visual direction, not a semantic policy change. Sky Blue/Off-White remain existing brand accents where useful; no requirement forces every color onto every screen. No adoption of Issue #90's different primary purple.

- System sans-serif; use existing local Inter only if available. No required remote font, icon service or additional UI library.
- Body design target 14px/1.5; headings approximately 32px desktop and 26px mobile. Allow browser zoom; no fixed-height text containers.
- Spacing uses 4/8px increments. Panels approximately 12px radius; controls 8px; restrained shadow. Main content maximum about 1200px including gutters; 16px mobile gutters and approximately 24px desktop gutters. These are implementation targets subject to content/contrast review, not pixel-exact test thresholds.
- Shared controls target at least 44px height. Primary: Indigo filled; secondary: neutral outline; tertiary: text/quiet; destructive confirmation: red with action text. Disabled controls explain unavailable actions in nearby text, not color alone. Busy state includes action-specific text and `aria-busy` where useful.
- Reuse simple local SVG/category glyphs or a neutral equipment glyph. Category glyphs are decorative, `aria-hidden`; never imply an unsupported product field. No equipment photographs, location, serial number or richer Asset description.
- Status labels distinguish **serviceability** (Serviceable/Maintenance/Retired), **availability** (Available/Unavailable), **request state** (Pending/Fulfilled/Cancelled), **active-loan state** (Active/Overdue), and **historical lateness** (On time/Late). Never derive these from another badge's color.
- Editable controls: white surface/visible border. Read-only: subdued surface, selectable text. Invalid: message under the field, `aria-invalid` and `aria-describedby`. Focus: consistent visible outline with adequate contrast. Verify actual foreground/background contrast; token selection alone is not proof.

## 2. Application shell and route contract

`AuthProvider` stays above the shell/router. Bootstrap `/auth/me` before displaying private pages. Anonymous visitors see login, with a validated internal intended destination retained in memory/URL navigation state, never an external redirect. After login, honor a permitted destination; otherwise default to Equipment for both roles. Authenticated visit to `#/login` resolves to Equipment. No simulated identities or role switch.

Header: brand link to Equipment; role-specific main links; user's actual `displayName`, role and Sign out. Decorative avatar initials may be derived from that name, not fetched profile data. Active link uses text/underline plus `aria-current="page"`; Inventory remains active on its form routes. Nested detail/review routes retain their parent navigation selection.

| Role | Exact navigation |
|---|---|
| Borrower | Equipment · My Requests · My Loans · History |
| Custodian | Equipment · Requests · Loans · Inventory · History · Reports |

Reports is a Custodian-only navigation task at `#/reports`, backed by the existing F-10 API. Borrower direct entry is Forbidden and issues no report read.

Use real links and one centralized hash parser/route table. This is URL-based task navigation, not scrolling anchors. No additional router dependency is proposed. Validate route UUIDs, decode safely, and show a useful invalid-link/not-found state rather than request malformed API paths. Unknown routes produce Not found; valid routes for the other role produce Forbidden. Backend authorization remains mandatory regardless of the route guard.

| Canonical route | Role / mode | Legacy compatibility |
|---|---|---|
| `#/login` | Anonymous / sign in | Empty hash when anonymous |
| `#/equipment` | Both / catalog | Empty hash when authenticated |
| `#/equipment/:id` | Both / detail | New task view; existing Asset detail API |
| `#/equipment/:id/request` | Borrower / selected-Asset review and submit | `#request?assetId=<uuid>&...` maps here; ignore supplied display labels as authority |
| `#/my-requests`, `#/my-requests/:id` | Borrower / list, detail | `#requests`, `#requests/:id` always map to own-record routes, including when current role is Custodian (then Forbidden) |
| `#/my-loans`, `#/my-loans/:id` | Borrower / active list, detail | `#loans`, `#loans/:id` always map to own-record routes; do not reinterpret as department access |
| `#/requests`, `#/requests/:id` | Custodian / department list, request detail | New routes; existing queue/detail APIs |
| `#/loans`, `#/loans/:id` | Custodian / active list, detail and return | Detail selects the exact Loan UUID from the existing active collection; no new endpoint |
| `#/inventory/assets`, `#/inventory/models` | Custodian / separate lists (Issue #107) | Inventory link defaults to Assets |
| `#/inventory/assets/new`, `#/inventory/assets/:id/edit` | Custodian / dedicated form pages (Issue #107) | Existing writes |
| `#/inventory/models/new`, `#/inventory/models/:id/edit` | Custodian / dedicated form pages (Issue #107) | Existing Model collection and writes |
| `#/history` | Both / role-specific completed list | `#history` |
| `#/reports` | Custodian / summary | Existing read-only summary API |

Inventory now uses separate Assets and Models lists and dedicated create/edit routes. One mounted session-scoped workspace retains unsaved edit drafts by Asset or Model UUID across internal navigation.

Normalize legacy links using replace-history rather than adding a duplicate Back entry. Preserve supported Asset query selection on direct load after authentication. Use an explicit list link for breadcrumbs/Back-to-list so a direct-entry page never sends users outside the application. Browser Back/Forward still operates normally.

On task navigation, close mobile menu and move focus to the new main heading after commit; set document title `<page> · BorrowBase`. Skip-to-content focuses the main landmark without changing the route hash. Successful write routing and dialog closure use the focused status/next target rules in section 4 instead of stealing focus twice.

## 3. Screen specifications

API paths below use `/api/v1`. Fields are actual DTO fields, not sample mock values. Reuse safe envelopes/status conventions from the feature contracts. All screens inherit sections 4–5.

### S-01 Sign in, bootstrap and sign out

Reference: `desktop/06-login.png`, `mobile/06-login.png`. Single compact login panel; remove preview role buttons and prototype copy. Email/password are the only editable fields; visible labels, autocomplete username/current-password, required attributes, email max 254 and password max 128. POST `/auth/login`; GET `/auth/me`; POST `/auth/logout` with `{}` and session CSRF. Identity derives from returned session. Never persist a password or session token in browser storage. On invalid/recoverable login failure retain email and current form input without inventing account status; on success clear password. Busy controls suppress repeat submission. Logout failure retains authenticated state and actionable feedback; 401 permits safe signed-out recovery. FR-01; AC-F01-01–09.

### S-02 Equipment catalog

Reference: `desktop/01-equipment-catalog.png`, `mobile/01-equipment-catalog.png`. Labeled filter toolbar and responsive Asset cards, with code/model/category, serviceability and server `available` displayed separately. Three columns wide, two where space supports them, one on mobile. Reference data: GET `/assets`; query `q` <=120 trimmed characters, exact `category` <=80, `available=true|false`; filters combine AND. Category is an **exact-text input with helper text**, because Borrowers have no authoritative complete category-options endpoint. Do not silently derive a complete list from only filtered results or request Custodian Model data.

Apply filters submits a read; Clear resets all fields/applied query and focuses search. Distinguish untouched empty inventory from no matching results. Preserve draft and applied filters separately across task navigation/Back, scoped to session user; Clear is the explicit reset. Refresh Equipment remains an actionable read control. Each card links to detail; eligible Borrowers also get Request. Ineligible cards show a reason based only on known serviceability/availability; do not disclose a holder. A result count is `items.length`, not a new server-wide aggregate. FR-02/10; AC-F02-01–06; AC-F08-01–09.

### S-03 Equipment detail and request review

Reference: `desktop/02-equipment-detail.png`, `mobile/02-equipment-detail.png`. Dedicated detail panel plus contextual eligibility/action panel; stacked on mobile. GET `/assets/:id` freshly on entry. Show model name, code, category, serviceability and borrowing availability; no unsupported Model description or new metadata. Details remain meaningful through focused context and available next action, although the DTO fields overlap the list. A Custodian may navigate to Inventory; a Borrower may navigate to My Requests or begin selected-Asset request review.

Request review is one focused submit page reusing this context and the existing non-reservation explanation. Its only write field is `assetId`; POST `/borrow-requests` derives owner/server timestamps. There is no second confirmation after Submit request. After confirmed 201, retain the saved ID/status and offer/open own saved request detail. On 409 show the authoritative conflict and links to refresh Asset/My Requests. An unreadable success or interrupted response is uncertain, not failure proof. A URL's code/name/category is never authoritative. FR-02/03; AC-F02-01/04/05/06; AC-F03-01/02/08/09.

### S-04 My Requests and owned request detail

Reference: `desktop/03-my-requests.png`, `mobile/03-my-requests.png`. GET `/me/borrow-requests` and `/:id`. Primary list: equipment code/model, request time in Bangkok, state and permitted action; row/detail link preserves actual saved retrieval. Detail adds category, request ID and cancellation timestamp when present. No invented fulfillment timestamp in Borrower DTO. Preserve server ordering. Cancel only own PENDING; confirmation states history is retained, with Keep request and Confirm cancellation. POST `/:id/cancel` body `{}`; confirmed result refreshes list/detail and removes stale action. Foreign/missing detail is the same safe 404. No loan is created by cancellation. FR-03/04; AC-F03-03–16.

### S-05 My Loans and owned active detail

Reference: `desktop/04-my-loans.png`, `mobile/04-my-loans.png`. GET `/me/loans` and `/:id`. Primary list: code/model, checkout, due date, Active/Overdue; detail retains category, Loan/request/Asset IDs secondary. Reuse `LoanTiming`/Bangkok formatter and server `overdue`. Returned/foreign/missing owned detail has safe 404 with link to My Loans/History, without suggesting a foreign record exists. **No Return or renewal action for Borrowers.** FR-04/08; AC-F03-03/04/08; AC-F06-01–05/08/09.

### S-06 Custodian Requests and request detail

Reference: `desktop/07-custodian-requests.png`, `desktop/17-checkout-confirmation.png`, `mobile/07-custodian-requests.png`. GET `/custodian/borrow-requests` (default `status=PENDING`) and `/:id`. Retain Pending/All controls and all-state detail retrieval although the mock shows only Pending. Show code/model, Borrower display name, requested time, state, current availability/serviceability and checkout eligibility. Detail includes category, IDs, fulfillment/cancellation timestamps where supplied. No client borrower/Asset editing.

Checkout confirmation identifies the Asset code and Borrower, with the model shown on the request view. The backend sets the official due date 168 hours after checkout. POST `/:id/checkout` with `{}`. Confirmed 201 identifies request and Loan, refreshes affected reads, and offers Loans. Pending competitors remain pending; unavailable checkout has a visible explanation. FR-05/06; AC-F04-01–13; AC-F06-01/02.

### S-07 Custodian Loans and return

Reference: `desktop/08-active-loans.png`, `desktop/18-return-confirmation.png`, `mobile/08-active-loans.png`. GET `/custodian/loans`; `#/loans/:id` selects a matching active Loan from that collection and shows Active Loan not found when absent. Show equipment identity, Borrower, checkout/due/status and Record return. Keep Loan ID secondary for disambiguation. Confirmation names the code, model, Borrower and checkout time. POST `/custodian/loans/:loanId/return` with `{}`. Return preserves Asset serviceability. Confirmed 200 removes active record and refreshes catalog, inventory and history on re-entry; offer History with the returned Loan context. No frontend current-overdue recalculation or return-date input. FR-07/08; AC-F05-01–11; AC-F06-08/09.

### S-08 Inventory Assets list and create/edit pages

Reference: `desktop/09-inventory-assets.png`, `10-create-asset.png`, `11-edit-asset.png`; `mobile/09-inventory.png`, `10-create-asset.png`. Assets/Equipment Models are route tabs, not mixed forms. Assets list uses GET `/assets`: code/model/category/serviceability/availability plus Edit and retained retirement capability via edit. Add opens its own form; GET `/equipment-models` must succeed before dependent selection/submit is enabled. Failed/empty Model data gives retry or Create Model link, not a misleading empty selector.

Create requires Model UUID and immutable code (trimmed, 1–128 UTF-16 units), optional serviceability defaulting to SERVICEABLE; POST `/assets`. Edit selects the exact Asset UUID from a refreshed GET `/assets` collection and loads the Model collection; a missing UUID shows Record not found. Show current Model name/category as read-only context and a select defaulting to **Keep current Model**; send `equipmentModelId` only on explicit replacement. Do not guess a Model ID or disable reassignment based on a prototype-only history flag. Explain history restrictions; server 409 is authoritative. Never accept/send `assetCode` in PATCH `/assets/:id`. Serviceability uses exact three enums. Choosing RETIRED invokes the retained confirmation, rejects active-loan retirement, and keeps references. No delete or bulk action.

On success return to Assets with the saved code visible/status only if the submitting route is still current; completion after navigation retains success feedback and invalidates affected data without redirecting; cancel returns without a write after draft handling. Validation/conflict preserves values. FR-09; AC-F07-01/03–14; BR-01/02/09.

### S-09 Equipment Models list and create/edit pages

Reference: `desktop/12-equipment-models.png`, `13-create-model.png`, `14-edit-model.png`; `mobile/11-models.png`, `12-create-model.png`. GET `/equipment-models` (Custodian only), primary name/category/description/Edit. Direct edit refresh obtains the exact UUID from this collection; no new GET Model-detail endpoint. Missing item gives Not found; failed collection gives recoverable load error, never false 404.

Dedicated form: name 1–120, category 1–80 and description 1–1000 UTF-16 units after trimming. Description optional on creation: omit blank; server stores null. On edit send only changed fields; omitted values remain. **Existing description cannot be cleared**: blank/null is not accepted, despite the prototype permitting blank. Explain this beside textarea. Preserve unchanged legacy long values; do not truncate or resend them just to change another field. Empty PATCH gives No changes to save. POST/PATCH `/equipment-models[/id]`; 409 duplicate tuple handled without clearing fields. On confirmed save, return to Models only if the submitting route remains current; a completion after navigation still refreshes data and retains success feedback. FR-09; AC-F07-01/02/04/06/09–14.

### S-10 History (both roles)

Reference: `desktop/05-borrower-history.png`, `15-custodian-history.png`, `mobile/05-history.png`. Role determines GET `/me/loan-history` versus `/custodian/loan-history`; no owner selector or query filtering. Main rows: code/model/category, checkout/due/return in Bangkok, On time/Late, checkout/return Custodian names, plus Borrower only in Custodian view. Expand Record identifiers to expose Loan ID, request ID, Asset ID, actor IDs and Custodian-view Borrower ID; retain every contracted field with labels/selectable text. No new history endpoint or edit action. Null `returnedBy` displays exact existing fallback **Return Custodian not recorded**. Do not hide that historical Loan. Returned-only order is server return-time/id descending. Cancelled requests remain in My Requests, not Loan history. FR-11; AC-F09-01–06; BR-06/09.

### S-11 Reports

Reference: `desktop/16-reports.png`, `mobile/13-reports.png`, `14-navigation.png`. Custodian only; GET `/custodian/reports/inventory`. Four prominent read-only values (total Assets, available Assets, active Loans, overdue Loans) and category/serviceability summary tables reproduce the Option E hierarchy. Use `totalAssets`, `availableAssets`, `activeLoans`, `overdueLoans`, `byCategory[{category,count}]`, `byServiceability{SERVICEABLE,MAINTENANCE,RETIRED}`. Cards are display of those existing report values, not a dashboard/new metrics contract; record this presentation clarification in F-10 review.

Remove preview warning and simulated snapshot timestamp. The contract returns no snapshot timestamp: optional **Retrieved at ... Bangkok time** is a clearly labeled client receipt time, never server snapshot time. Do not calculate totals from separately fetched catalog/Loan lists. Empty response shows zeros and No categories; include all zero serviceability counts. Refresh retries a read. No date filter, export, trends or drill-down. FR-12; AC-F10-01–06; BR-11.

### S-12 Shared Forbidden, Not found and failure modes

Use the same shell, useful heading, concise safe explanation, and permitted Equipment/back-to-list action. A 401 triggers session revalidation and login recovery; 403 stays Forbidden; 404 stays Not found for owned/missing detail. Network/database failure is retryable and not misclassified as missing data. No raw SQL, stack, credentials or false success. NFR-01/08.

## 4. Interaction, state and synchronization contract

| State | Required response |
|---|---|
| Initial/loading | Named loading status; no false empty message or enabled data-dependent write. Retained stale data, if displayed during refresh, is explicitly updating and not used to enable new writes. |
| Empty/no-results | Distinct text and appropriate existing next action; no invented global count. |
| Validation | Local exact bounds and required labels; error association and focus first invalid field. Server remains authoritative. Preserve input. |
| Submitting | Synchronous in-flight guard before awaiting, disabled repeat action, named busy state. Read refresh must not clear in-flight/uncertain markers. |
| Confirmed success | Only after expected readable response (request/checkout 201, return/cancel/PATCH 200). Stable status/saved record plus optional dismissible toast, about 5.5 seconds; toast never sole proof. |
| Conflict | Keep draft or last confirmed record; explain safe server result and offer authoritative refresh/reconciliation. Never auto-repeat the mutation. |
| Uncertain write | Network interruption, 5xx or unreadable/incomplete 2xx: persistent notice, no claimed failure/success, no retry write until authoritative reconciliation. |
| Read failure | Persistent actionable safe error and explicit Retry; do not auto-repeat writes. |
| Forbidden/not-found | Follow S-12; conceal foreign owned records. |

State ownership: a small in-memory shell coordinator, scoped to authenticated user/session generation, holds pending/uncertain operations, submitted payload and affected entity keys until resolved. Task navigation must not erase it. Forms/draft filters survive same-session route changes. New confirmation closes safely on leaving its page before submission; no invisible modal may later submit. Pending operations are allowed to finish while another task is viewed; persistent operation status remains discoverable, and conflicting writes stay blocked. Defer logout while a write is pending with an explanation; after uncertainty, allow sign-out while warning that server outcome is not undone. Clear private in-memory state only on completed sign-out/identity change.

Hard reload cannot preserve in-flight memory: on next entry, fetch authoritative state before enabling writes. Never store passwords, cookies, CSRF or full response records in localStorage. A beforeunload prompt may protect unsaved/pending local state but must not claim cancellation. A successful collection read cannot always prove that an unreturned create never occurred; retain an uncertain notice and server uniqueness/conflict handling rather than offering automatic retry. On create reconciliation match the submitted immutable code/Model tuple/own request association, without fabricating a saved ID.

| Confirmed mutation | Invalidate session-scoped reads; refetch active affected views or fetch on next entry |
|---|---|
| Create/cancel request | Own requests/detail; Custodian queue/detail; do not imply reservation/availability change |
| Checkout | Catalog list/detail, own active Loans/requests, Custodian queue/Loans, inventory Assets, reports |
| Return | Catalog list/detail, own/Custodian active Loans, both histories, inventory Assets, reports; preserve request terminal states |
| Asset write | Catalog list/detail, inventory Assets, Custodian queue/Loans Asset projections, reports |
| Model write | Model collection, Asset/catalog views, requests/Loans/history metadata projections, reports categories |

Only same-client confirmed changes trigger local invalidation. Other browsers/users refresh via explicit reads or re-entry; no realtime subscription/polling requirement is introduced. Preserve each view's applied filters. Use monotonically increasing generation/version guards to discard late reads and old-session results; optional AbortController may cancel obsolete GETs, never imply cancellation of a sent write.

Dialogs: reuse one semantic local dialog wrapper for existing checkout, return, cancellation and retirement confirmations. Named title/description, initial focus on safe Cancel/Keep, focus trap, keyboard operation, Escape before submit, no dismissal during submit, focus returned to trigger or logical list/status target if row disappears. Opening/closing never sends a write. Do not add confirmations to ordinary saves. Forms retain drafts across internal navigation; Cancel/back with unsaved input asks discard or keep editing. Returning to a retained draft refetches reference state without overwriting the draft; conflicts require review.

## 5. Responsive and accessibility acceptance

NFR-06 widths remain **360px and 1280px**; **768px** supplements verification. Start with 850px collapsed-navigation and 560px stacked-form breakpoints from Option E, adjusting only to preserve readable real content. At 1280px all role links fit horizontally; at narrower widths use a labeled menu with `aria-expanded`/`aria-controls`, ordered real links, close on selection/Escape and return focus to toggle. Account name may wrap/collapse secondary text; sign-out stays reachable. No sidebar.

At 360px cards and fields stack, toolbar controls occupy usable width, primary actions remain reachable. At 768px use two catalog columns if content fits; forms may use two columns while description spans full width. At 1280px use three catalog columns and compact operational tables. Mobile tables may become labeled cards or retain semantic scroll containers: maintain actual field relationships, accessible names and all actions/data. CSS pseudo-labels alone must not be the only accessible field labels. No hidden required fields or document-level overflow; long valid text/IDs/errors wrap.

Keyboard: visible focus on every interactive control, logical Tab order, no focus hidden under header, one main h1/task, semantic labels/headings/table headers, status/alert announcements, text alongside status color. Verify screen-reader-accessible card/table labels and dialog semantics manually. Browser CSS/class tests do not prove usability. Inspect at browser zoom as a supplementary check without redefining NFR-06.

## 6. Observable UI acceptance criteria

| ID | Expected behavior |
|---|---|
| UI-01 | Navigation matches section 2, shows one task context at a time, separates Custodian Requests and Loans, and includes Reports only for Custodians. No preview or reset controls appear. |
| UI-02 | Canonical and supported legacy links, direct entry, reload, Back/Forward and skip-to-content preserve identity and never grant access to another role's task. |
| UI-03 | Labeled catalog filters apply the existing query semantics, remain usable at supported widths and retain their applied state when returning to the catalog. |
| UI-04 | Viewing an Asset loads its selected UUID, presents only supported fields and exposes only the permitted action. |
| UI-05 | Inventory reference-data loading, empty and failure states are explicit; an unavailable Model list cannot appear initialized for Asset creation. |
| UI-06 | Confirmed writes refresh dependent views without losing filters or allowing an older read to overwrite newer data. |
| UI-07 | Pending and uncertain operation state survives task navigation. Repeated actions do not send duplicate writes; uncertain writes are not retried automatically. |
| UI-08 | Borrowers see only their active Loans and cannot return them. A Custodian return moves the Loan from active records to history. |
| UI-09 | History presents all required fields and actors, including the defined fallback when return attribution is absent. |
| UI-10 | Forms provide labeled controls, visible validation, consistent states and preserve user-entered descriptions and drafts where navigation does not submit them. |
| UI-11 | At 360px and 1280px, primary actions remain visible and the page has no horizontal overflow. Keyboard navigation, focus, menus and dialogs remain usable; 768px supplements responsive checks. |
| UI-12 | Reports use only authoritative fields and represent empty, zero, failure and retry states without fabricated metrics or timestamps. |

Visual acceptance compares the relevant Option E reference at the same viewport and comparable content state. Review hierarchy, controls, density, navigation, forms, data readability, focus and visible states; adapt content to authoritative API data rather than copying mockup values. Pixel snapshots, if used, cover only stable representative states and do not replace behavioral or accessibility checks.
