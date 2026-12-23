# Pazzle (`v2.2.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)  
**Version:** `2.2.0` (SemVer 2.0.0)  
**Live:** [https://pazzle.org](https://pazzle.org) (with `https://keyexchange.org/pazzle` redirecting there)  
**License:** [MIT](LICENSE)

Pazzle is an open-source research prototype that runs locally or at `pazzle.org` and replaces a typed password with a short journey you remember. You pick a 3D place, then perform 6 to 16 moves within 10 seconds. By a Fitts's-law estimate (not a measurement), a practiced 6-move palace journey takes roughly 5 to 10 seconds, because each palace move needs two pointing steps (a thing and a station); longer journeys may not fit in the 10-second window without practice. It is for people who want to explore memorable, spatial sign-in and for developers who want a small, fully tested reference for the cryptography and lockout math behind it. No user study or production security review has been done; use test identities only.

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

All figures below come from `make math-tables`, which runs the built `public/wasm/pazzle_core.wasm` (SHA-256 `b1bd034c15052f56da29dc40213e0db1a4b91f0a78d951d8b3caa2a50daefe80`).

| Moves | Protocol 1 ceiling | Protocol 2 ceiling | Protocol 1 + rhythm | Protocol 2 + rhythm | Protocol 2 as random ASCII-95 password |
|---:|---:|---:|---:|---:|---:|
| 6 | `75.60 bits` | `103.85 bits` | `83.53 bits` | `111.78 bits` | 15.8 chars |
| 8 | `99.94 bits` | `137.36 bits` | `111.04 bits` | `148.46 bits` | 20.9 chars |
| 10 | `124.28 bits` | `170.87 bits` | `138.55 bits` | `185.14 bits` | 26.0 chars |
| 16 | `197.30 bits` | `271.40 bits` | `221.08 bits` | `295.17 bits` | 41.3 chars |

Ceilings assume uniformly random choices. People do not choose that way, so Pazzle scores each sequence with a lower effective estimate that discounts common shortcuts (a still camera, one gesture, walking the stations in numbered order, reusing the same things) and rejects enrollment below the policy floor. Over 10,000 random 8-move sequences each, the mean effective score was `85.01 bits` for protocol 1 and `119.34 bits` for protocol 2. A careless palace journey that walks the stations in order with one action, view and tint scores `65.88 bits`: it clears the 60-bit Enterprise floor but not the 78-bit High Assurance floor.

Under the default Enterprise Standard policy (3 grace attempts, `2 s` doubling to a `24 h` cap, `24 h` quiet auto-reset), an online attacker using the best burst-and-reset timing gets at most `533,810` guesses in 100 years, which gives a breach probability of `4.630 × 10^-13` at the 60-bit floor. Full tables, proofs, the 10,000-trial Monte Carlo and the limits of the model are in [docs/mathematical-proof.md](docs/mathematical-proof.md).

## Password generator (`v2.1.0`)

Version 2.1.0 adds a **Generate** tab that turns a memorized palace journey into a deterministic, site-specific 256-bit **BLAKE3** password or token you can paste into other websites (copy with 30 s auto-clear, see/hide toggle, and explicit `.txt` save):

1. Canonical protocol 2 encoding with rhythm forced off and no 10-second cutoff.
2. Blinded server-assisted **OPRF** (RFC 9497, `ristretto255-SHA512`) so the server never sees your generator journey and can rate-limit guesses.
3. Optional **Google Authenticator** (RFC 6238 TOTP, SHA-1, 6 digits, 30 s, ±1 step, step-reuse rejection, locally rendered SVG QR code, 8 hashed one-time recovery codes) enforced on the server before OPRF evaluation.
4. Client-side **Argon2id** (RFC 9106, `64 MiB`, `3` passes, `p = 1`) salted with a persistent per-account 256-bit seed (surfaced as a deterministic personal visual marker in the UI).
5. **BLAKE3** `derive_key` separated by normalized website/label and rotation counter (`hex64`, `b64url43`, `strong32`, and `alnum20` with a below-128-bit warning; the full 64-hex BLAKE3 hash is always available).

Birthday collision upper bound for 256-bit outputs is `P <= n^2 / 2^257` (`4.32 × 10^-42` across `10^18` outputs). Full details and limits are in [ADR-0006](docs/adr/ADR-0006-key-derivation.md).

## Random journey (`v2.2.0`)

Not sure what journey to pick? Version 2.2.0 adds a **Random journey** card to the **Generate** tab (and a smaller **Suggest a random journey** button on the Enroll study step). Choose a target strength (64, 80, 100, 128, 160, 192 or 256 bits; 128 by default) and whether to keep your current place or pick one at random. Pazzle then draws every station, thing, action, glow and camera view with the browser's `crypto.getRandomValues`, using rejection sampling so every value is equally likely.

| Target | Moves | True bits, place kept | True bits, random place |
|---:|---:|---:|---:|
| 64, 80 or 100 | 6 | `100.53` | `103.85` |
| 128 | 8 | `134.04` | `137.36` |
| 160 | 10 | `167.55` | `170.87` |
| 192 | 12 | `201.06` | `204.38` |
| 256 | 16 | `268.08` | `271.40` |

Because the draw is uniform, the true strength is the full combinatorial count; the card also shows the live strength meter's lower estimate and explains why it is lower (the meter assumes a person chose the journey). The card lists each move in plain words with a one-line story to help you remember it, can walk the route in the 3D scene, and can copy or save a study card. **Use this journey and generate** runs the normal generator pipeline, so replaying the same journey by hand later gives exactly the same BLAKE3 output. Anyone who sees the study card can rebuild your password, and rolling again discards the old journey. The Rust/WASM core only changed its version number (`wasmCoreVersion` is now `2.2.0`); its cryptography and math are the same. Details: [user guide](docs/user-guide.md) and [mathematical proof, section 8](docs/mathematical-proof.md).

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
| Rust/WASM core, protocols 1, 2 and generator | `crates/pazzle-core/` | `IMPLEMENTED` | `make test-rust` in Podman; 24 tests incl. RFC 9497, RFC 9106, and BLAKE3 vectors; core version `2.2.0` |
| Password generator & TOTP API | `server/generatorService.ts`, `server/totp.ts` | `IMPLEMENTED` | RFC 6238 Appendix B (6/6 vectors), HTTP end-to-end tests with lockout, decoys, and recovery codes |
| Random journey generator | `src/core/randomJourney.ts`, `src/ui/randomJourneyUi.ts` | `IMPLEMENTED` | Rejection-sampling bias tests, UI tests, and `tests/functional/random-journey-flow.test.ts` (random journey and the same journey placed by hand give the same BLAKE3 output) |
| Cloudflare Pages + D1 worker | `deploy/cloudflare/` | `IMPLEMENTED` | Live deployment for `pazzle.org`; sign-in uses WebCrypto PBKDF2-SHA256 (100k), generator Argon2id stays client-side |
| Protocol 1 byte-for-byte compatibility | `tests/regression/v1-compat.test.ts` | `IMPLEMENTED` | 396 routes compared against the archived 1.0.0 WASM |
| Node.js verifier, SQLite, protocol per account | `server/` | `IMPLEMENTED` | `tests/functional/protocol-v2-flow.test.ts` enrolls and signs in with both protocols |
| 3D shape worlds and memory palaces | `src/scenes/` | `IMPLEMENTED` | Vitest suites under `tests/unit/` |
| Web app: study, blind practice, enroll, sign in, live entropy panel, Math & Lockout Lab | `src/` | `IMPLEMENTED` | Strict CSP, zero unsafe DOM sinks, light and dark themes |
| Embeddable sign-in | `src/embed/` | `IMPLEMENTED` | `tests/unit/embed.test.ts`; see [installation](docs/installation.md#embedding-sign-in-in-another-page) |
| Exponential backoff with quiet auto-reset | `crates/pazzle-core/src/lockout.rs`, `server/lockout.ts` | `IMPLEMENTED` | Unit, functional and regression tests |
| Interactive documentation | `docs/site/` | `IMPLEMENTED` | Strict CSP, search, expand and collapse, SVG charts |

## Documentation

- [Interactive guide](docs/site/index.html) (served at `/docs/`)
- [User guide](docs/user-guide.md) · [Installation](docs/installation.md) · [Developer guide](docs/developer-guide.md)
- [Architecture](docs/architecture.md) · [API and wire protocol](docs/api-reference.md) · [Threat model](docs/threat-model.md)
- [Mathematical proof](docs/mathematical-proof.md) · [Memory research notes](docs/research/memory-palace.md)
- Architecture decisions: [ADR-0001](docs/adr/ADR-0001-stack-and-wasm.md), [ADR-0002](docs/adr/ADR-0002-cryptographic-persistence.md), [ADR-0003](docs/adr/ADR-0003-lockout-and-entropy-model.md), [ADR-0004](docs/adr/ADR-0004-memory-palace-protocol-v2.md), [ADR-0006](docs/adr/ADR-0006-key-derivation.md)
- [Security policy](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)
