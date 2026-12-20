# Contributing to Pazzle (`v2.1.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

Thank you for contributing. Keep changes focused, tested and free of private environment details.

## Workflow

1. Use Jujutsu (`jj`) on the `main` bookmark.
2. Bump versions in lockstep following SemVer 2.0.0: `VERSION`, `package.json` and the root of `package-lock.json`, `Cargo.toml` and `Cargo.lock`, the `Makefile` image tag, the server `version` literal, `pazzle_version_packed` in the Rust core, tests, `README.md`, `CHANGELOG.md` and the `docs/site/` badge.
3. Keep `crates/pazzle-core` free of `unsafe` blocks (`#![deny(unsafe_code)]`, `#![forbid(unsafe_code)]` on domain modules) and pin only audited cryptographic crates exactly (see `docs/adr/ADR-0006-key-derivation.md`). Build and test it only through `make rust-image`, `make check-rust`, `make test-rust` and `make build-wasm` (Podman).
4. Never change the meaning of protocol 1 bytes. `tests/regression/v1-compat.test.ts` must keep passing against `tests/fixtures/pazzle_core_v1.0.0.wasm`.
5. Never reorder palaces, stations or things in a released version; the order is part of the protocol 2 wire format.
6. Keep the frontend free of frameworks, inline scripts, unsafe DOM sinks (`innerHTML`) and blocking dialogs (`alert`, `confirm`, `prompt`).
7. Keep 100% line, statement, function and branch coverage in Vitest, and passing Rust tests.
8. After rebuilding the WASM, run `make math-tables-write` so the math doc matches the binary. Do not edit the generated tables by hand.
9. Write user-facing text in plain English: sentence case, no hype words, no emojis.

## Verification commands

```sh
npm run typecheck
npm run test:coverage
make test-rust
make build
make math-tables > /dev/null
```
