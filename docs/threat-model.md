# Pazzle threat model (`v2.2.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

Pazzle is a local prototype. This model describes the controls in the code; it is not the result of an external security review.

## Trust boundaries

1. **Untrusted browser boundary:** All client HTTP payloads, headers, cookies and move sequences are untrusted. The entropy shown in the browser is feedback only; the server re-runs `pazzle_core.wasm` on every analysis, enrollment, verification and rotation request, including protocol and range validation.
2. **Persistence boundary (`pazzle.sqlite`):** Treated as readable in a backup-leak scenario. Raw sequences are never stored. Verifiers use Argon2id (`64 MiB`, `3 passes`) with unique 256-bit salts and a separate 256-bit HMAC server pepper (`PAZZLE_PEPPER_KEY`). Account metadata is encrypted with AES-256-GCM (`PAZZLE_ENC_KEY`). The `protocol` column is stored in clear; it says which move shape an account uses, not what the moves are.
3. **Browser DOM and session boundary:** Strict CSP (no inline scripts or `eval`), no unsafe DOM sinks (`innerHTML` is banned), `HttpOnly; SameSite=Strict` session cookies and constant-time double-submit CSRF tokens.

## STRIDE analysis and mitigations

| Threat category | Attack scenario | Mitigation | Status |
|---|---|---|---|
| Spoofing | Online brute-force guessing of a sequence or journey | Exponential backoff (`2 s` doubling to `24 h`) with quiet auto-reset caps an optimal attacker at `533,810` attempts in 100 years under Enterprise Standard; enrollment floor of 60 effective bits (78 for High Assurance) | `IMPLEMENTED` |
| Spoofing | Guessing popular journeys first (walk the numbered stations, favourite things, first palace) | The effective estimate discounts walk-order steps, same-zone steps and reused things, and enforces the policy floor. It does not model which things or stations are popular; see "Limits of the entropy model" | `IMPLEMENTED` (partial) |
| Spoofing | Replay of a captured `/api/verify` payload | 256-bit single-use challenge nonce with 60 s TTL, consumed atomically before verification | `IMPLEMENTED` |
| Spoofing | Account enumeration through timing, scene or protocol hints | `/api/challenge` never discloses the scene or protocol; `/api/verify` runs a dummy Argon2id pass for missing accounts; a wrong-protocol sign-in returns the same `401 AUTH_FAILED` as a wrong sequence | `IMPLEMENTED` |
| Spoofing | Protocol confusion or downgrade (send a protocol 1 sequence to a protocol 2 account, or the reverse) | The protocol is the first canonical byte, so the commitments cannot match; the attempt counts as a failure. Protocol 1 accounts remain at protocol 1 strength until the owner rotates | `IMPLEMENTED` |
| Tampering | Cross-site request forgery on state changes | Double-submit CSRF cookie + `X-CSRF-Token` header checked with `crypto.timingSafeEqual` on every `POST` and `DELETE` | `IMPLEMENTED` |
| Tampering | SQL injection or path traversal | Parameterized `node:sqlite` statements for all user data (the `protocol` migration is a fixed statement with no user input); `path.resolve` + `base + path.sep` containment for static files | `IMPLEMENTED` |
| Tampering | Malformed or out-of-range protocol fields | Server validation (`INVALID_PROTOCOL`, `INVALID_SCENE`, `INVALID_MOVE_BOUNDS`) and a second validation in the Rust core before canonicalization | `IMPLEMENTED` |
| Repudiation | Disputed sign-in, lockout or policy change | `audit_events` in SQLite (`ENROLL`, `AUTH_SUCCESS`, `AUTH_FAIL`, `LOCKOUT_TRIGGERED`, `AUTO_RESET`, `ROTATE_SEQUENCE` with the new protocol, `POLICY_UPDATE`, `LOGOUT`, `ACCOUNT_DELETED`) | `IMPLEMENTED` |
| Information disclosure | XSS token theft or PII leak | `HttpOnly` session cookies (never in `localStorage` or `sessionStorage`); masked usernames in the UI; no secrets or sequences logged | `IMPLEMENTED` |
| Information disclosure | Offline database theft | Peppered Argon2id verifiers, AES-256-GCM metadata and SHA-256 hashed session tokens | `IMPLEMENTED` |
| Information disclosure | Study or practice data left on the device | Study and blind practice are compared on the device and are not sent to the server | `IMPLEMENTED` |
| Denial of service | Flooding Argon2id verification or lockout griefing | Per-IP sliding-window rate limiting (`429 Retry-After`; behind a reverse proxy this needs `PAZZLE_PROXY_HOPS`); expired challenges, sessions and generator attempts are deleted; 64 KB body cap; browsers that proved the journey keep their own attempt counter, so strangers failing on purpose cannot lock them out | `IMPLEMENTED` |
| Elevation of privilege | Cross-account access (IDOR/BOLA) or memory corruption | Session-scoped account lookup on every mutation; `#![deny(unsafe_code)]` Rust core with no raw pointer operations | `IMPLEMENTED` |

## Observation and shoulder surfing

A memory-palace journey is shown on screen while you perform it: the camera moves, things appear at stations and act. Anyone who can see the screen, or record it, can learn the journey. The protocol 1 worlds are in the same position, although subtle modifier keys (`Z/X/C/V`, `Shift/Alt`) leave less on screen. Pazzle has no measured resistance to observation and makes no claim of it. Sign in where nobody can watch, and treat a journey you have shown anyone as known.

## Limits of the entropy model

- The effective estimate uses fixed discounts chosen by hand. It is not fitted to real user data, because no user study has been run.
- It treats all 24 stations and all 24 things in a palace as equally likely. People will favour some of them.
- A strict walk-order journey loses only part of its station credit (55% per walk step). An attacker who guesses "walk order from station x" removes nearly all station entropy. The mean for walk-order journeys with otherwise random fields is still about 108 bits, so the policy floor does not catch them; the lockout bound is what protects them online.
- Numbers and proofs: [mathematical-proof.md](mathematical-proof.md), section 2.5.

## Security roadmap (`TODO(security)`)

- `TODO(security)`: Optional OAuth 2.0 / OIDC federation so identity providers can use Pazzle as a primary or step-up factor.
- `TODO(security)`: Optional hardware FIDO2/WebAuthn step-up for administrative actions and lockout overrides.
- `TODO(security)`: Server-side blocklist of common journeys and sequences (for example a salted Bloom filter of walk-order patterns and demo sequences) next to the effective-entropy floor.
- `TODO(security)`: Prompt protocol 1 accounts to rotate to a palace journey.
- `TODO(security)`: Behind TLS 1.3, set `PAZZLE_SECURE_COOKIES=1` for `Secure` cookies with the `__Host-` prefix (or `__Secure-` scoped to the base path when `PAZZLE_BASE_PATH` is set) and load `PAZZLE_PEPPER_KEY` / `PAZZLE_ENC_KEY` from a hardware KMS instead of local key files.

## Password generator and TOTP threats (`v2.1.0`)

See [ADR-0006](adr/ADR-0006-key-derivation.md) for the full design. Key controls and residual risks:

| Threat | Control | Residual risk |
|---|---|---|
| Fast offline guessing of a leaked site hash | Server-assisted RFC 9497 OPRF (`ristretto255-SHA512`) + client Argon2id (`64 MiB`, `3` passes, `p = 1`) salted with persistent 256-bit `user_seed` | If an attacker steals `oprf_seed`, `PAZZLE_ENC_KEY`, `verifier_hmac`, and `PAZZLE_PEPPER_KEY`, weak journeys can be guessed offline at Argon2id cost per guess |
| Rainbow tables across accounts | Unique per-account 256-bit `user_seed` and unique per-account encrypted `oprf_seed` | None for distinct accounts; users should keep the same seed per account |
| Locking the owner out by failing on purpose | A browser that proved the sign-in journey, or separately the generator journey, gets an `HttpOnly` trust cookie and its own lockout counter with the same policy. Trust lasts 180 days from last use, covers at most 20 browsers, and is dropped for other browsers when the journey changes | A browser the owner never used shares the strangers' counter, so it can still be locked out during an attack. A stolen trust cookie gives its own limited set of guesses, not access |
| Unconfirmed OPRF oracle probing | Every active `/api/generator/evaluate` counts immediately as a failure until `/api/generator/confirm` supplies the matching verifier HMAC | Bounded by the separate generator exponential lockout and per-IP rate limit (120 req/min) |
| Client-side TOTP bypass | RFC 6238 SHA-1 TOTP (6 digits, 30 s, ±1 step) is verified on the server **before** evaluating the OPRF; accepted steps are persisted (`totp_last_step`) to reject replay | Returning `401 TOTP_REQUIRED` when `totpCode` is omitted reveals that TOTP is enabled on that account |
| Lost authenticator device | 8 one-time recovery codes (`XXXX-XXXX-XXXX`), shown once, stored only as HMAC-SHA256 hashes, consumed atomically | Losing both phone and recovery codes prevents derivation |
| Stolen session destroying the generator | Setup never replaces an active generator (`409 GENERATOR_ACTIVE`). Turning one off, or deleting the account, needs a session created by a journey within the last 2 minutes (`403 REAUTH_REQUIRED`); signing in again issues a new session and never refreshes an older one | A session stolen within 2 minutes of sign-in still works. The lockout policy can still be changed without a replay |
| Account enumeration on generator | Unknown accounts, unconfigured accounts, and pending setups without the owning session receive deterministic decoy seeds and decoy OPRF outputs | Locked accounts (`429 GENERATOR_LOCKED`), `401 TOTP_REQUIRED`, and `/confirm` `details` fields distinguish an existing active/locked generator from a decoy |
| Phishing | Pasted passwords are not origin-bound | Users must verify the browser address bar before pasting |
| Generator set up with an easily guessed journey | The browser refuses to activate a generator with a journey below the account's policy minimum. The server cannot check this, because it only receives a blinded journey | A modified client can skip the check, which only weakens that user's own passwords. Generators activated before this check keep working |
| Server operator seeing generator journey | Client blinds the canonical journey before calling `/api/generator/evaluate` | Choose a different journey for the generator than for sign-in (which transmits the sign-in journey to `/api/verify`) |
| Cloudflare Workers CPU/memory limits | Sign-in verifiers on Cloudflare Pages use WebCrypto `PBKDF2-SHA256` (`100,000` iterations) with server pepper; generator Argon2id stays client-side | Lower offline cost per guess on a stolen sign-in verifier than Node.js Argon2id; use high-entropy journeys and enable TOTP on the generator |

## Random journey threats (`v2.2.0`)

| Threat | Mitigation | Status |
|---|---|---|
| Biased or predictable draws | Browser CSPRNG (`crypto.getRandomValues`) only, unbiased rejection sampling per field, no `Math.random`; chi-square and bounds tests on the sampler | `IMPLEMENTED` |
| Someone reads the study card (screen, clipboard, saved file) | The card warns that it can rebuild the password; Copy clears the clipboard after 30 s if unchanged while the tab stays open (closing the tab earlier leaves it, and the user guide says so); Save is explicit and never automatic; nothing is stored in the browser or on the server | `IMPLEMENTED` |
| The user forgets a random journey | Plain-word move list, one-line story per move and a guided walk; the user guide says to learn it or store the card safely. A forgotten generator journey cannot be recovered; the generator has to be reset in Vault | Accepted risk |
| A derived value from the wrong journey is pasted into a site | The existing key check runs on every generate; a mismatch is shown as "Did not match a saved generator. Do not paste this into a site." | `IMPLEMENTED` |
| Shoulder surfing during **Show me the walk** | Things are shown only while the walk runs and are hidden again when it ends or is stopped, and on undo, start over, generate, tab change or palace change | `IMPLEMENTED` |

