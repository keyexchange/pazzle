# Pazzle Architecture (`v1.0.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

## System Overview

Pazzle uses a three-layer architecture designed so the client and verification server execute identical canonicalization, entropy math, and lockout rules via a shared Rust WebAssembly core.

```mermaid
flowchart LR
    User["User (Mouse / Touch / Keyboard)"] --> SPA["Vanilla TypeScript SPA + Three.js WebGL2"]
    SPA --> WasmClient["Rust/WASM Core (pazzle_core.wasm)"]
    SPA -->|"HTTPS/HTTP + CSRF + HttpOnly Cookie"| Server["Node.js Verifier & BFF (127.0.0.1)"]
    Server --> WasmServer["Rust/WASM Core (pazzle_core.wasm)"]
    Server --> Crypto["Argon2id + HMAC Pepper + AES-256-GCM"]
    Crypto --> SQLite["SQLite WAL Store (pazzle.sqlite)"]
```

## Layer Breakdown & Component Status

| Layer | Module | Responsibility | Status |
|---|---|---|---|
| **3D Client** | `src/scenes/catalog.ts`, `src/scenes/engine.ts` | Six procedural WebGL2 scenes (24 landmarks each), orbital camera, raycasting, 3D move trail, keyboard navigation, reduced-motion guard | `IMPLEMENTED` |
| **Sequence Capture** | `src/core/sequenceRecorder.ts` | 10-second capture window, move bounds, cadence bucketing, undo/reset | `IMPLEMENTED` |
| **Rust/WASM Core** | `crates/pazzle-core/` | Zero-dependency, `#![deny(unsafe_code)]` canonicalizer, SHA-256, HMAC-SHA256, constant-time compare, bias-adjusted entropy, lockout state machine | `IMPLEMENTED` |
| **API & Auth BFF** | `server/app.ts`, `server/authService.ts` | Strict CSP, security headers, CSRF double-submit verification, per-IP rate limiting, challenge nonces, HttpOnly sessions, RBAC/ownership checks | `IMPLEMENTED` |
| **Crypto & Persistence** | `server/crypto.ts`, `server/db.ts`, `server/lockout.ts` | `node:sqlite` WAL storage, parameterized queries, Argon2id (`64 MiB, t=3`), AES-256-GCM encrypted metadata, durable lockout + auto-reset | `IMPLEMENTED` |
| **Interactive Docs** | `docs/site/` | Standalone strict-CSP HTML SPA with TL;DR, expand/collapse all, instant search, animated SVG charts, and technical drill-down | `IMPLEMENTED` |

## Authentication Sequence

```mermaid
sequenceDiagram
    participant C as Browser SPA + WASM
    participant S as Node.js Verifier + WASM
    participant D as SQLite Store

    C->>S: GET /api/csrf
    S-->>C: CSRF cookie + token
    C->>S: POST /api/challenge (tenantId, username)
    S->>D: Store 256-bit single-use nonce (60s TTL) & evaluate auto-reset
    S-->>C: challengeNonce + lockout status (no scene hint)
    Note over C: User selects secret 3D world & plays 6-16 moves in <=10s
    C->>S: POST /api/verify (challengeNonce, sequence, X-CSRF-Token)
    S->>D: Atomically consume challenge nonce
    S->>S: Canonicalize in pazzle_core.wasm -> HMAC pepper -> Argon2id verify
    alt Valid Sequence
        S->>D: Reset lockout counters, store SHA-256(sessionToken), log AUTH_SUCCESS
        S-->>C: 200 OK + HttpOnly session cookie + rotated CSRF token
    else Invalid Sequence
        S->>D: Apply exponential backoff delay, log AUTH_FAIL / LOCKOUT_TRIGGERED
        S-->>C: 401 or 429 + lockout remainingMs & autoResetAtMs
    end
```

## Persistence Data Dictionary

| Table | Purpose | Sensitive Columns Protected | Status |
|---|---|---|---|
| `accounts` | Enrolled user identities, Argon2id verifiers, lockout state | `verifier_hash_hex` (Argon2id of peppered commitment), `metadata_enc` (AES-256-GCM) | `IMPLEMENTED` |
| `challenges` | Single-use 256-bit anti-replay authentication nonces | `nonce_hex` (60s TTL, atomic single consumption) | `IMPLEMENTED` |
| `sessions` | Bounded 30-minute authenticated sessions | `token_hash_hex` (SHA-256 only; raw session token never stored) | `IMPLEMENTED` |
| `audit_events` | Immutable security event trail per account | Zero raw sequences, tokens, or secrets logged | `IMPLEMENTED` |
