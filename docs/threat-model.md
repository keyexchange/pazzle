# Pazzle Threat Model (`v1.0.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

## Trust Boundaries

1. **Untrusted Browser Boundary:** All client HTTP payloads, headers, cookies, and move sequences are treated as untrusted by the Node.js verifier. Client-side WASM entropy calculation is for live user feedback only; the server independently re-runs `pazzle_core.wasm` on every enrollment and verification request.
2. **Persistence Boundary (`pazzle.sqlite`):** Treated as potentially readable in a backup-leak scenario. Raw sequences are never persisted; verifiers use Argon2id (`64 MiB`, `3 passes`) with unique 256-bit salts and an out-of-band 256-bit HMAC server pepper (`PAZZLE_PEPPER_KEY`). Account metadata is encrypted with AES-256-GCM (`PAZZLE_ENC_KEY`).
3. **Browser DOM & Session Boundary:** Protected against XSS and CSRF via strict CSP (no inline scripts or `eval`), zero unsafe DOM sinks (`innerHTML` banned), `HttpOnly; SameSite=Strict` session cookies, and constant-time double-submit CSRF tokens.

## STRIDE Analysis & Mitigations

| Threat Category | Attack Scenario | Mitigation Implemented | Status |
|---|---|---|---|
| **Spoofing** | Online brute-force guessing of a 3D sequence | Exponential backoff lockout (`2s` doubling to `24h`) + quiet auto-reset bounds 100-year attempts to `533,810`; `60+` bit effective entropy floor | `IMPLEMENTED` |
| **Spoofing** | Credential replay of captured `/api/verify` payload | 256-bit single-use `challenges` nonce with 60s TTL, consumed atomically before verification | `IMPLEMENTED` |
| **Spoofing** | Account enumeration via timing or scene-hint leak | `/api/challenge` never discloses enrolled `sceneId`; `/api/verify` runs a dummy Argon2id pass on missing accounts to equalize latency (live lockout counters are returned on `/api/challenge` for active accounts to display transparent retry timers) | `IMPLEMENTED` |
| **Tampering** | Cross-Site Request Forgery (CSRF) on state changes | Double-submit CSRF cookie + `X-CSRF-Token` header verified via `crypto.timingSafeEqual` on every `POST`/`DELETE` | `IMPLEMENTED` |
| **Tampering** | SQL Injection or Path Traversal | 100% parameterized `node:sqlite` prepared statements; canonical `path.resolve` + `base + path.sep` containment checks | `IMPLEMENTED` |
| **Repudiation** | Disputed sign-in, lockout, or policy change | Structured `audit_events` log persisted in SQLite (`ENROLL`, `AUTH_SUCCESS`, `AUTH_FAIL`, `LOCKOUT_TRIGGERED`, `AUTO_RESET`, `ROTATE_SEQUENCE`, `POLICY_UPDATE`, `LOGOUT`, `ACCOUNT_DELETED`) | `IMPLEMENTED` |
| **Information Disclosure** | XSS token theft or PII leak | Session cookies are `HttpOnly` (never in `localStorage`/`sessionStorage`); usernames masked in UI (`al***n`); zero secrets or sequences logged | `IMPLEMENTED` |
| **Information Disclosure** | Offline database theft | Peppered Argon2id verifier hashes + AES-256-GCM metadata encryption + SHA-256 hashed session tokens | `IMPLEMENTED` |
| **Denial of Service** | Flood against Argon2id verification or lockout griefing | Per-IP sliding-window API rate limiting (`429 Retry-After`); 64 KB JSON body cap; quiet-window auto-reset prevents permanent lockout griefing | `IMPLEMENTED` |
| **Elevation of Privilege** | Cross-account access (IDOR/BOLA) or memory corruption | Session-scoped account lookup (`session.accountId`) on every mutation; `#![deny(unsafe_code)]` Rust/WASM core with zero raw pointer operations | `IMPLEMENTED` |

## Shoulder-Surfing Resilience

Watching a user play a 3D Pazzle sequence from over their shoulder is substantially harder to record than watching a typed password because four dimensions change simultaneously (`node`, `verb`, `camera sector`, and `harmonic tier`), subtle modifier keys (`Z/X/C/V` or `Shift/Alt`) leave minimal visual footprint on screen, and camera vantage shifts disorient passive observers.

## Security Roadmap (`TODO(security)`)

- `TODO(security)`: Add optional OAuth 2.0 / OIDC federation bridge so enterprise identity providers can consume Pazzle as a phishing-resistant primary or step-up factor.
- `TODO(security)`: Add optional hardware FIDO2/WebAuthn MFA step-up for privileged admin actions and lockout override workflows.
- `TODO(security)`: Add a server-side compromised-sequence blocklist (salted Bloom filter of common demo patterns) alongside the bias-adjusted entropy floor.
- `TODO(security)`: In production deployments behind TLS 1.3, set `PAZZLE_SECURE_COOKIES=1` to activate `__Host-` cookie prefixes and load `PAZZLE_PEPPER_KEY` / `PAZZLE_ENC_KEY` from a hardware KMS rather than local keyfiles.
