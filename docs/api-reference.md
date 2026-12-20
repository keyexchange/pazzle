# API & Protocol Reference (`v1.1.0`)

**PROTOTYPE only.** Practice and local recall add no endpoints. A successful recall is not an authenticated session.

**Author:** Prof Ash (`ash@keyexchange.org`)

All API endpoints are served under `/api/*` with `Cache-Control: no-store`, strict CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and per-IP sliding-window rate limiting (`429 Too Many Requests` + `Retry-After`).

Every state-changing endpoint (`POST`, `DELETE`) requires a matching CSRF cookie (`pazzle_csrf` or `__Host-pazzle_csrf`) and `X-CSRF-Token` header verified in constant time.

## Endpoints

### `GET /api/health`

Returns live service health, SemVer version, loaded WASM core version, states per move, and enrolled account count.

The account count comes from the current database.

### `GET /api/csrf`

Issues a 256-bit cryptographically random CSRF cookie and returns `{ "csrfToken": "<64-hex>" }`.

### `GET /api/policies`

Returns the configured exponential backoff and minimum score policies (`enterprise`, `strict`, `interactive`).

### `POST /api/analyze`

Evaluates a candidate sequence in `pazzle_core.wasm` without storing anything. Returns model outputs including `meetsPolicy`. Fields named for entropy and probability are heuristic or illustrative, not empirical risk measurements.

### `POST /api/enroll`

Creates a new account with a peppered Argon2id verifier (`64 MiB`, `3 passes`) and AES-256-GCM encrypted metadata, returning `201 Created` plus `HttpOnly; SameSite=Strict` session cookie and rotated CSRF token.

**Request:** `tenantId`, `username`, optional `displayName`, `lockoutProfile` and `sequence`. A sequence contains the original numeric `sceneId`, `useCadence`, `durationMs` and 6–16 ordered `moves`. Each move encodes `node`, `verb`, `sector`, `harmonic` and `cadence`. The room is implicit in the node; names, stories and portraits are not sent.

**Error Codes:** `400 INVALID_*`, `403 CSRF_INVALID`, `409 ACCOUNT_EXISTS`, `422 WEAK_SEQUENCE`.

### `POST /api/challenge`

Issues a single-use 256-bit `challengeNonce` (60-second TTL) and returns current lockout state (applying quiet-window auto-reset if eligible). Never reveals the account's enrolled `sceneId`.

### `POST /api/verify`

Consumes the single-use `challengeNonce`, checks lockout state, canonicalizes the submitted 3D sequence in `pazzle_core.wasm`, and verifies the Argon2id hash in constant time.

- **Success (`200 OK`):** Resets lockout counters to `0`, records `AUTH_SUCCESS`, sets `HttpOnly` session cookie.
- **Mismatch (`401 Unauthorized` or `429 Too Many Requests`):** Increments `failedAttempts`, computes exponential backoff delay via WASM, persists `lockedUntilMs`, and returns `{ error, message, details: { failedAttempts, remainingMs, lockedUntilMs, nextFailureDelayMs, autoResetAtMs } }`.

### `GET /api/session`

Returns `{ authenticated, account, auditEvents }` for the active `HttpOnly` session cookie (with masked username).

### `POST /api/account/rotate`

Authenticated user verifies their current 3D sequence and replaces it with a new sequence meeting policy minimum score.

### `POST /api/account/policy`

Authenticated user updates their lockout policy (`enterprise`, `strict`, or `interactive`).

### `POST /api/logout`

Revokes all active sessions for the authenticated user and clears the session cookie.

### `DELETE /api/account`

Revokes all active sessions, logs `ACCOUNT_DELETED`, and removes the account row from SQLite.
