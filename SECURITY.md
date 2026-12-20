# Security policy (`v2.1.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

Pazzle is a local prototype. Use disposable accounts and test identities. Neither a memorized journey nor the entropy score has been shown to establish identity, resist phishing or meet a production security bar, and no external review has been done.

## Supported versions

| Version | Supported |
|---|---|
| `2.1.x` | Yes |
| `2.0.x` | No (upgrade to `2.1.x`) |
| `1.1.x` | No (rolled back) |
| `1.0.x` | No; its protocol 1 keys are still accepted by 2.0.x |

## Controls in the code

- **Sequence commitments:** both protocols are canonicalized in Rust/WebAssembly (`crates/pazzle-core`, no unsafe blocks; pinned vetted crates for `v2.1.0` generator primitives per `docs/adr/ADR-0006-key-derivation.md`) and bound to `tenant_id || username || canonical bytes` with domain-separated SHA-256. The first canonical byte is the protocol (`0x01` shape worlds, `0x02` memory palaces), so the two can never collide.
- **Memory-hard storage:** on the Node.js server, every sign-in commitment is HMAC-SHA256 peppered (`PAZZLE_PEPPER_KEY`) and hashed with Argon2id (`64 MiB` memory, `3` passes, `1` lane, unique 256-bit CSPRNG salt). On the Cloudflare Pages Worker (`deploy/cloudflare/`), sign-in verifiers use WebCrypto `PBKDF2-SHA256` (`100,000` iterations, the Workers WebCrypto cap) with the HMAC-SHA256 pepper, while password generator Argon2id (`64 MiB`, `3` passes, `p = 1`) runs strictly client-side in the browser's WASM module.
- **Metadata encryption:** account metadata is encrypted with AES-256-GCM (`PAZZLE_ENC_KEY`, random 96-bit IV per write).
- **Input validation:** the server checks `protocol` (`INVALID_PROTOCOL`), scene range per protocol and every move field before the core validates them again. A wrong-protocol sign-in fails like any wrong sequence and reveals nothing about the account.
- **Sessions and CSRF:** sessions expire after 30 minutes, only SHA-256 token digests are stored, cookies are `HttpOnly; SameSite=Strict`, and with `PAZZLE_SECURE_COOKIES=1` they are `Secure` and use the `__Host-` prefix with `Path=/` at the root, or the `__Secure-` prefix with `Path=/<base>/` under `PAZZLE_BASE_PATH`, and CSRF tokens are checked in constant time on every mutating endpoint.
- **Browser hardening:** strict `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cache-Control: no-store` on `/api/*`, and no unsafe DOM sinks (`innerHTML`, `outerHTML`, `document.write`, `insertAdjacentHTML`).
- **Exponential backoff with auto-reset:** server-enforced doubling or tripling delays after the grace attempts, capped at 24 hours, with automatic reset after a quiet period.
- **Bind scope:** the local Node.js server binds strictly to `127.0.0.1`; the optional Cloudflare Pages adapter (`deploy/cloudflare/`) serves over HTTPS with HSTS (`max-age=31536000; includeSubDomains`) and requires `PAZZLE_PEPPER_KEY` and `PAZZLE_ENC_KEY` secrets.

## Known limits

- Anyone who sees the screen during sign-in can learn the journey.
- The effective entropy estimate uses hand-set discounts and has not been fitted to real user choices. Walk-order journeys and popular things are only partly discounted. See the [threat model](docs/threat-model.md) and [mathematical proof](docs/mathematical-proof.md), section 2.5.

## Reporting a vulnerability

Report security issues privately to `ash@keyexchange.org` with reproduction steps, affected files and impact. Do not open public issues for undisclosed vulnerabilities.

## Planned security work

- `TODO(security)`: OAuth 2.0 / OIDC identity-provider integration.
- `TODO(security)`: Optional FIDO2/WebAuthn step-up for administrative recovery.
- `TODO(security)`: External KMS for `PAZZLE_PEPPER_KEY` and `PAZZLE_ENC_KEY`.
- `TODO(security)`: Blocklist of common journeys and sequences next to the effective-entropy floor.
