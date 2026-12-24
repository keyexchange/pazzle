# Changelog

All notable changes to Pazzle are documented here following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and SemVer 2.0.0.

**Author:** Prof Ash (`ash@keyexchange.org`)

## [Unreleased]

### Added

- **Embeddable sign-in.** `npm run build` also writes `dist/embed/pazzle.js`, a module whose `mountPazzle(host, options)` shows one palace inside another page on the same origin, to enroll or sign in. See [installation](docs/installation.md#embedding-sign-in-in-another-page).

### Fixed

- Behind a reverse proxy, all visitors to the Node.js server shared one rate limit, so one of them could use it up for everyone. Set `PAZZLE_PROXY_HOPS` to the number of proxies in front of the server to limit each visitor separately. See [installation](docs/installation.md#running-behind-a-reverse-proxy).
- Expired challenges, sessions and generator attempts are now deleted instead of being kept forever, and the Node.js rate limiter forgets addresses that have gone quiet. Cloudflare deployments should apply `0003_expiry_indexes.sql`.
- Sign-in and other requests no longer stay blocked with "Missing or invalid CSRF protection token" after the CSRF cookie expires or another tab replaces it. The client fetches a new token and retries once.
- Closing a 3D scene now frees its WebGL context at once, so opening many scenes no longer makes the browser drop the oldest ones.
- A request path that is not a valid URL no longer stops the Node.js server. It now gets `400 INVALID_URL`.
- The lockout policy setting no longer accepts names such as `constructor`, which made every request for the account fail. Accounts already in that state work again, under the `enterprise` policy.

## [2.2.0] - 2026-12-22

### Added

- **Random journey.** A new card on the Generate tab builds a fully random journey for a chosen target strength (64, 80, 100, 128, 160, 192 or 256 bits; default 128) using the browser CSPRNG (`crypto.getRandomValues`) with unbiased rejection sampling for every field: palace 0..9 (when "Random place" is chosen), station 0..23, thing 0..23, action 0..5, view 0..7 and tint 0..3. Rhythm is off. The move count is `max(6, ceil(target / log2(110,592)))`, capped at 16.
- **Honest strength display.** The card shows the true entropy of the draw (the core's combinatorial bits, which include `log2(10)` for a random palace; without it when the place is kept) next to the live strength meter's bias-adjusted estimate, with a one-line explanation of the difference.
- **Study card.** Numbered moves in plain words, a one-line story per move, **Show me the walk** in the 3D scene, and explicit **Copy study card** (30 s clipboard auto-clear) and **Save .txt**, with a warning that the card is as sensitive as the password.
- **Use this journey and generate.** Loads the journey into the Generate scene and runs the existing pipeline (canonical bytes, OPRF, Argon2id, BLAKE3). A pending generator takes it as the setup journey; an active generator derives as usual and the key check shows whether it matches. Signed-out users, or users without a generator, get a plain explanation and can still study and save the journey.
- **Suggest a random journey** on the Enroll study step loads a random journey as the study journey (and turns rhythm off).
- Math tables: a new random journey table in `docs/mathematical-proof.md` section 8, printed by `make math-tables` from the app's own generator.
- Tests: rejection sampling bounds and chi-square bias checks, move-count math against the core, a check that `Math.random` is never used, UI tests for the card, and a functional test proving that a random journey and the same journey placed by hand give the same BLAKE3 output (and that one changed camera view does not).

### Changed

- Bumped SemVer to `2.2.0` in lockstep across `VERSION`, `package.json`, the Cargo workspace, the WASM version export (`pazzle_version_packed` = `0x00020200`, so `/api/health` reports `wasmCoreVersion: "2.2.0"`), the server, the Cloudflare worker, the Podman image tag and the docs. No Rust logic changed: the 24 Rust tests (RFC 9497, RFC 9106 and BLAKE3 vectors) pass, with only the two version-number assertions updated, and every math table is identical. The crate version is part of the compiled output, so the rebuilt `pazzle_core.wasm` has a new SHA-256, `b1bd034c15052f56da29dc40213e0db1a4b91f0a78d951d8b3caa2a50daefe80` (206,559 bytes; built in Podman from a clean target directory, twice, with the same result). A clean build of the 2.1.0 source still reproduces the old `b5800d13118c19208c0daf75d95a41fce4c766f2065abd18d01e2a8cf0385f18`.
- Upgraded the `happy-dom` test dependency from `18.0.1` to `^21.0.4`; all tests pass with it.
- `/api/health` and the server start-up line read the app version from `src/core/version.ts`.

### Fixed

- The 30 s clipboard clear for a copied password, hash or study card is no longer cancelled by editing the organization or username, Clear secret, signing out or deleting the account. If you close the tab before the 30 seconds are up, the clipboard is left as it is; clear it yourself.

## [2.1.0] - 2026-12-20

### Added

- **Password generator (`Generate` tab and `ADR-0006`).** Converts a memorized palace journey (rhythm forced off, untimed) into a deterministic site-specific 256-bit **BLAKE3** password or token using RFC 9497 blinded OPRF (`ristretto255-SHA512`), client-side RFC 9106 Argon2id (`64 MiB`, `3` passes, `p = 1`) salted with a persistent per-account 256-bit seed, and BLAKE3 `derive_key` separated by normalized website/label and rotation counter.
- **Copy, see, and save controls.** Hidden by default with a See/Hide toggle, Copy with 30 s best-effort auto-clear, and explicit plain-text `.txt` Save (Blob + `URL.createObjectURL` + immediate revoke, never automatic) for both the chosen format (`hex64`, `b64url43`, `strong32`, `alnum20`) and the full 64-hex 256-bit BLAKE3 hash.
- **Optional Google Authenticator (RFC 6238 TOTP).** Enforced on the server before OPRF evaluation (SHA-1, 6 digits, 30 s, ±1 step, step-reuse rejection), locally rendered SVG QR code (no external QR service), AES-256-GCM encrypted secret at rest, and 8 hashed one-time recovery codes.
- **Personal visual marker & 2-word key check.** Deterministic visual cue (palace, thing, glow, path stations, 8-hex tag) derived from the per-account seed, plus a 16-bit 2-word key-check phrase derived from the root key.
- **Generator API endpoints.** `/api/generator/{status,setup,evaluate,confirm,export,disable}` with separate exponential lockout, unconfirmed-attempt counting, and deterministic decoys for unknown accounts.
- **Math & Lockout Lab collision bounds.** Live WASM-computed birthday collision bounds (`n^2 / 2^(b+1)`) across `10^9` to `10^18` outputs for `hex64`/`b64url43`, `strong32`, and `alnum20`.
- **Cloudflare Pages + D1 adapter (`deploy/cloudflare/`, `scripts/`).** Deploys `pazzle.org` using `pazzle_core.wasm` (zero imports, ~80 KiB gzipped), D1 schema `0001_pazzle_schema.sql`, D1 rate limiting, `www.` and `/docs` 308 redirects, `__Host-` cookies, strict CSP + HSTS, and WebCrypto `PBKDF2-SHA256` (100,000 iterations) for sign-in verifiers (generator Argon2id remains client-side).
- **Official cryptographic test vectors.** BLAKE3 `test_vectors.json`, RFC 9106 §5.3 Argon2id, RFC 9497 Appendix A.1.1 OPRF, and RFC 6238 Appendix B TOTP (6/6 SHA-1 vectors).

### Changed

- Removed remaining `(Rust/WASM)` labels from the Live strength UI and aligned `"Practise"` spelling to US `"Practice"`.
- Bumped SemVer to `2.1.0` across workspace, WASM (`0x00020100`), server, docs, and Podman image tag.
- Pinned vetted Rust crates (`voprf = "=0.5.0"`, `argon2 = "=0.6.0"`, `blake3 = "=1.8.9"`, `qrcode = "=0.15.0"`, `rand_core = "=0.6.4"`, `zeroize = "=1.9.2"`) and updated `make check-rust` to run inside Podman.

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
