# Changelog

All notable changes to Pazzle are documented here following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and SemVer 2.0.0.

**Author:** Prof Ash (`ash@keyexchange.org`)

## [2.0.0] - 2026-12-20

This release builds on 1.0.0. Most of 1.1.0 was rolled back (see below) and its useful parts were kept.

### Added

- **Memory-palace journeys (protocol 2).** Ten familiar 3D places (Family Home, Kitchen, Classroom, Office, Market Street, Park Garden, Train Station, Harbor Beach, Museum Hall, Forest Campsite), each with 24 stations along a numbered clockwise walk in 4 zones of 6 and 24 things that belong there. A move leaves a thing at a station and gives it an action (Stand, Spin, Hop, Topple, Grow, Float), a camera view and a tint (Gold, Rose, Sea, Leaf), with optional rhythm. 110,592 states per move, against 4,608 in protocol 1. Design: [ADR-0004](docs/adr/ADR-0004-memory-palace-protocol-v2.md).
- Protocol 2 canonical bytes (leading byte `0x02`, 6 bytes per move), validation, and an effective-entropy estimate with two new discounts: steps that follow the numbered walk, and things used again.
- New WASM exports `pazzle_palace_states_per_move`, `pazzle_palace_combinatorial_bits` and `pazzle_eval_palace_payload`; `pazzle_version_packed` reports `2.0.0`.
- Server: `protocol: 1 | 2` inside each submitted sequence (missing means 1), scene range 0..9 for protocol 2, `INVALID_PROTOCOL` error, protocol stored per account through an idempotent SQLite migration, and rotation that can move an account between protocols. A sign-in with the wrong protocol fails like a wrong sequence.
- `GET /api/health` reports `palaceStatesPerMove` and `protocols`.
- `PAZZLE_BASE_PATH` serves the app, API and docs under one lowercase path segment; the bare prefix redirects (308) to the prefix with a trailing slash and nothing outside the prefix is served. With `PAZZLE_SECURE_COOKIES=1`, cookies use the `__Secure-` prefix with `Path=/<base>/` under a base path, and `__Host-` with `Path=/` at the root.
- `/docs` (and `/<base>/docs`) redirect (308) to the trailing-slash form so relative links in the guide resolve.
- "Walk the route" replay of a journey in the palace.
- [Memory research notes](docs/research/memory-palace.md) with live-verified citations on the method of loci, competitive memory practice and learning science, and how Pazzle applies them.
- `make math-tables` and `make math-tables-write`, which print every table in the math doc from the built WASM (and refresh the doc), with a seeded 10,000-trial Monte Carlo per cohort and self-checks against the WASM.
- Protocol 1 compatibility test that compares 396 routes byte for byte against the archived 1.0.0 WASM.

### Restored from 1.0.0

- The perspective 3D view with orbit camera, lighting, sky, particles, pulse rings and the 3D move trail.
- The live entropy panel beside the scene while you compose.
- The Math & Lockout Lab as a top-level tab (now covering both protocols).
- The full [mathematical proof](docs/mathematical-proof.md): state space, per-move cardinality, verified tables, bias-adjusted min-entropy, Monte Carlo, the burst-and-reset lockout theorem, the offline Argon2id table and the Fitts budget, now with parallel protocol 2 sections. Every table is regenerated from the built WASM.
- The 1.0.0 documentation set (architecture, API, threat model, developer and installation guides), updated for 2.0.0.

### Kept from 1.1.0

- Untimed study, then blind timed practice that is checked locally without using a sign-in attempt, then enroll.
- The procedural figure kit as a starting point for palace things.

### Removed (rolled back from 1.1.0)

- The flat orthographic diorama of 24 figurines that replaced the 3D orbit view.
- The removal of the live entropy panel and the move of the Lab into the footer.
- The shortened math document.
- Room names layered over the shape-world landmark numbers, and the former-landmark lookup.

### Changed

- The WASM core is rebuilt with `make build-wasm` (Podman) and committed at `public/wasm/pazzle_core.wasm`.
- The Node.js requirement is `>= 24.7.0`.

## [1.1.0] - 2026-12-20

Rolled back in 2.0.0, except for the parts listed under "Kept from 1.1.0".

### Added

- Four persistent rooms with six named figures each, keyboard controls, a portrait fallback for unavailable 3D and a former landmark lookup for all six worlds.
- Untimed study and route review, followed by timed recall. Practice compares moves locally without submitting the route or using a sign-in attempt.
- Gesture-specific motions and harmonic rings for visual feedback. Reduced motion keeps the figures still. A rhythm check catches routes whose shortest possible pauses exceed ten seconds.

### Changed

- The memory palace reused the existing world and landmark numbers. New names and room switches did not add fields to a saved move.
- Create key checked recall before opening the account form. Sign in went straight to timed entry.

## [1.0.0] - 2026-12-20

### Added

- Six interactive procedural 3D WebGL2 worlds (`Celestial Orrery`, `Kyoto Lantern Courtyard`, `Clockwork Prism Vault`, `Bioluminescent Reef Trench`, `Northern Lights Ridge`, `Botanical Glasshouse`), each with 24 sculpted landmarks, orbital camera quantization, 3D move trail and keyboard navigation.
- Pure-Rust WebAssembly core (`crates/pazzle-core`, compiled to `public/wasm/pazzle_core.wasm`) implementing FIPS 180-4 SHA-256, RFC 2104 HMAC-SHA256, constant-time equality, sequence canonicalization, human-bias-adjusted effective min-entropy and exponential backoff lockout math.
- Node.js verification server (`server/`) backed by `node:sqlite` WAL persistence, Argon2id (`64 MiB`, `3 passes`) credential hashing, AES-256-GCM encrypted metadata, single-use challenge nonces, HttpOnly session cookies, CSRF double-submit verification, per-IP rate limiting and audit logging.
- Built-in retry lockout with exponential backoff and automatic quiet-window reset across three policy profiles (`Enterprise Standard`, `High Assurance`, `Interactive Demo Window`).
- Light and dark themes, WCAG 2.2 AA accessibility controls, `prefers-reduced-motion` support, brand logo, favicons, web manifest, mascot and avatars.
- Mathematical proof, threat model, three ADRs, Markdown documentation and a strict-CSP interactive documentation site under `docs/site/`.
