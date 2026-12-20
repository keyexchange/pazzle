# Developer Guide (`v1.0.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

## Repository Layout

```text
crates/pazzle-core/     Pure-Rust WASM cryptographic, entropy, and lockout engine
server/                 Node.js verifier, SQLite WAL store, Argon2id/AES-GCM crypto, HTTP app
src/                    Vanilla TypeScript SPA, Three.js 3D engine, safe DOM helpers, WASM loader
public/                 Brand SVG/PNG/ICO assets, mascot, avatars, manifest, pazzle_core.wasm
docs/                   Markdown guides, mathematical proof, threat model, ADRs
docs/site/              Standalone strict-CSP interactive HTML documentation SPA
tests/                  Unit, functional, regression, and security Vitest suites
```

## Rust/WASM ABI Contract

`crates/pazzle-core` uses a zero-pointer, thread-local byte-buffer WebAssembly ABI (`pazzle_input_clear`, `pazzle_input_push`, `pazzle_eval_payload`, `pazzle_output_len`, `pazzle_output_byte`) plus pure scalar math exports (`pazzle_version_packed`, `pazzle_states_per_move`, `pazzle_combinatorial_bits`, `pazzle_quantize_sector`, `pazzle_quantize_cadence`, `pazzle_lockout_delay_ms`, `pazzle_max_attempts`).

This design keeps every domain module (`canonical`, `crypto_bridge`, `entropy`, `lockout`) free of unsafe memory access and compiles with zero external Rust crates and zero `build.rs` scripts.

### Canonical Wire Format (`pazzle_eval_payload`)

```text
[0]        scene_id (u8, 0..5)
[1]        use_cadence (u8, 0 or 1)
[2..6]     duration_ms (u32 big-endian, <= 10000)
[6..8]     tenant_len (u16 big-endian)
[8..8+T]   tenant_id (UTF-8 bytes)
[..+2]     user_len (u16 big-endian)
[..+U]     username (UTF-8 bytes)
[..+1]     move_count (u8, 6..16)
[..+5*k]   k moves x 5 bytes: [node, verb, sector, harmonic, cadence]
```

## Testing & 100% Coverage Workflow

```bash
# TypeScript strict typecheck
npm run typecheck

# Full unit, functional, regression, and security tests with 100% V8 coverage thresholds
npm run test:coverage

# Rust unit tests in Podman
make test-rust

# Static host compile check (zero build.rs)
cargo check --workspace --tests
```

Every TypeScript file under `src/` and `server/` (excluding type-only declarations and the `server/index.ts` CLI entrypoint) is held to `100.0%` line, statement, function, and branch coverage with zero skipped tests and zero tautological assertions.
