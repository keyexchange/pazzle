# Developer guide (`v2.2.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

## Repository layout

```text
crates/pazzle-core/     Pure-Rust WASM core: canonical bytes, SHA-256/HMAC, entropy, lockout (protocols 1 and 2)
server/                 Node.js verifier, SQLite WAL store, Argon2id/AES-GCM crypto, HTTP app
src/                    TypeScript web app, Three.js shape worlds and memory palaces, safe DOM helpers, WASM loader
src/scenes/palaces/     The ten palaces: stations, things and decor for each place
public/                 Brand assets, manifest and the built pazzle_core.wasm
docs/                   Markdown guides, mathematical proof, threat model, ADRs, research notes
docs/tools/             Math table generator and its saved output (run with make math-tables)
docs/site/              Standalone strict-CSP interactive documentation
tests/                  Unit, functional, regression and security Vitest suites
tests/fixtures/         pazzle_core_v1.0.0.wasm, the archived 1.0.0 build used by the compatibility test
```

## Rust/WASM ABI

`crates/pazzle-core` uses a byte-buffer WebAssembly ABI with no pointers (`pazzle_input_clear`, `pazzle_input_push`, `pazzle_output_len`, `pazzle_output_byte`) and two evaluation entry points: `pazzle_eval_payload` (protocol 1) and `pazzle_eval_palace_payload` (protocol 2). Scalar exports: `pazzle_version_packed` (`0x00020200`), `pazzle_states_per_move`, `pazzle_combinatorial_bits`, `pazzle_palace_states_per_move`, `pazzle_palace_combinatorial_bits`, `pazzle_quantize_sector`, `pazzle_quantize_cadence`, `pazzle_lockout_delay_ms`, `pazzle_max_attempts`.

Every domain module (`canonical`, `crypto_bridge`, `entropy`, `lockout`, `generator`, `wordlist`) forbids `unsafe` code. Starting in 2.1.0, `generator` pins audited crates (`voprf`, `argon2`, `blake3`, `qrcode`, `rand_core`, `zeroize`) whose build scripts run inside Podman (`ADR-0006`).

Use the TypeScript wrapper in `src/wasm/loader.ts` rather than the raw exports:

```ts
const wasm = await PazzleWasmEngine.fromBytes(bytes);
wasm.statesPerMove(2);                // 110592
wasm.combinatorialBits(8, false, 2);  // protocol 2 ceiling for 8 moves
wasm.evaluateSequence({ protocol: 2, sceneId: 0, useCadence: false, durationMs: 7000,
  tenantId: "acme", username: "alice", moves: [/* PalaceMove x 6..16 */] });
```

`supportsPalaces()` returns false for builds older than 2.0.0, and the protocol 2 methods throw a clear error on those builds.

### Evaluation payload

Both entry points read the same header; only the move width differs.

```text
[0]        scene_id (u8: 0..5 for protocol 1, 0..9 for protocol 2)
[1]        use_cadence (u8, 0 or 1)
[2..6]     duration_ms (u32 big-endian, <= 10000)
[6..8]     tenant_len (u16 big-endian)
[8..8+T]   tenant_id (UTF-8 bytes)
[..+2]     user_len (u16 big-endian)
[..+U]     username (UTF-8 bytes)
[..+1]     move_count (u8, 6..16)
protocol 1: k moves x 5 bytes: [node, verb, sector, harmonic, cadence]
protocol 2: k moves x 6 bytes: [locus, item, action, view, tint, cadence]
```

The core turns this into canonical bytes (`0x01` or `0x02`, scene, flags, k, moves; see the [API reference](api-reference.md#canonical-bytes)), the domain-separated SHA-256 commitment and the entropy report, returned as JSON through the output buffer.

## Geometry helpers

3D placement and animation trigonometry lives in `src/scenes/geom.ts`: thin wrappers around three.js coordinate helpers (`Vector3.setFromCylindricalCoords`, `Vector3.setFromSphericalCoords`, `Vector2.rotateAround`) for putting stations and things on rings and orbits. It is never used to produce data. Every number shown to users (states per move, entropy, password equivalents, lockout delays and attempt bounds) comes from the WASM core.

## Adding or changing a palace

Palaces live in `src/scenes/palaces/` and are listed in protocol order in `src/scenes/palaces.ts`. The order is part of the wire format: palace `n` is `sceneId = n`. Never reorder palaces, stations or things in a released version, because existing journeys would point at different places. Each palace must keep exactly 24 stations (4 zones of 6, numbered in walk order) and 24 things, which is what the core's ranges and entropy discounts assume.

## Rebuilding the WASM core

On macOS with Santa lockdown, freshly built native binaries are killed, so build and test the Rust core only inside Podman:

```sh
make rust-image   # once: Rust + wasm32-unknown-unknown image
make test-rust    # cargo test in the container
make build-wasm   # release build copied to public/wasm/pazzle_core.wasm
cargo check --workspace --tests   # host compile check only
```

After `make build-wasm`, regenerate the math tables so the docs match the new binary:

```sh
make math-tables          # runs the table generator in docs/tools and prints the tables
make math-tables-write    # also refreshes the generated blocks in docs/mathematical-proof.md
```

The generator prints the WASM SHA-256 it used into `docs/mathematical-proof.md` and exits non-zero if its unit conversions disagree with the WASM.

### Random journey module (`v2.2.0`)

`src/core/randomJourney.ts` is pure and takes its random source as an argument (`Uint32Source`, one unsigned 32-bit integer per call). The browser passes `cryptoUint32Source()`; tests pass a seeded generator. `uniformBelow(n, next)` does the rejection sampling, `movesForTarget` picks the move count, `journeyStrength` reports true bits from the core's numbers, and `meterEstimateBits` returns the meter's estimate. The UI is `src/ui/randomJourneyUi.ts`, wired in `src/main.ts` (`rollRandom`, `showRandomWalk`, `useRandomJourneyAndGenerate`). Tests live in `tests/unit/random-journey-core.test.ts`, `tests/unit/random-journey-ui.test.ts` and `tests/functional/random-journey-flow.test.ts`.

## Testing and coverage

```sh
npm run typecheck        # strict TypeScript
npm run test:coverage    # unit, functional, regression and security tests with 100% V8 thresholds
make test-rust           # Rust tests in Podman
```

Key suites for the two protocols:

- `tests/regression/v1-compat.test.ts` compares canonical bytes, commitments, entropy and error codes for 396 protocol 1 routes between the current WASM and `tests/fixtures/pazzle_core_v1.0.0.wasm`.
- `tests/functional/protocol-v2-flow.test.ts` covers health fields, protocol 2 enroll and sign-in, older clients that omit `protocol`, scene ranges and `INVALID_PROTOCOL`, wrong-protocol sign-in, rotation across protocols and weak-journey advice.
- `tests/unit/wasm-loader-v2.test.ts` covers the loader against the built WASM.

Every TypeScript file under `src/` and `server/` (except type-only declarations and the `server/index.ts` entry point) is held to 100% line, statement, function and branch coverage, with no skipped tests and no tautological assertions.
