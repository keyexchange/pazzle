# Pazzle (`v2.0.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)  
**Version:** `2.0.0` (SemVer 2.0.0)  
**License:** [MIT](LICENSE)

Pazzle is a local research prototype that replaces a typed password with a short journey you remember. You pick a 3D place, then perform 6 to 16 moves within 10 seconds. By a Fitts's-law estimate (not a measurement), a practiced 6-move palace journey takes roughly 5 to 10 seconds, because each palace move needs two pointing steps (a thing and a station); longer journeys may not fit in the 10-second window without practice. It is for people who want to explore memorable, spatial sign-in and for developers who want a small, fully tested reference for the cryptography and lockout math behind it. No user study or production security review has been done; use test identities only.

Version 2.0.0 adds **memory-palace journeys** next to the original shape worlds:

| | Protocol 1: shape worlds | Protocol 2: memory palaces (new) |
|---|---|---|
| Places | 6 abstract 3D worlds | 10 familiar places: Family Home, Kitchen, Classroom, Office, Market Street, Park Garden, Train Station, Harbor Beach, Museum Hall, Forest Campsite |
| One move | landmark, gesture, camera view, harmonic | leave a thing at a station and make it act: station, thing, action, camera view, tint |
| Per move | 24 × 6 × 8 × 4 = `4,608` states | 24 × 24 × 6 × 8 × 4 = `110,592` states |
| Optional rhythm | brisk, steady or measured pause between moves | same |
| Status | kept byte for byte for existing keys | used for new keys |

Each palace has 24 stations along a numbered clockwise walk, grouped in 4 zones of 6, and 24 things that belong there. Actions are Stand, Spin, Hop, Topple, Grow and Float; tints are Gold, Rose, Sea and Leaf. You study a journey without a timer, practice it blind against the clock, then enroll. The design follows the method of loci used by memory competitors; see the [research notes](docs/research/memory-palace.md) and [ADR-0004](docs/adr/ADR-0004-memory-palace-protocol-v2.md).

## The numbers

A Rust and WebAssembly core (`crates/pazzle-core`) canonicalizes every sequence, computes a bias-adjusted effective entropy, and models the exponential lockout. A Node.js verifier stores only peppered Argon2id verifiers (`64 MiB`, `3 passes`) with per-account 256-bit salts, and encrypts account metadata with AES-256-GCM.

All figures below come from `make math-tables`, which runs the built `public/wasm/pazzle_core.wasm` (SHA-256 `7e74f7f9f74535535dea574f566eb486cb20438ea804ba88b4e07424d1f71b95`).

| Moves | Protocol 1 ceiling | Protocol 2 ceiling | Protocol 1 + rhythm | Protocol 2 + rhythm | Protocol 2 as random ASCII-95 password |
|---:|---:|---:|---:|---:|---:|
| 6 | `75.60 bits` | `103.85 bits` | `83.53 bits` | `111.78 bits` | 15.8 chars |
| 8 | `99.94 bits` | `137.36 bits` | `111.04 bits` | `148.46 bits` | 20.9 chars |
| 10 | `124.28 bits` | `170.87 bits` | `138.55 bits` | `185.14 bits` | 26.0 chars |
| 16 | `197.30 bits` | `271.40 bits` | `221.08 bits` | `295.17 bits` | 41.3 chars |

Ceilings assume uniformly random choices. People do not choose that way, so Pazzle scores each sequence with a lower effective estimate that discounts common shortcuts (a still camera, one gesture, walking the stations in numbered order, reusing the same things) and rejects enrollment below the policy floor. Over 10,000 random 8-move sequences each, the mean effective score was `85.01 bits` for protocol 1 and `119.34 bits` for protocol 2. A careless palace journey that walks the stations in order with one action, view and tint scores `65.88 bits`: it clears the 60-bit Enterprise floor but not the 78-bit High Assurance floor.

Under the default Enterprise Standard policy (3 grace attempts, `2 s` doubling to a `24 h` cap, `24 h` quiet auto-reset), an online attacker using the best burst-and-reset timing gets at most `533,810` guesses in 100 years, which gives a breach probability of `4.630 × 10^-13` at the 60-bit floor. Full tables, proofs, the 10,000-trial Monte Carlo and the limits of the model are in [docs/mathematical-proof.md](docs/mathematical-proof.md).

## Quickstart

Prerequisites: Node.js `>= 24.7.0` (tested on `v26.8.2`; it needs the built-in `node:sqlite` and `crypto.argon2Sync`), npm, and Podman if you rebuild the WebAssembly core. A built `public/wasm/pazzle_core.wasm` is committed.

```sh
# 1. Install dependencies
npm ci

# 2. Optional: rebuild the Rust/WASM core inside Podman
make rust-image
make build-wasm

# 3. Build the web app
npm run build

# 4. Run the tests
npm run test:coverage
make test-rust

# 5. Start the local server on 127.0.0.1:8787
npm run server
```

Open `http://127.0.0.1:8787/` for the app or `http://127.0.0.1:8787/docs/` for the interactive guide.

To serve everything under one path segment (for example behind a reverse proxy), set `PAZZLE_BASE_PATH`: `PAZZLE_BASE_PATH=pazzle npm run server` serves the app at `http://127.0.0.1:8787/pazzle/` and the guide at `/pazzle/docs/`. See [installation](docs/installation.md#serving-under-a-base-path).

## Component status

| Component | Path | Status | Verification |
|---|---|---|---|
| Rust/WASM core, protocols 1 and 2 | `crates/pazzle-core/` | `IMPLEMENTED` | `make test-rust` in Podman; the built WASM reports `2.0.0` and evaluated more than 120,000 sequences for the math doc |
| Protocol 1 byte-for-byte compatibility | `tests/regression/v1-compat.test.ts` | `IMPLEMENTED` | 396 routes compared against the archived 1.0.0 WASM |
| Node.js verifier, SQLite, protocol per account | `server/` | `IMPLEMENTED` | `tests/functional/protocol-v2-flow.test.ts` enrolls and signs in with both protocols |
| 3D shape worlds and memory palaces | `src/scenes/` | `IMPLEMENTED` | Vitest suites under `tests/unit/` |
| Web app: study, blind practice, enroll, sign in, live entropy panel, Math & Lockout Lab | `src/` | `IMPLEMENTED` | Strict CSP, zero unsafe DOM sinks, light and dark themes |
| Exponential backoff with quiet auto-reset | `crates/pazzle-core/src/lockout.rs`, `server/lockout.ts` | `IMPLEMENTED` | Unit, functional and regression tests |
| Interactive documentation | `docs/site/` | `IMPLEMENTED` | Strict CSP, search, expand and collapse, SVG charts |

## Documentation

- [Interactive guide](docs/site/index.html) (served at `/docs/`)
- [User guide](docs/user-guide.md) · [Installation](docs/installation.md) · [Developer guide](docs/developer-guide.md)
- [Architecture](docs/architecture.md) · [API and wire protocol](docs/api-reference.md) · [Threat model](docs/threat-model.md)
- [Mathematical proof](docs/mathematical-proof.md) · [Memory research notes](docs/research/memory-palace.md)
- Architecture decisions: [ADR-0001](docs/adr/ADR-0001-stack-and-wasm.md), [ADR-0002](docs/adr/ADR-0002-cryptographic-persistence.md), [ADR-0003](docs/adr/ADR-0003-lockout-and-entropy-model.md), [ADR-0004](docs/adr/ADR-0004-memory-palace-protocol-v2.md)
- [Security policy](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)
