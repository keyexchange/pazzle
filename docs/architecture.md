# Pazzle architecture (`v2.1.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

## System overview

Pazzle has three layers. The browser and the verification server run the same Rust WebAssembly core, so canonical bytes, entropy scores and lockout math are identical on both sides. The server never trusts the browser's numbers: it re-runs the core on every request.

```mermaid
flowchart LR
    User["User (mouse, touch, keyboard)"] --> SPA["TypeScript web app + Three.js WebGL2"]
    SPA --> WasmClient["Rust/WASM core (pazzle_core.wasm)"]
    SPA -->|"HTTP + CSRF token + HttpOnly cookie"| Server["Node.js verifier (127.0.0.1)"]
    Server --> WasmServer["Rust/WASM core (pazzle_core.wasm)"]
    Server --> Crypto["Argon2id + HMAC pepper + AES-256-GCM"]
    Crypto --> SQLite["SQLite WAL store (pazzle.sqlite)"]
```

## Two protocols side by side

Version 2.0.0 adds memory-palace journeys (protocol 2) without changing anything about shape-world sequences (protocol 1). Both go through the same request shape, the same commitment and the same Argon2id verifier. The protocol number travels inside the sequence and becomes the first canonical byte, so the two can never produce the same commitment.

```mermaid
flowchart TB
    subgraph P1["Protocol 1: shape worlds (1.0.0 keys)"]
        S1["scene 0..5"] --> M1["move: node, verb, sector, harmonic, cadence (5 bytes)"]
        M1 --> C1["canonical bytes start 0x01"]
        M1 --> E1["entropy: cluster, camera, verb, harmonic discounts"]
    end
    subgraph P2["Protocol 2: memory palaces (new keys)"]
        S2["palace 0..9"] --> M2["move: locus, item, action, view, tint, cadence (6 bytes)"]
        M2 --> C2["canonical bytes start 0x02"]
        M2 --> E2["entropy: v1 discounts + walk-order and repeated-thing discounts"]
    end
    C1 --> Commit["SHA-256 with domain PAZZLE-COMMIT-V1, tenant, user"]
    C2 --> Commit
    Commit --> Pepper["HMAC-SHA256 server pepper"]
    Pepper --> Argon["Argon2id, 64 MiB, t=3, 256-bit salt"]
    Argon --> Accounts["accounts row (protocol column)"]
    E1 --> Floor["policy floor check at enrollment"]
    E2 --> Floor
```

| Property | Protocol 1 | Protocol 2 |
|---|---|---|
| Scenes | 6 shape worlds (0..5) | 10 palaces (0..9) |
| Move fields | node 0..23, verb 0..5, sector 0..7, harmonic 0..3, cadence 0..2 | locus 0..23, item 0..23, action 0..5, view 0..7, tint 0..3, cadence 0..2 |
| States per move | 4,608 | 110,592 |
| Canonical layout | `0x01`, scene, flags, k, k × 5 bytes | `0x02`, scene, flags, k, k × 6 bytes |
| WASM entry point | `pazzle_eval_payload` | `pazzle_eval_palace_payload` |
| Combinatorial export | `pazzle_combinatorial_bits` | `pazzle_palace_combinatorial_bits` |
| Extra effective-entropy discounts | none | next or previous station on the walk, same zone, same or earlier thing |
| Wire field | `protocol` missing or `1` | `protocol: 2` |

## Layers and component status

| Layer | Module | Responsibility | Status |
|---|---|---|---|
| Shape worlds | `src/scenes/catalog.ts`, `src/scenes/engine.ts` | Six procedural WebGL2 worlds (24 landmarks each), orbit camera, raycasting, 3D move trail, keyboard navigation, reduced-motion guard | `IMPLEMENTED` |
| Memory palaces | `src/scenes/palaces.ts`, `src/scenes/palaces/`, `src/scenes/palaceEngine.ts`, `src/scenes/models.ts` | Ten palaces with 24 stations on a numbered walk and 24 things each, perspective camera with orbit, placement, action animation, route replay | `IMPLEMENTED` |
| Sequence capture | `src/core/sequenceRecorder.ts` | 10-second window, move bounds, cadence buckets, undo and reset for both protocols | `IMPLEMENTED` |
| Study and practice | `src/core/rehearsal.ts` | Compares a blind practice run with the studied journey on the device, with no server call | `IMPLEMENTED` |
| Web app | `src/main.ts`, `src/ui/` | Enroll, Sign in, Math & Lockout Lab, live entropy panel, account vault | `IMPLEMENTED` |
| Rust/WASM core | `crates/pazzle-core/` | `#![deny(unsafe_code)]`, zero-WASM-import canonicalizer for both protocols, SHA-256, HMAC-SHA256, constant-time compare, bias-adjusted entropy, lockout state machine, and pinned `v2.1.0` generator primitives (`voprf`, `argon2`, `blake3`, `qrcode`, `zeroize`) | `IMPLEMENTED` |
| API and auth | `server/app.ts`, `server/authService.ts` | Strict CSP, security headers, CSRF double-submit, per-IP rate limiting, challenge nonces, HttpOnly sessions, protocol validation, ownership checks | `IMPLEMENTED` |
| Crypto and persistence | `server/crypto.ts`, `server/db.ts`, `server/lockout.ts` | `node:sqlite` WAL storage, parameterized queries, Argon2id (`64 MiB, t=3`), AES-256-GCM metadata, durable lockout with auto-reset, idempotent `protocol` column migration | `IMPLEMENTED` |
| Math tables | `docs/tools/` (`make math-tables`) | Prints every table in the math doc from the built WASM | `IMPLEMENTED` |
| Interactive docs | `docs/site/` | Strict-CSP guide with TL;DR, expand and collapse, search, animated SVG charts and drill-down | `IMPLEMENTED` |

## Authentication sequence

```mermaid
sequenceDiagram
    participant C as Browser app + WASM
    participant S as Node.js verifier + WASM
    participant D as SQLite store

    C->>S: GET /api/csrf
    S-->>C: CSRF cookie + token
    C->>S: POST /api/challenge (tenantId, username)
    S->>D: Store 256-bit single-use nonce (60 s TTL), apply auto-reset if due
    S-->>C: challengeNonce + lockout status (no scene or protocol hint)
    Note over C: User picks a palace (or a shape world for a v1 key) and performs 6-16 moves in at most 10 s
    C->>S: POST /api/verify (challengeNonce, sequence with protocol, X-CSRF-Token)
    S->>D: Consume the challenge nonce atomically
    S->>S: Validate protocol and ranges, canonicalize in WASM, HMAC pepper, Argon2id verify
    alt Valid sequence
        S->>D: Reset lockout counters, store SHA-256(session token), log AUTH_SUCCESS
        S-->>C: 200 OK + HttpOnly session cookie + rotated CSRF token
    else Wrong sequence or wrong protocol
        S->>D: Apply exponential backoff, log AUTH_FAIL or LOCKOUT_TRIGGERED
        S-->>C: 401 or 429 + remainingMs and autoResetAtMs
    end
```

## Persistence data dictionary

| Table | Purpose | Sensitive columns protected | Status |
|---|---|---|---|
| `accounts` | Enrolled identities, Argon2id verifiers, lockout state, `protocol` (1 or 2, default 1, added by an idempotent migration in `server/db.ts`) | `verifier_hash_hex` (Argon2id of the peppered commitment), `metadata_enc` (AES-256-GCM) | `IMPLEMENTED` |
| `challenges` | Single-use 256-bit anti-replay nonces | `nonce_hex` (60 s TTL, consumed once) | `IMPLEMENTED` |
| `sessions` | 30-minute authenticated sessions | `token_hash_hex` (SHA-256 only; the raw token is never stored) | `IMPLEMENTED` |
| `audit_events` | Security event trail per account | No raw sequences, tokens or secrets are logged | `IMPLEMENTED` |
