# Pazzle (`v1.0.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)  
**Version:** `1.0.0` (SemVer 2.0.0)  
**License:** MIT

Pazzle replaces typed text passwords with short, repeatable 3D spatial-action sequences. A user picks one of six interactive 3D worlds and plays 6 to 16 discrete moves within a 10-second window. Every move combines a 3D landmark, an interaction gesture, an orbital camera vantage sector, a harmonic modifier, and optional inter-move cadence timing.

A Rust and WebAssembly core (`crates/pazzle-core`) canonicalizes each sequence, computes bias-adjusted minimum entropy, and models exponential backoff lockout. A Node.js verifier persists credentials in SQLite using per-account 256-bit salts, HMAC-SHA256 server peppering, Argon2id (`64 MiB`, `3 passes`), and AES-256-GCM encrypted account metadata.

## Why 10 Seconds Beats Traditional Passwords

Each move inside a Pazzle 3D world encodes `4,608` discrete states (`24` landmarks × `6` gestures × `8` camera sectors × `4` harmonic tiers), yielding `12.17 bits/move` before timing, plus `2.58 bits` for secret scene selection (`6` worlds).

| Sequence Length | Typical Play Time | Spatial+Verb Space | Spatial+Verb + Cadence | Equivalent Random ASCII-95 Password | 100-Year Online Breach Risk (Enterprise Policy) |
|---:|---:|---:|---:|---:|---:|
| 6 moves | ~5.1 s | `75.60 bits` (`5.74 × 10^22`) | `83.53 bits` (`1.40 × 10^25`) | 11.5 – 12.7 chars | `≤ 9.30 × 10^-18` |
| 8 moves | ~6.8 s | `99.94 bits` (`1.22 × 10^30`) | `111.04 bits` (`2.67 × 10^33`) | 15.2 – 16.9 chars | `≤ 4.38 × 10^-25` |
| 10 moves | ~8.5 s | `124.28 bits` (`2.59 × 10^37`) | `138.55 bits` (`5.10 × 10^41`) | 18.9 – 21.1 chars | `≤ 2.07 × 10^-32` |
| 16 moves | ~9.8 s | `197.30 bits` (`2.48 × 10^59`) | `221.08 bits` (`3.56 × 10^66`) | 30.0 – 33.6 chars | `≤ 2.16 × 10^-54` |

To prevent inflated strength scores when users keep the camera still or repeat a single gesture, the Rust/WASM engine also computes a conservative bias-adjusted effective min-entropy and rejects weak sequences at enrollment. Under the default Enterprise Standard policy (`60-bit` minimum effective entropy, `3` grace attempts, `2s` doubling up to a `24h` cap, `24h` quiet auto-reset), even an optimal burst-and-reset online attacker is bounded to `533,810` attempts over 100 years (`P ≤ 4.63 × 10^-13` at the `60-bit` floor).

Full proofs and 10,000-trial Monte Carlo verification live in [docs/mathematical-proof.md](docs/mathematical-proof.md).

## Quickstart

Prerequisites: Node.js `>= 24.0.0` (tested on `v26.8.2`), npm, and Podman (or Rust with the `wasm32-unknown-unknown` target) if rebuilding the WebAssembly binary.

```bash
# 1. Install TypeScript dependencies
npm install

# 2. (Optional) Rebuild the Rust/WASM core inside Podman
make rust-image
make build-wasm

# 3. Build the vanilla TypeScript SPA
npm run build

# 4. Run the full test suite with 100% coverage verification
npm run test:coverage
make test-rust

# 5. Start the Pazzle server on 127.0.0.1:8787
npm run server
```

Open `http://127.0.0.1:8787/` for the interactive 3D application, or `http://127.0.0.1:8787/docs/` for the standalone interactive documentation site.

## Component Status

| Component | Path | Status | Verification |
|---|---|---|---|
| Rust + WebAssembly Core (`pazzle-core`) | `crates/pazzle-core/` | `IMPLEMENTED` | `cargo test` in Podman + live Node/Browser `pazzle_core.wasm` |
| 3D WebGL2 Scene Engine (6 worlds, 24 nodes each) | `src/scenes/` | `IMPLEMENTED` | Vitest 100% coverage + live Chrome WebGL2 render |
| Vanilla TypeScript SPA (Enroll, Sign In, Lab, Vault) | `src/` | `IMPLEMENTED` | Strict CSP, zero unsafe DOM sinks, light/dark, WCAG 2.2 AA |
| Node.js Verifier + SQLite Persistence (`Argon2id` + `AES-256-GCM`) | `server/` | `IMPLEMENTED` | Parameterized SQL, CSRF, HttpOnly cookies, rate limiting |
| Exponential Backoff Lockout + Quiet Auto-Reset | `crates/pazzle-core/src/lockout.rs`, `server/lockout.ts` | `IMPLEMENTED` | Unit, functional, regression, and burst-adversary bounds |
| Interactive Documentation SPA | `docs/site/` | `IMPLEMENTED` | Strict CSP, instant search, expand/collapse all, SVG charts |

## Documentation

- **Interactive Documentation SPA:** [docs/site/index.html](docs/site/index.html) (served live at `/docs/`)
- **Formal Mathematical Proof:** [docs/mathematical-proof.md](docs/mathematical-proof.md)
- **System Architecture:** [docs/architecture.md](docs/architecture.md)
- **Threat Model:** [docs/threat-model.md](docs/threat-model.md)
- **User Guide:** [docs/user-guide.md](docs/user-guide.md)
- **Installation Guide:** [docs/installation.md](docs/installation.md)
- **Developer Guide:** [docs/developer-guide.md](docs/developer-guide.md)
- **API & Wire Protocol Reference:** [docs/api-reference.md](docs/api-reference.md)
- **Architecture Decision Records:** [ADR-0001](docs/adr/ADR-0001-stack-and-wasm.md), [ADR-0002](docs/adr/ADR-0002-cryptographic-persistence.md), [ADR-0003](docs/adr/ADR-0003-lockout-and-entropy-model.md)
- **Security Policy:** [SECURITY.md](SECURITY.md)
- **Contributing:** [CONTRIBUTING.md](CONTRIBUTING.md)
- **Changelog:** [CHANGELOG.md](CHANGELOG.md)
