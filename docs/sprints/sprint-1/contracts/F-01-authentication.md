# F-01 — Authentication and server-side access

This contract defines the implemented feature behavior. Actual test mappings, results and versions are maintained in [traceability](../../../traceability.md) and the [per-AC inventory](../../sprint-3/evidence/wp08-per-ac-inventory.md).

## Traceability and boundary

Requirements: FR-01, BR-06, NFR-01, NFR-02; supports F-03 and F-04. Dependencies: Member 2's SYS-01 User/Session migration and seed; shared API/session agreement. Member 6 owns authentication backend/frontend, access middleware and tests. Member 2 consumes the middleware for catalog/checkout. No registration, password reset, role editing, SSO, refresh tokens or account administration UI.

## Design and tradeoffs

Use database-backed opaque sessions, not browser-stored bearer tokens. Immediate logout/revocation and persistent sessions across app restarts are straightforward; the cost is a session lookup per protected request. Load current User role/isActive from DB so revoked access is not cached in a cookie. Argon2id parameters are specified in `backend/src/modules/auth/credentials.ts`; hashing slows guessing but adds CPU cost, so bound login attempts and measure login separately from read latency.

Eight-hour absolute lifetime and same-origin HttpOnly cookie are implemented and described in the System-Level SDS and local SRS D-11. PostgreSQL Session is a support entity, not a sixth domain feature. Browser navigation/hidden controls improve usability but do not authorize access.

## Workflow and data interface

1. Browser opens login; backend checks exact configured Origin on login mutations.
2. Validate JSON, normalize email with trim/lowercase, verify password without trimming it. Unknown/inactive account and wrong password return the same invalid-credentials response; perform dummy hash verification for nonexistent users.
3. Generate 32 cryptographically random bytes encoded base64url. Store SHA-256 token hash, userId, createdAt, expiresAt, revokedAt=null in Session. Revoke an existing valid presented session as part of login success.
4. Set `cpe_session` cookie: HttpOnly, SameSite=Lax, Path=/, no Domain, Secure under deployed HTTPS, expiry matching server absolute expiry. Never include session token in JSON, localStorage or logs.
5. Authentication hashes the cookie token, resolves an unexpired/unrevoked Session and active User. Expiry is `now >= expiresAt`. Populate request context `{userId, role, sessionId}` only from backend data.
6. Logout revokes only the current session, clears cookie with matching attributes and returns 204. Replaying the old token returns 401. Other sessions remain valid. Database errors return safe 500/503, never successful authentication.

SYS-01 owns actual migrations. Required fields: User id, normalizedEmail UNIQUE, displayName, passwordHash, role, isActive; Session id, tokenHash UNIQUE, userId FK, createdAt, expiresAt, revokedAt?. Session expiry must exceed creation. Test helpers inject time without production-only bypass routes. Dependency versions are recorded in the shared lockfile and the Node runtime requirement in `package.json`.

Implemented CSRF mechanism: bind a CSRF value to session via HMAC-SHA256 of tokenHash using backend-only `CSRF_SECRET` (at least 32 random bytes). Return CSRF value in authenticated session JSON, retain in browser memory, send as `X-CSRF-Token` on protected mutations. Check constant-time equality and exact allowed Origin. This adds one secret and header handling but avoids an extra session column. Login requires Origin + JSON; no CSRF required before a session exists. Reject missing/invalid Origin or CSRF with 403 and zero mutation. No wildcard credentialed CORS. F-04 checkout uses these shared guards.

## API contract

All paths start `/api/v1`; responses never expose passwordHash, tokenHash or session token. Identity shape: `{id, displayName, role}`. Error shape: `{error:{code,message,fieldErrors?,requestId}}`.

| Method/path | Input / permission | Success | Failure |
|---|---|---|---|
| POST `/auth/login` | Public; `{email,password}`, exact Origin, JSON | 200 `{data:{user:{id,displayName,role},csrfToken}}` + cookie | 400 invalid body; 401 INVALID_CREDENTIALS; 403 ORIGIN_FORBIDDEN; 429 TOO_MANY_ATTEMPTS |
| GET `/auth/me` | Valid session | 200 same JSON as login, no new session | 401 UNAUTHENTICATED |
| POST `/auth/logout` | Valid session + Origin/CSRF; empty JSON object | 204, cookie cleared, session revoked | 401 invalid session; 403 invalid Origin/CSRF; 400 unexpected body fields |

Implemented validation: email string 3–254 characters, valid basic email format; password string 1–128 characters; reject unknown fields, arrays, null, non-JSON and malformed JSON with safe 4xx (415 for unsupported content type). No password complexity requirement at login. Request bodies limited to 16 KiB. Authentication responses use `Cache-Control: no-store`.

Implementation refinement: use a single bucket per normalized identifier plus client IP, 10 failed attempts in a fixed 15-minute window. Attempt 11 returns 429 with Retry-After until that window expires; successful login clears that bucket. This simple local-process limit resets on restart and does not prevent distributed credential attacks or provide an independent per-IP quota. Reconsider a shared limiter before cloud scaling; do not claim production-grade protection. Cap local buckets and expire stale entries so arbitrary identifiers cannot grow memory without bound. Missing/invalid bodies are rejected before credential attempts. Never log credential bodies.

Protected-route ordering: request ID → authentication → role → Origin/CSRF for mutations → body parsing/validation → service; errors reach the safe error handler. Thus anonymous protected calls return 401 before mutation Origin checks. Public login separately checks Origin and JSON before verifying credentials. Wrong role returns 403 before record lookup; inaccessible owner detail uses 404. Reject client identity/role fields. Owner filters belong in DB queries for lists/details, not just middleware.

## UI contract

The F-01 UI is BorrowBase-branded and uses shared tokens: Primary Indigo `#4F46E5`, Sky Blue `#87CEFA`, Slate `#475569`, and Off-White `#F8FAFC`. The header identifies BorrowBase and the KMUTT Computer Engineering demo context; F-02 catalog and F-03/F-04 role-specific workspaces are now integrated in the authenticated shell; their behavior belongs to their own contracts. Login has labeled email/password fields, password masked, submit pending state and inline required/format errors. Enter submits once; disable submission while pending. Server invalid-login message is generic; network failure offers retry without claiming success. Never persist password; clear on success. After `/auth/me` bootstrap, show the authenticated user's Borrower or Custodian identity without rendering protected content during bootstrap.

401 clears identity/CSRF and returns to login; never retry mutations automatically. 403 shows an access-denied state. Logout clears UI identity on confirmed success; network failure reports logout not confirmed with retry, and does not claim the server session is revoked. Login has explicit loading, invalid-credential, backend-error and authenticated states. The layout remains usable at 360px, tablet widths and 1280px without horizontal overflow; controls have visible focus, readable labels, keyboard operation, and contrast suitable for review. The green TokTickIT visual direction is not used.

## Acceptance criteria

| AC ID | Observable outcome | Planned tests |
|---|---|---|
| AC-F01-01 | Active seeded Borrower/Custodian can log in, obtain role/current identity, and use protected retrieval without exposing credentials. | TEST-F01-01; TEST-F01-PG-01 |
| AC-F01-02 | Wrong password, nonexistent email and inactive user return identical 401 error schema and create no valid Session. | TEST-F01-02; TEST-F01-PG-04 |
| AC-F01-03 | Missing, malformed, expired, revoked tokens and newly inactive User cannot access protected data; expiry equality rejects. | TEST-F01-03; TEST-F01-PG-05 |
| AC-F01-04 | Logout revokes the current session, clears cookie; token replay fails while a separate session remains valid. | TEST-F01-04; TEST-F01-PG-03 |
| AC-F01-05 | Backend role guard rejects Borrower Custodian operations; ownership queries do not expose another Borrower's records. | TEST-F01-05; TEST-F01-PG-02; TEST-F03-03/04 |
| AC-F01-06 | Stored hashes/parameters and cookie/cache settings meet the contract; responses/logs contain no secrets. | TEST-F01-06 |
| AC-F01-07 | Invalid body/Origin/CSRF cannot mutate state; valid session CSRF survives browser bootstrap and permits intended operation. | TEST-F01-07; TEST-F01-PG-05 |
| AC-F01-08 | Login limit rejects attempt 11 within window with 429; permitted use resumes after window; no fake successful login. | TEST-F01-08 |
| AC-F01-09 | BorrowBase login/bootstrap/logout/error states use the selected palette, remain understandable and usable by keyboard at 360px, tablet widths and 1280px without horizontal overflow. | TEST-F01-09; responsive/accessibility review |

## Software Test Specification

Use synthetic active Borrower and Custodian identities, an inactive identity and controlled sessions. API tests use a test-double store unless PostgreSQL is specified. The table defines verification targets. The per-AC inventory and traceability record actual execution.

| Test ID | Setup and action | Expected result |
|---|---|---|
| TEST-F01-01 / PG-01 | Sign in as each role, then use the issued cookie for `GET /auth/me`. Use the PostgreSQL store for PG-01. | 200 with safe identity and session-bound CSRF. PostgreSQL stores the session hash and permits later retrieval. |
| TEST-F01-02 / PG-04 | Try wrong passwords, an unknown email and an inactive account. Compare responses and newly created sessions. | Identical 401 error shape without a new valid session. |
| TEST-F01-03 / PG-05 | Try missing, malformed, expired and revoked sessions and a newly inactive identity. Include expiry equality. Exercise invalid Origin/CSRF on protected mutations in PG-05. | Invalid authentication returns 401. Valid sessions with invalid mutation Origin/CSRF return 403 without writing. |
| TEST-F01-04 / PG-03 | Create two valid sessions, log out one, then replay both credentials. | 204 and cleared cookie. The revoked token gets 401 and the other session remains valid. |
| TEST-F01-05 / PG-02 | Use a Borrower and Custodian at a protected role boundary. Reuse TEST-F03-03/04 for ownership. | The persisted role controls access. Borrower access to the Custodian operation is 403 and foreign Borrower records stay concealed. |
| TEST-F01-06 | Inspect produced credential hashes, session/cookie settings and safe response fields. Exercise an authentication failure. | Argon2id and opaque hashed sessions, approved cookie/cache settings and no credential disclosure. |
| TEST-F01-07 | Submit malformed bodies, wrong Origin and missing/mismatched CSRF. Bootstrap a valid session and retry with its correct token. | Invalid attempts return safe 4xx without mutation. The valid authenticated operation succeeds. |
| TEST-F01-08 | Use a controlled clock to submit eleven failed logins in one bucket, then move past the fixed window. | Attempt eleven returns 429 and normal credential processing resumes after expiry. |
| TEST-F01-09 | Exercise login, identity bootstrap and logout states. Review keyboard operation, labels, focus and layout at the NFR-06 widths. | No protected content before bootstrap. Required and invalid inputs are clear, pending submit is guarded, and failure provides recovery. |

Real PostgreSQL verification in `backend/tests/auth.postgres.test.ts` covers seeded login, persisted sessions, `/auth/me`, logout revocation, inactive credentials, expiry, revoked sessions, role enforcement, Origin, and CSRF. The existing API tests remain memory-backed and the UI tests remain mocked-API tests; neither establishes full browser E2E behavior.

## Definition of Done

- The F-01 backend uses the shared generated Prisma client and `PrismaAuthStore`; no production authentication path uses `MemoryAuthStore`.
- Seeded Borrower and Custodian authentication, session persistence/revocation, expiry, inactive-user rejection, role enforcement, Origin, and CSRF behavior pass against an isolated PostgreSQL database.
- Existing unit, memory-backed API, UI, typecheck, and build suites remain green.
- BorrowBase branding, responsive behavior, keyboard access, visible focus, labels, and error/loading states remain covered by the UI contract and tests.
- F-01 owns authentication only; integrated F-02/F-03/F-04 domain behavior remains owned by those feature modules.
- Record reviewed integration and release evidence in traceability and acceptance records.
