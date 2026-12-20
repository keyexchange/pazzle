# ADR-0003: Bias-Adjusted Min-Entropy Floor and Burst-Aware Exponential Backoff Lockout

- **Status:** Accepted
- **Date:** 2026-12-20
- **Author:** Prof Ash

## Context

Graphical and spatial authentication schemes often overstate security by reporting uniform combinatorial ceilings even when users repeat nodes or never rotate the camera. Similarly, naive lockout analyses ignore adversaries who burst failures and wait for automatic counter resets.

## Options Considered

| Option | Pros | Cons |
|---|---|---|
| Dual metric (`H_max` ceiling + bias-adjusted `H_eff` floor) + exact burst-and-reset adversary bound | Honest user coaching, rejects weak static-camera sequences at enrollment, mathematically sound 100-year online risk | Slightly more complex Rust scoring logic |
| Uniform `H_max` only + fixed 5-attempt permanent lockout | Simple formula | Overstates weak patterns and enables permanent lockout griefing DoS |

## Decision

Compute both uniform combinatorial entropy (`4,608` states/move) and conservative transition-by-transition effective min-entropy (applying stationary-camera zero-credit, Markov cluster locality, and empirical Shannon diversity scaling) in `crates/pazzle-core`, enforce per-policy minimums at enrollment (`60`/`78` bits), and pair exponential backoff (`2s` doubling to `24h`) with quiet-window auto-reset (`24h`/`48h`) bounded by the exact burst-and-reset theorem.

## Consequences and Risks

- Verified via 10,000-trial Monte Carlo simulation in `pazzle_core.wasm`: `100%` of uniform 8-move sequences pass (`84.96` mean effective bits) while `100%` of static-camera/single-cluster patterns are rejected (`38.78` mean effective bits).
- Auto-reset protects legitimate users against permanent account DoS while still capping an optimal burst-and-reset attacker to `533,810` attempts per century (`P <= 4.63e-13` at 60 bits).

## Verified Sources

- Live Rust/WASM simulation (`crates/pazzle-core/src/entropy.rs`, `crates/pazzle-core/src/lockout.rs`, verified 2026-12-20)
