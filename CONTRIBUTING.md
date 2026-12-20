# Contributing to Pazzle (`v1.0.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

Thank you for contributing to Pazzle. Keep changes focused, well-tested, and free of private environment details.

## Workflow

1. Use Jujutsu (`jj`) on the `main` branch to manage commits cleanly.
2. Bump versions in lockstep across `VERSION`, `package.json`, `Cargo.toml`, `README.md`, `CHANGELOG.md`, and `docs/site/index.html` following SemVer 2.0.0 (`MAJOR.MINOR.PATCH`).
3. Keep `crates/pazzle-core` free of `build.rs` scripts and `unsafe` blocks so cross-platform WASM compilation stays deterministic.
4. Keep frontend TypeScript free of frameworks, inline scripts, unsafe DOM sinks (`innerHTML`), and native blocking dialogs (`alert`, `confirm`, `prompt`).
5. Maintain `100.0%` line, statement, function, and branch coverage in Vitest plus passing Rust tests in `crates/pazzle-core`.

## Verification Commands

```bash
npm run typecheck
npm run test:coverage
make test-rust
make build
```
