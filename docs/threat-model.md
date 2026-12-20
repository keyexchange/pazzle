# Pazzle Threat Model (`v1.1.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

## Trust Boundaries

1. **Untrusted Browser Boundary:** All client HTTP payloads, headers, cookies, and move sequences are treated as untrusted by the Node.js verifier. Client-side WASM entropy calculation is for live user feedback only; the server independently re-runs `pazzle_core.wasm` on every enrollment and verification request.
2. **Persistence Boundary (`pazzle.sqlite`):** Treated as potentially readable in a backup-leak scenario. Raw sequences are never persisted; verifiers use Argon2id (`64 MiB`, `3 passes`) with unique 256-bit salts and an out-of-band 256-bit HMAC server pepper (`PAZZLE_PEPPER_KEY`). Account metadata is encrypted with AES-256-GCM (`PAZZLE_ENC_KEY`).
3. **Browser DOM & Session Boundary:** Protected against XSS and CSRF via strict CSP (no inline scripts or `eval`), zero unsafe DOM sinks (`innerHTML` banned), `HttpOnly; SameSite=Strict` session cookies, and constant-time double-submit CSRF tokens.

## What the palace changes

| Boundary | Design and limits | Status |
|---|---|---|
| Study and practice | The draft and replay stay in browser memory. Changing worlds or tabs discards the active draft. No claim of secure memory erasure. | PROTOTYPE |
| Review | The eye control reveals the ordered route. The review is not available in sign-in. Use a private screen; the visible figures and your actions can be observed. | PROTOTYPE |
| Submission | The verifier receives the full ordered moves. A one-use challenge does not make a reusable sequence phishing-resistant. The duration field is supplied by the client. | PROTOTYPE |
| Counts and scoring | Names and rooms add no independent secret choices. No guaranteed min-entropy or human recall rate follows from a policy score. | PROTOTYPE |
| Data and retries | SQLite persists verifier and retry state. Profile or counter differences can reveal account state. Local key files share the default data directory with the database; protect the whole directory. | PROTOTYPE |

## Security Roadmap (`TODO(security)`)

- `TODO(security)`: Add optional OAuth 2.0 / OIDC federation bridge so enterprise identity providers can consume Pazzle alongside a verified primary factor.
- `TODO(security)`: Add optional hardware FIDO2/WebAuthn MFA step-up for privileged admin actions and lockout override workflows.
- `TODO(security)`: Add a server-side compromised-sequence blocklist (salted Bloom filter of common demo patterns) alongside the route diversity score.
- `TODO(security)`: In production deployments behind TLS 1.3, set `PAZZLE_SECURE_COOKIES=1` to activate `__Host-` cookie prefixes and load `PAZZLE_PEPPER_KEY` / `PAZZLE_ENC_KEY` from a hardware KMS rather than local keyfiles.
