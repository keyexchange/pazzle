# ADR-0001: Vanilla TypeScript SPA, Three.js WebGL2, and Zero-Dependency Rust/WASM Core

- **Status:** Accepted
- **Date:** 2026-12-20
- **Author:** Prof Ash

## Context

Pazzle requires rich real-time 3D interactive scenes in the browser, minimal frontend framework overhead, deterministic cross-platform cryptography and combinatorics between browser and server, and reliable compilation on macOS hosts running Santa Lockdown Mode.

## Options Considered

| Option | Version Verified | Pros | Cons | License |
|---|---|---|---|---|
| Vanilla TS + Three.js + Pure-Rust WASM (`pazzle-core`) | TypeScript `5.9.3`, Vite `7.0.6`, Three.js `0.177.0`, Rust `1.99.1` | Zero UI framework lock-in, strict CSP safe, 68 KB WASM binary runs identically in browser and Node, zero Rust crate supply chain | Manual DOM builder helpers needed (`src/ui/dom.ts`) | MIT |
| React + React Three Fiber + JS-only crypto | React `19.x` | Large ecosystem | Heavy runtime bundle, diverges from vanilla TS request, duplicates canonicalization logic in JS | MIT |
| Raw WebGL2 without Three.js | Browser native | Zero JS dependencies | Hundreds of lines of low-level matrix/raycast/shader boilerplate with higher visual defect risk | — |

## Decision

Use a Vanilla TypeScript SPA with Vite `7.0.6`, Three.js `0.177.0` for the six procedural 3D WebGL2 scenes, and a zero-dependency Rust crate (`crates/pazzle-core`) compiled to `wasm32-unknown-unknown` (`public/wasm/pazzle_core.wasm`) loaded by both the browser and Node.js server.

## Consequences and Risks

- Both client and server share one binary source of truth for canonicalization, entropy math, and exponential lockout schedules.
- Because `crates/pazzle-core` has zero `build.rs` scripts and compiles to `wasm32-unknown-unknown` via Podman, builds work deterministically under Santa Lockdown Mode.
- Trade-off: UI components are built via `src/ui/dom.ts` helpers instead of JSX, which also eliminates XSS risk from HTML template strings.

## Verified Sources

- npm registry queries for `typescript`, `vite`, `vitest`, `three` (checked 2026-12-20)
- `docker.io/library/rust:latest` (`rustc 1.99.1`, checked 2026-12-20)
