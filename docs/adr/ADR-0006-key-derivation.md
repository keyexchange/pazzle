# ADR-0006: Password generator (key derivation from a palace journey)

Status: Accepted for 2.1.0 (`ADR-0005` reserved/unused) · Author: Prof Ash (ash@keyexchange.org)

## Context

Users want to reuse a memorized Pazzle memory-palace journey on websites and services that expect a regular password or API token. The same journey, normalized site, and rotation counter must always yield the exact same output, and no two accounts may produce the same output even if both choose the same journey.

A human-chosen palace journey carries far less entropy than a 256-bit digest suggests (from `make math-tables`, the mean bias-adjusted effective estimate across 10,000 uniform 8-move journeys is `119.34` bits, median `119.60`, walk-order varied mean `107.57`, and a careless walk-order journey is `65.88` bits). Applying a fast hash such as BLAKE3 directly to the journey would allow rapid offline guessing and rainbow tables. Derivation must therefore combine server-assisted rate-limited evaluation with a per-user salt and a memory-hard KDF.

## Decision

### Derivation pipeline (client browser WASM unless noted)

1. `input = canonical_v2(journey)` (ADR-0004) with rhythm forced off (`flags = 0`, `cadence = 0`) and no 10-second cutoff, so a timing-bucket boundary can never silently alter a password.
2. **OPRF** (RFC 9497, mode `0x00`, suite `ristretto255-SHA512`) using `voprf = "=0.5.0"`:
   - The browser blinds `input` with 64 random bytes from `crypto.getRandomValues` passed into the zero-import WebAssembly core.
   - The **server** evaluates the blinded element using `DeriveKeyPair(oprf_seed, info = "pazzle.org 2026 oprf key v1")`, where `oprf_seed` is 32 CSPRNG bytes encrypted at rest with AES-256-GCM (`PAZZLE_ENC_KEY`).
   - The browser unblinds to obtain the 64-byte `oprf_out`. The server never sees the generator journey or `oprf_out`.
3. **Argon2id** (RFC 9106, version 19) using `argon2 = "=0.6.0"`: memory `65,536 KiB` (64 MiB), `3` passes, parallelism `1`, `32`-byte output, `password = oprf_out`, `salt = user_seed` (persistent 256-bit CSPRNG per-account seed, never per-session). Produces the 32-byte `root` key, kept in memory only and cleared on Clear secret, sign-out, account deletion, or after 5 minutes.
4. **Site derivation**: `blake3 = "=1.8.9"` (`pure` feature) `Hasher::new_derive_key("pazzle.org 2026 site-password v1")` fed `root || u32be(len(site)) || site || u32be(counter)`.
   - The first 32 bytes of XOF output form the **full BLAKE3 hash (256-bit)** (`64` lowercase hex characters). This value is always available alongside copy (30 s auto-clear), see/hide, and explicit plain-text `.txt` save (never automatic).
   - `hex64` returns those 64 hex characters; `b64url43` returns those exact 32 bytes as unpadded RFC 4648 base64url (43 characters).
   - `strong32` and `alnum20` derive from a separate profile-tagged BLAKE3 context (`"pazzle.org 2026 site-profile v1"`, fed `root || u32be(len(site)) || site || u32be(counter) || profile_id`) using unbiased rejection sampling, so shorter outputs share no XOF block with the full 256-bit hash or with each other.
5. **Key-check fingerprint**: `blake3::derive_key("pazzle.org 2026 key-check v1", root)`. The first 2 bytes pick 2 words from a fixed 256-word ASCII list (16 bits), shown at setup and on every derivation so a mistyped journey is noticed before pasting.
6. **Verifier**: `blake3::derive_key("pazzle.org 2026 verifier v1", root)` (32 bytes). The server stores only `HMAC-SHA256(pepper, "verifier:" || account_id || ":" || verifier_hex)`.
7. **Personal visual marker**: `blake3::derive_key("pazzle.org 2026 seed-marker v1", user_seed)` maps deterministically to a palace (`0..9`), provided object/character (`0..23`), glow tint (`0..3`), start/end station path cue (`0..23`), and 8-hex tag. `user_seed` acts as the unique per-account public salt (defeating rainbow tables); offline-guessing resistance comes from the unique seed combined with the server's encrypted OPRF key (kept secret on the server).

### Site normalization

- **Website address (host mode):** trim, lowercase ASCII, strip scheme, credentials, port, path, query, fragment, trailing dot, and a leading `www.`; reject invalid hostnames. Public-suffix (registrable domain) reduction is not performed.
- **Free label (label mode):** trim, Unicode NFC, 1 to 256 UTF-8 bytes, no ASCII control characters.
- Non-secret site names stay on the client; the server never receives which site is being derived.

### Output profiles

| Profile | Format | Bits (`b`) | Warning |
|---|---|---:|---|
| `hex64` (default) | 64 lowercase hex | `256.0` | None |
| `b64url43` | 43 unpadded base64url | `256.0` | None |
| `strong32` | 32 printable ASCII (94 symbols; lower, upper, digit, symbol) | `209.75` | None |
| `alnum20` | 20 alphanumeric (62 symbols; lower, upper, digit) | `119.08` | Below 128 bits |

### Server API and Google Authenticator gate

- `GET /api/generator/status` (session): returns setup status, personal marker, KDF parameters, TOTP flag, remaining recovery codes, and separate generator lockout state.
- `POST /api/generator/setup` (session + CSRF): creates `user_seed`, encrypted `oprf_seed`, and optionally a 20-byte RFC 6238 TOTP secret (encrypted at rest with AES-256-GCM) plus 8 one-time `XXXX-XXXX-XXXX` recovery codes (stored only as HMAC-SHA256 hashes). State starts as `pending`. Refused with `409 GENERATOR_ACTIVE` while a generator is active.
- `POST /api/generator/evaluate` (CSRF):
  1. Checks per-IP rate limit and separate per-account generator exponential lockout (with quiet auto-reset).
  2. When TOTP is enabled, validates a 6-digit SHA-1 RFC 6238 code (30 s period, ±1 step, rejecting any step `<= totp_last_step`) or consumes one recovery code **before** running the OPRF. Missing code returns `401 TOTP_REQUIRED`; invalid/reused code increments failure count (`401 TOTP_INVALID` / `429 GENERATOR_LOCKED`).
  3. Evaluates the OPRF and records a 2-minute single-use `attemptId`. For active generators, increments the failure counter immediately as a pending failure until `/confirm` succeeds (blocking unconfirmed OPRF probing).
  4. Unknown accounts, accounts without a generator, and pending setups queried without the owning session receive deterministic decoy seeds and decoy OPRF evaluations derived from `HMAC-SHA256(pepper, ...)`.
- `POST /api/generator/confirm` (CSRF): consumes `attemptId`. In setup mode (requiring the owning session), stores the verifier HMAC and sets `status = 'active'`. In active mode, constant-time matches reset the generator lockout counter; mismatches keep the failure and return `401 VERIFIER_MISMATCH` or `429 GENERATOR_LOCKED`.
- `GET /api/generator/export` (session): downloads a non-secret JSON settings bundle (`userSeedHex`, `seedMarker`, `kdf`, `totpEnabled`, recovery note).
- `POST /api/generator/disable` (session + CSRF): removes generator config, pending attempts, and recovery codes. An active generator can only be removed from a session created within the last 2 minutes.

### Local QR rendering

The `qrcode = "=0.15.0"` crate (default features off) computes the module matrix inside WASM and the browser renders an inline SVG using `document.createElementNS` with a 4-module quiet zone. No external QR service is called.

### Pinned Rust crates and containerized builds

Version 2.1.0 relaxes the 2.0.0 zero-crate rule so vetted primitives are used instead of custom cryptography:

- `voprf = "=0.5.0"` (`ristretto255-ciphersuite`, `alloc`, pulling `curve25519-dalek` `4.1.3` and `sha2` `0.10.9`)
- `argon2 = "=0.6.0"` (`alloc`, no default features)
- `blake3 = "=1.8.9"` (`pure`, no default features)
- `qrcode = "=0.15.0"` (no default features)
- `rand_core = "=0.6.4"` (no default features, matching `voprf`)
- `zeroize = "=1.9.2"` (no default features)

The crate retains `#![deny(unsafe_code)]` with `#![forbid(unsafe_code)]` on `generator.rs` and `wordlist.rs`, compiles with **zero WebAssembly imports** (`[]`), and starts with ~1.06 MiB linear memory (`1,114,112` bytes), growing to 64 MiB only on demand when the browser runs Argon2id. Because `blake3` and `curve25519-dalek` run build scripts, all Rust checks, tests, and WASM builds run inside Podman (`localhost/pazzle-rust-wasm:2.1.0`).

### Cloudflare Pages runtime trade-off

`deploy/cloudflare/` adapts Pazzle to Cloudflare Pages + D1 (`pazzle.org`). Cloudflare Workers isolates lack Node's `crypto.argon2Sync`, and running 64 MiB Argon2id inside a Worker exceeds Worker CPU/memory limits. On Cloudflare Pages:

- **Sign-in account verifiers** use WebCrypto `PBKDF2-SHA256` at `100,000` iterations (the Workers WebCrypto cap) with the HMAC-SHA256 server pepper, disclosed in `/api/health` (`signInKdf: "pbkdf2-sha256-100000"`). The Node.js server continues to use Argon2id (`64 MiB`, `3` passes).
- **Password generator Argon2id** (`64 MiB`, `3` passes, `p = 1`) runs strictly client-side in the browser's WASM module; the Worker never invokes Argon2id and runs only fast OPRF evaluation, TOTP verification, D1 lockout, and canonical validation.

### Recovery and export plan

Users can export a non-secret `pazzle-generator-settings.json` containing their `userSeedHex`, `seedMarker`, and KDF parameters. That export intentionally omits the user's journey, TOTP secret, and the server's encrypted `oprf_seed`. Reproducing derived passwords after a server outage requires both the database backup (D1/SQLite) and the operator's `PAZZLE_ENC_KEY`. If a user deletes their account or turns off the generator, the server deletes `oprf_seed` and prior derived passwords cannot be reproduced.

### Honest limits

- **Phishing:** Pasted passwords are not origin-bound. Check the browser address before pasting.
- **Server compromise:** If an attacker obtains `oprf_seed`, `PAZZLE_ENC_KEY`, `verifier_hmac`, and `PAZZLE_PEPPER_KEY`, they can guess weak journeys offline at Argon2id (64 MiB, 3 passes) cost per guess.
- **Sign-in vs. generator journey separation:** Sign-in (ADR-0004) transmits the sign-in journey to the server for verification. Choose a **different** journey for the password generator if the server operator should never see it.
- **TOTP status disclosure:** Returning `401 TOTP_REQUIRED` when a user with TOTP enabled omits `totpCode` reveals that TOTP is turned on for that account; accounts without TOTP and unknown accounts remain indistinguishable via deterministic decoys.

## Verification

- Official test vectors verified in automated tests:
  - BLAKE3 `test_vectors.json` (`hash`, `keyed_hash`, `derive_key` for `input_len` 0..3)
  - RFC 9106 §5.3 Argon2id (`m=32 KiB, t=3, p=4`, tag `0d640df58d78766c08c037a34a8b53c9d01ef0452d75b65eb52520e96b01e659`)
  - RFC 9497 Appendix A.1.1 `ristretto255-SHA512` OPRF Test Vector 1
  - RFC 6238 Appendix B TOTP SHA-1 (all 6 timestamps)
- Birthday collision upper bound `P <= n^2 / 2^(b + 1)` computed live in WASM (`n = 10^18, b = 256` gives `4.32 × 10^-42`).
