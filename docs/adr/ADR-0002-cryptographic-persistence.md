# ADR-0002: Cryptographic Credential Persistence with Node Built-In SQLite, Argon2id, and AES-256-GCM

- **Status:** Accepted
- **Date:** 2026-12-20
- **Author:** Prof Ash

## Context

Pazzle must durably persist enrolled 3D sequence verifiers, anti-replay challenges, bounded sessions, exponential lockout counters, and audit trails with strong offline breach resistance and minimal external native addon surface.

## Options Considered

| Option | Version Verified | Pros | Cons | License |
|---|---|---|---|---|
| Node built-in `node:sqlite` (WAL) + built-in `crypto.argon2Sync` + `AES-256-GCM` | Node `v26.8.2` | Zero native C++ rebuilds, parameterized prepared statements, first-class Argon2id (`64 MiB, t=3`), single-file durable persistence | Single-node file lock (horizontal scaling requires PostgreSQL adapter later) | MIT (Node.js) |
| External PostgreSQL + `argon2` native addon | Postgres `16` | Multi-node concurrency | Requires external DB daemon for local runs and native C++ node-gyp compilation | PostgreSQL / MIT |
| Browser `IndexedDB` / `localStorage` only | Web API | Zero backend | Fails server-side authentication and lockout enforcement; vulnerable to client tampering and XSS | — |

## Decision

Store credentials and lockout state server-side in SQLite (`node:sqlite` `DatabaseSync` in WAL mode) with parameterized queries, per-account 256-bit salts, server-side HMAC-SHA256 peppering, built-in `Argon2id`, AES-256-GCM encrypted metadata, and SHA-256 hashed session tokens backed by `HttpOnly; SameSite=Strict` cookies.

## Consequences and Risks

- Zero external database daemon needed for local evaluation or testing while maintaining full server-authoritative security.
- `PazzleStore` encapsulates all SQL behind typed methods so a PostgreSQL adapter can be added cleanly for multi-region deployment without altering `PazzleAuthService`.

## Verified Sources

- Node.js `v26.8.2` runtime verification of `node:sqlite` (`DatabaseSync`) and `node:crypto` (`argon2Sync`) (checked 2026-12-20)
- OWASP Password Storage Cheat Sheet & ASVS 5.0 Argon2id parameters (checked 2026-12-20)
