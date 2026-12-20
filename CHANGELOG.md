# Changelog

**PROTOTYPE only · Author: Prof Ash**

## [1.1.0] - 2026-12-20

### Added

- Four persistent rooms with six named figures each, keyboard controls, a portrait fallback for unavailable 3D and a [former landmark lookup](docs/user-guide.md#find-an-original-landmark) for all six worlds.
- Untimed study and route review, followed by timed recall. Practice compares moves locally without submitting the route or using a sign-in attempt.
- Gesture-specific motions and harmonic rings give visual feedback. Reduced motion keeps the figures still. A rhythm check catches routes whose shortest possible pauses exceed ten seconds.

### Changed

- The memory palace uses the existing world and landmark numbers. New names and room switches do not add fields to a saved move.
- Create key now checks recall before opening the account form. Sign in goes straight to timed entry.
- The guides distinguish the ten-second input rule from measured user performance. No Pazzle user study or production security assessment is reported.

## [1.0.0] - 2026-12-20

### Added

- Initial prototype with six 3D worlds, 24 landmarks per world, gestures, harmonics, camera sectors and optional rhythm.
- Shared Rust/WebAssembly core, local Node.js verifier, SQLite storage, retry policies, account controls and interactive documentation.
