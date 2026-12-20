# Changelog

All notable changes to Pazzle are documented here following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and SemVer 2.0.0.

## [1.0.0] - 2026-12-20

### Added

- Six interactive procedural 3D WebGL2 worlds (`Celestial Orrery`, `Kyoto Lantern Courtyard`, `Clockwork Prism Vault`, `Bioluminescent Reef Trench`, `Northern Lights Ridge`, `Botanical Glasshouse`), each with 24 sculpted landmarks, orbital camera quantization, 3D move trail, and keyboard navigation.
- Pure-Rust WebAssembly core (`crates/pazzle-core`, compiled to `public/wasm/pazzle_core.wasm`) implementing FIPS 180-4 SHA-256, RFC 2104 HMAC-SHA256, constant-time equality, sequence canonicalization, human-bias-adjusted effective min-entropy, and exponential backoff lockout math.
- Node.js verification server (`server/`) backed by `node:sqlite` WAL persistence, Argon2id (`64 MiB`, `3 passes`) credential hashing, AES-256-GCM encrypted metadata, single-use challenge nonces, HttpOnly session cookies, CSRF double-submit verification, per-IP rate limiting, and audit logging.
- Built-in retry lockout with exponential backoff and automatic quiet-window reset across three policy profiles (`Enterprise Standard`, `High Assurance`, `Interactive Demo Window`).
- Light and dark mode themes, WCAG 2.2 AA accessibility controls, `prefers-reduced-motion` support, custom brand logo, favicons, web manifest, mascot, and avatars.
- Formal mathematical proof, threat model, three ADRs, complete Markdown documentation suite, and strict-CSP interactive HTML documentation site under `docs/site/`.
