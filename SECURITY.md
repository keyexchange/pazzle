# Security Policy (`v1.1.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

**PROTOTYPE only.** Use disposable local accounts. Neither story recall nor the policy score establishes identity, phishing resistance or a minimum level of security.

## Supported Versions

| Version | Supported |
|---|---|
| `1.1.x` | Yes |

## Prototype controls

- **Passwordless Spatial Commitments:** Canonicalized deterministically in Rust/WebAssembly (`crates/pazzle-core`, zero unsafe blocks, zero third-party Rust crates) and bound to `tenant_id || username || scene_id || flags || moves` via domain-separated SHA-256.
- **Memory-Hard Credential Storage:** Every commitment is HMAC-SHA256 peppered (`PAZZLE_PEPPER_KEY`) and hashed with Argon2id (`64 MiB` memory, `3` passes, `1` lane, `256-bit` unique CSPRNG salt).
- **At-Rest Metadata Encryption:** Account telemetry metadata is authenticated and encrypted with AES-256-GCM (`PAZZLE_ENC_KEY`, random 96-bit IV per write).
- **Session & CSRF Hardening:** Sessions expire after 30 minutes, store only SHA-256 token digests in SQLite, use `HttpOnly; SameSite=Strict` cookies (`__Host-` + `Secure` when `PAZZLE_SECURE_COOKIES=1`), and enforce constant-time CSRF token validation on all mutating endpoints.
- **Browser Hardening:** Strict `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cache-Control: no-store` on `/api/*`, and zero unsafe DOM sinks (`innerHTML`, `outerHTML`, `document.write`, `insertAdjacentHTML`).
- **Exponential Backoff & Auto-Reset:** Server-enforced doubling/tripling delays after configurable grace attempts, capped at 24 hours, with automatic reset after a configurable quiet period.

## Reporting a Vulnerability

Please report security issues privately to `ash@keyexchange.org` with reproduction steps, affected files, and impact assessment. Do not open public issues for undisclosed vulnerabilities.

## Planned Security Enhancements

- `TODO(security)`: OAuth 2.0 / OIDC identity-provider integration.
- `TODO(security)`: Optional FIDO2/WebAuthn MFA step-up for administrative recovery.
- `TODO(security)`: External KMS integration for `PAZZLE_PEPPER_KEY` and `PAZZLE_ENC_KEY`.
- `TODO(security)`: Known-pattern blocklist screening in addition to the bias-adjusted min-entropy floor.
