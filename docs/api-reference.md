# API and wire protocol reference (`v2.2.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

All API endpoints are served under `/api/*` (or `/<base>/api/*` when `PAZZLE_BASE_PATH` is set) with `Cache-Control: no-store`, strict CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and per-IP sliding-window rate limiting (`429 Too Many Requests` + `Retry-After`). Request bodies are JSON and capped at 64 KB (`413 PAYLOAD_TOO_LARGE`).

Every state-changing endpoint (`POST`, `DELETE`) requires a matching CSRF cookie and `X-CSRF-Token` header, compared in constant time.

## Base path, cookies and redirects

| Setting | Session cookie | CSRF cookie | Cookie path |
|---|---|---|---|
| Default | `pazzle_session` | `pazzle_csrf` | `/`, or `/<base>/` with a base path |
| `PAZZLE_SECURE_COOKIES=1`, no base path | `__Host-pazzle_session` | `__Host-pazzle_csrf` | `/` |
| `PAZZLE_SECURE_COOKIES=1` and `PAZZLE_BASE_PATH=<base>` | `__Secure-pazzle_session` | `__Secure-pazzle_csrf` | `/<base>/` |

All cookies are `SameSite=Strict`; the session cookie is `HttpOnly`; secure mode adds `Secure`. `__Host-` cookies must use `Path=/`, which is why a mounted app uses `__Secure-` scoped to its own prefix.

`PAZZLE_BASE_PATH` takes one lowercase segment (letters, digits, `-`, `_`). With a base path, `GET /<base>` returns `308` to `/<base>/` (query string kept), and any path outside `/<base>/` returns `404 NOT_FOUND`. `GET /docs` (or `/<base>/docs`) returns `308` to the trailing-slash form, so the guide's relative asset links resolve.

## The sequence object

Every endpoint that takes a sequence (`/api/analyze`, `/api/enroll`, `/api/verify`, and `currentSequence` / `newSequence` on `/api/account/rotate`) uses the same object. The `protocol` field selects the move shape. It sits inside the sequence object, not at the top level of the request.

| Field | Type | Protocol 1 | Protocol 2 |
|---|---|---|---|
| `protocol` | `1`, `2`, missing or `null` | `1`, missing or `null` (older clients) | `2` |
| `sceneId` | integer | 0..5 (shape world) | 0..9 (palace) |
| `useCadence` | boolean | rhythm on or off | rhythm on or off |
| `durationMs` | number | 0..10,000, first move to last | 0..10,000, first move to last |
| `moves` | array of 6..16 | `{ node, verb, sector, harmonic, cadence? }` | `{ locus, item, action, view, tint, cadence? }` |

Move field ranges:

| Protocol 1 field | Range | Protocol 2 field | Range | Meaning |
|---|---|---|---|---|
| `node` | 0..23 | `locus` | 0..23 | Landmark / station on the numbered walk |
| — | — | `item` | 0..23 | Thing from the palace |
| `verb` | 0..5 | `action` | 0..5 | Gesture / action (Stand, Spin, Hop, Topple, Grow, Float) |
| `sector` | 0..7 | `view` | 0..7 | Camera vantage: 4 compass quadrants × 2 heights |
| `harmonic` | 0..3 | `tint` | 0..3 | Harmonic / tint (Gold, Rose, Sea, Leaf) |
| `cadence` | 0..2, optional | `cadence` | 0..2, optional | Rhythm bucket since the previous move; defaults to 0 and is ignored for move 0 or when `useCadence` is false |

Protocol 2 example:

```json
{
  "protocol": 2,
  "sceneId": 1,
  "useCadence": false,
  "durationMs": 7400,
  "moves": [
    { "locus": 2, "item": 4, "action": 0, "view": 0, "tint": 0 },
    { "locus": 9, "item": 11, "action": 1, "view": 0, "tint": 0 }
  ]
}
```

(Only two moves are shown; a real journey needs 6 to 16.)

Validation runs in this order and stops at the first problem:

| Status | Code | When |
|---|---|---|
| 400 | `INVALID_SEQUENCE` | The sequence is missing or not an object, or the WASM core rejects it |
| 400 | `INVALID_PROTOCOL` | `protocol` is present and is not `1` or `2` (for example `3`, `"2"` or `0`) |
| 400 | `INVALID_SCENE` | `sceneId` is not an integer in 0..5 (protocol 1) or 0..9 (protocol 2) |
| 400 | `INVALID_CADENCE_FLAG` | `useCadence` is not a boolean |
| 400 | `DURATION_EXCEEDED` | `durationMs` is not a finite number in 0..10,000 |
| 400 | `INVALID_MOVE_COUNT` | `moves` is not an array of 6 to 16 entries |
| 400 | `INVALID_MOVE` | A move is not an object |
| 400 | `INVALID_MOVE_BOUNDS` | A move field is missing, not an integer or out of range for its protocol |

An account stores the protocol it enrolled with. Signing in with the other protocol is not reported as a protocol error: the canonical bytes differ, the Argon2id check fails, and the response is the same `401 AUTH_FAILED` (or `429 ACCOUNT_LOCKED`) as any wrong sequence, with the failure counted. The server never reveals an account's protocol or scene.

## Canonical bytes

The commitment is `SHA-256("PAZZLE-COMMIT-V1" || tenant || user || canonical)`, then HMAC-SHA256 with the server pepper, then Argon2id. The canonical bytes are:

```text
Protocol 1                              Protocol 2
byte 0     0x01                         byte 0     0x02
byte 1     scene (0..5)                 byte 1     scene (0..9)
byte 2     flags (bit 0 = rhythm on)    byte 2     flags (bit 0 = rhythm on)
byte 3     move count k (6..16)         byte 3     move count k (6..16)
k x 5      node, verb, sector,          k x 6      locus, item, action,
           harmonic, cadence                       view, tint, cadence
```

Cadence is written as 0 for move 0 and whenever rhythm is off, so timing jitter cannot cause a false rejection.

## Endpoints

### `GET /api/health`

Returns service health, the SemVer app version, the loaded WASM core version, the states per move for each protocol, the supported protocols and the enrolled account count.

```json
{
  "status": "ok",
  "version": "2.2.0",
  "wasmCoreVersion": "2.2.0",
  "statesPerMove": 4608,
  "palaceStatesPerMove": 110592,
  "protocols": [1, 2],
  "generator": true,
  "accountsEnrolled": 1
}
```

`statesPerMove` is the protocol 1 value (kept for older clients); `palaceStatesPerMove` is the protocol 2 value. Both are read from the WASM at request time. `generator` is `true` when the password generator is enabled; the Cloudflare Pages runtime also includes `runtime` (`"cloudflare-pages-d1"`), `signInKdf` (`"pbkdf2-sha256-100000"`), and `generatorKdf` (`"client-argon2id-65536-3-1"`).

### `GET /api/csrf`

Issues a 256-bit random CSRF cookie and returns `{ "csrfToken": "<64-hex>" }`.

### `GET /api/policies`

Returns the lockout and minimum entropy policies (`enterprise`, `strict`, `interactive`).

### `POST /api/analyze`

Scores a candidate sequence of either protocol in `pazzle_core.wasm` without storing anything. Request: `{ tenantId, username, lockoutProfile, sequence }`. Returns `{ evaluation, meetsPolicy, minRequiredBits, maxAttempts100y }`. `evaluation` holds the WASM report without the commitment and canonical bytes: `protocol`, `moveCount`, `statesPerMove`, `combinatorialBits`, `effectiveMinBits`, `spaceLog10`, `effectiveSpaceLog10`, password equivalents (`equivAscii95Len`, `equivAlnum62Len`, `equivLower36Len`, `equivPin10Len`), unique counts (`uniqueNodes`, `uniqueVerbs`, `uniqueSectors`, `uniqueHarmonics`, and `uniqueItems` for protocol 2; for protocol 2 the first four count stations, actions, views and tints), `onlineBreachProb100y`, `offlineCrackYearsLog10` and `strengthTier`.

### `POST /api/enroll`

Creates an account with a peppered Argon2id verifier (`64 MiB`, `3 passes`) and AES-256-GCM encrypted metadata, stores the sequence's protocol, and returns `201 Created` with an `HttpOnly; SameSite=Strict` session cookie and a rotated CSRF token.

```json
{
  "tenantId": "acme-corp",
  "username": "alice.chen",
  "displayName": "Alice Chen",
  "lockoutProfile": "enterprise",
  "sequence": { "protocol": 2, "sceneId": 0, "useCadence": false, "durationMs": 6800, "moves": [] }
}
```

(`moves` must hold 6 to 16 moves as described above.)

**Errors:** the validation errors above, `400 INVALID_TENANT`, `400 INVALID_USERNAME`, `400 INVALID_DISPLAY_NAME`, `400 INVALID_POLICY`, `403 CSRF_INVALID`, `409 ACCOUNT_EXISTS`, and `422 WEAK_SEQUENCE` when the effective entropy is below the policy minimum. The `WEAK_SEQUENCE` message is protocol-specific; for protocol 2 it suggests visiting stations off the numbered walk, using different things, and varying actions, views or tints.

### `POST /api/challenge`

Issues a single-use 256-bit `challengeNonce` (60-second TTL) and returns the current lockout state, applying the quiet-window auto-reset if due. Never reveals the account's scene or protocol, and returns a default-shaped response for unknown accounts.

### `POST /api/verify`

Consumes the `challengeNonce`, checks lockout state, canonicalizes the submitted sequence in `pazzle_core.wasm`, and verifies the Argon2id hash in constant time.

- **Success (`200 OK`):** resets the lockout counter that applied to this browser to `0`, records `AUTH_SUCCESS`, sets the session cookie and a `pazzle_device_*` trust cookie.
- **Trusted browsers:** a request with a valid trust cookie uses that browser's own lockout counter here and in `/api/challenge`. Requests without one share the account's counter. `/api/generator/evaluate` and `/api/generator/confirm` work the same way with a separate trust cookie, set when `/confirm` succeeds.
- **Mismatch (`401 AUTH_FAILED` or `429 ACCOUNT_LOCKED`):** increments `failedAttempts`, computes the backoff delay in WASM, persists `lockedUntilMs`, and returns `{ error, message, details: { failedAttempts, remainingMs, lockedUntilMs, nextFailureDelayMs, autoResetAtMs } }`. A missing account runs a dummy Argon2id pass so timing does not reveal whether it exists.
- **Other errors:** `400 INVALID_CHALLENGE` (malformed nonce), `401 CHALLENGE_EXPIRED` (expired or already used).

### `GET /api/session`

Returns `{ authenticated, account, auditEvents }` for the active session cookie, with a masked username. `account.protocol` is `1` or `2`.

### `POST /api/account/rotate`

The signed-in user proves the current sequence (`currentSequence`) and replaces it with `newSequence`, which must meet the policy minimum. The two may use different protocols, so rotation can move an account from a shape-world sequence to a palace journey or back. Errors include `401 UNAUTHENTICATED` and `401 CURRENT_SEQUENCE_INVALID`.

### `POST /api/account/policy`

The signed-in user changes the lockout policy (`enterprise`, `strict` or `interactive`).

### `POST /api/logout`

Revokes all active sessions for the user and clears the session cookie.

### `DELETE /api/account`

Revokes all sessions, logs `ACCOUNT_DELETED` and removes the account row. Needs a session created by a journey in the last 2 minutes, otherwise `403 REAUTH_REQUIRED`.

## WASM exports

| Export | Protocol | Purpose |
|---|---|---|
| `pazzle_version_packed` | both | `0x00020200` for 2.2.0 (`0x00020100` in 2.1.0) |
| `pazzle_states_per_move`, `pazzle_combinatorial_bits(k, cadence)` | 1 | 4,608 and the protocol 1 ceiling |
| `pazzle_palace_states_per_move`, `pazzle_palace_combinatorial_bits(k, cadence)` | 2 | 110,592 and the protocol 2 ceiling |
| `pazzle_eval_payload` | 1 | Validate, canonicalize, commit and score a protocol 1 payload |
| `pazzle_eval_palace_payload` | 2 | The same for a protocol 2 payload |
| `pazzle_quantize_sector`, `pazzle_quantize_cadence` | both | Camera sector and rhythm buckets |
| `pazzle_lockout_delay_ms`, `pazzle_max_attempts` | both | Lockout schedule and the burst-and-reset attempt bound |
| `pazzle_input_clear`, `pazzle_input_push`, `pazzle_output_len`, `pazzle_output_byte` | both | Byte-buffer ABI with no pointers |

The TypeScript wrapper is `src/wasm/loader.ts`: `statesPerMove(protocol)`, `combinatorialBits(k, useCadence, protocol)` and `evaluateSequence({ protocol: 2, ... })`.

## Password generator endpoints (`v2.1.0`)

All `POST` endpoints require the double-submit CSRF cookie and `X-CSRF-Token` header. Unlike the auth routes (which default an omitted `tenantId` to `"default-org"`), `/api/generator/evaluate` and `/api/generator/confirm` require `tenantId` to be supplied explicitly (an omitted value is normalized to `""` and will not match an account under `"default-org"`).

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/generator/status` | Session | Returns generator status (`none`, `pending`, `active`), `totpEnabled`, `userSeedHex`, `seedMarker`, `kdf`, `recoveryCodesRemaining`, and separate `lockout` state |
| `POST` | `/api/generator/setup` | Session + CSRF | Body `{ "enableTotp": boolean }`. Creates `user_seed`, encrypted `oprf_seed`, and optionally a TOTP secret (`otpauthUri`, `totpSecretBase32`) plus 8 one-time recovery codes. State starts as `pending`. Returns `409 GENERATOR_ACTIVE` if a generator is already active; turn it off first |
| `POST` | `/api/generator/evaluate` | CSRF | Body `{ "tenantId", "username", "blindedElementHex", "totpCode?" }`. Enforces rate limit, lockout, and (when enabled) server-side TOTP or recovery code before returning `{ "attemptId", "evaluatedElementHex", "userSeedHex", "seedMarker", "kdf" }`. Returns deterministic decoys for unknown or unconfigured accounts |
| `POST` | `/api/generator/confirm` | CSRF | Body `{ "tenantId", "username", "attemptId", "verifierHex" }`. Consumes `attemptId`. In setup mode (owning session required), activates the generator. In active mode, resets the lockout counter on match or retains the failure on mismatch |
| `GET` | `/api/generator/export` | Session | Returns non-secret JSON settings bundle (`userSeedHex`, `seedMarker`, `kdf`, recovery note); omits journey, TOTP secret, and `oprf_seed` |
| `POST` | `/api/generator/disable` | Session + CSRF | Deletes generator configuration, pending attempts, and recovery codes. Turning off an active generator needs a session created by a journey in the last 2 minutes, otherwise `403 REAUTH_REQUIRED`; call `/api/challenge` and `/api/verify` again, then retry |

### WASM generator exports (`v2.1.0`, `0x00020100`)

All generator exports reuse the zero-pointer `WASM_IN` / `WASM_OUT` buffers, wipe `WASM_IN` immediately after execution, and expose `pazzle_output_clear` for caller wiping: `pazzle_gen_oprf_blind`, `pazzle_gen_oprf_evaluate`, `pazzle_gen_oprf_finalize`, `pazzle_gen_argon2id`, `pazzle_gen_derive`, `pazzle_gen_seed_marker`, `pazzle_gen_qr`, and `pazzle_gen_birthday_log10`.
