# Mathematical security proof and combinatorial validation (`v2.2.0`)

**Author:** Prof Ash (`ash@keyexchange.org`)

This document covers the combinatorial search space, the bias-adjusted (effective) min-entropy model, password equivalents, the exponential lockout bound and offline cracking resistance implemented in `crates/pazzle-core`, for both wire protocols:

- **Protocol 1** (shape worlds, scenes 0..5): the v1.0.0 format. Existing keys keep working byte for byte.
- **Protocol 2** (memory palaces, scenes 0..9): new in 2.0.0. See [ADR-0004](adr/ADR-0004-memory-palace-protocol-v2.md) for the design and [the memory research notes](research/memory-palace.md) for why it looks the way it does.

Every number in the tables below was printed by the table generator (`make math-tables`), which loads the compiled WebAssembly module `public/wasm/pazzle_core.wasm` through `src/wasm/loader.ts` and calls the same functions the browser and the server call (`statesPerMove`, `combinatorialBits`, `lockoutDelayMs`, `maxAttemptsInSeconds`, `evaluateSequence`). The tables between the `gen:` markers are the script output pasted verbatim. Nothing in them was typed by hand.

> **Caveat.** Combinatorial counts assume every move is picked uniformly at random. People do not do that: they follow the numbered walk, reuse favourite things and leave the camera still. Real journeys therefore carry less entropy than the ceiling figures. Section 2 explains how the effective estimate discounts the common shortcuts, and section 2.5 explains what it still does not capture.

## 0. Provenance

<!-- gen:provenance:start -->
- Command: `make math-tables` (or `make math-tables-write` to refresh this document)
- WASM file: `public/wasm/pazzle_core.wasm` (206,559 bytes), core version `2.2.0`
- WASM SHA-256: `b1bd034c15052f56da29dc40213e0db1a4b91f0a78d951d8b3caa2a50daefe80`
- Monte Carlo seed: `20261220` (mulberry32), 10,000 trials per cohort, tenant `acme`, user `mc.user`
<!-- gen:provenance:end -->

To regenerate, rebuild the WASM if the Rust core changed (`make rust-image && make build-wasm`, in Podman), then run:

```sh
make math-tables         # print every table
make math-tables-write   # refresh the blocks in this file
```

The script exits non-zero if its own unit conversions disagree with the values the WASM reports (section 6).

## 1. Formal state-space definition

### 1.1 Protocol 1: shape worlds

A protocol 1 credential consists of a secret scene choice $s$, a cadence mode flag $b \in \{0, 1\}$, and an ordered sequence of $k$ moves $\mathbf{m} = (m_1, m_2, \dots, m_k)$ performed within $\Delta T \le 10{,}000\text{ ms}$, with $k \in [6, 16]$:

- **Scene selection** $s \in \{0, 1, \dots, 5\}$: $S_1 = 6$ visually distinct 3D worlds ($\log_2 6 = 2.5850\text{ bits}$). The challenge endpoint never reveals which scene an account enrolled in, keeping scene choice part of the secret.
- **Target landmark** $n_i \in \{0, \dots, 23\}$: $N = 24$ spatially separated 3D landmarks arranged in 4 clusters of 6 ($\log_2 24 = 4.5850\text{ bits}$).
- **Interaction verb** $v_i \in \{0, \dots, 5\}$: $V = 6$ discrete gestures (`Tap`, `Double-Tap`, `Hold`, `Orbit-CW`, `Orbit-CCW`, `Chord`) ($\log_2 6 = 2.5850\text{ bits}$).
- **Camera vantage sector** $c_i \in \{0, \dots, 7\}$: $C = 8$ quantized spherical sectors (4 compass quadrants × 2 elevation bands, threshold `0.42 rad`) ($\log_2 8 = 3.0000\text{ bits}$).
- **Harmonic modifier** $p_i \in \{0, \dots, 3\}$: $P = 4$ discrete states (`Pure`, `Echo`, `Prism`, `Nova`) ($\log_2 4 = 2.0000\text{ bits}$).
- **Optional cadence bucket** $r_i \in \{0, 1, 2\}$ (for moves $i \ge 2$ when $b = 1$): $R = 3$ inter-move intervals (`Brisk < 600ms`, `Steady 600–1399ms`, `Measured >= 1400ms`) ($\log_2 3 = 1.5850\text{ bits/transition}$).

### 1.2 Protocol 2: memory-palace journeys

A protocol 2 credential consists of a secret palace $s$, a rhythm flag $b$, and an ordered journey of $k \in [6, 16]$ moves performed within $10{,}000\text{ ms}$ at sign-in (study and practice are untimed). A move leaves one thing at one station and makes it do something:

- **Palace** $s \in \{0, \dots, 9\}$: $S_2 = 10$ familiar places (Family Home, Kitchen, Classroom, Office, Market Street, Park Garden, Train Station, Harbor Beach, Museum Hall, Forest Campsite) ($\log_2 10 = 3.3219\text{ bits}$). As in protocol 1, the challenge endpoint never reveals it.
- **Station (locus)** $\ell_i \in \{0, \dots, 23\}$: $L = 24$ stations along one numbered walk with a fixed direction, in 4 zones of 6 ($\log_2 24 = 4.5850\text{ bits}$).
- **Thing (item)** $t_i \in \{0, \dots, 23\}$: $T = 24$ characters and objects that belong in that palace ($\log_2 24 = 4.5850\text{ bits}$).
- **Action** $a_i \in \{0, \dots, 5\}$: $A = 6$ (`Stand`, `Spin`, `Hop`, `Topple`, `Grow`, `Float`) ($2.5850\text{ bits}$).
- **View** $w_i \in \{0, \dots, 7\}$: $W = 8$ camera vantages, 4 compass quadrants × 2 heights, quantized exactly as the protocol 1 sector ($3.0000\text{ bits}$).
- **Tint** $g_i \in \{0, \dots, 3\}$: $G = 4$ glow colours (`Gold`, `Rose`, `Sea`, `Leaf`) ($2.0000\text{ bits}$).
- **Optional rhythm** $r_i \in \{0, 1, 2\}$ for moves $i \ge 2$ when $b = 1$: the same three cadence buckets as protocol 1.

The secret journey may visit stations in any order and may revisit a station. The station numbers help a person plan a route; the effective estimate (section 2.2) gives less credit to steps that simply follow the numbered walk.

Canonical bytes: protocol 1 begins with `0x01` and keeps its 5-byte move layout; protocol 2 begins with `0x02`, then scene, flags, $k$, and $k$ × 6 bytes (`locus, item, action, view, tint, cadence`). The leading byte means a protocol 1 and a protocol 2 credential can never produce the same canonical bytes, so they can never share a commitment.

### 1.3 Per-move multiplicative cardinality

Without cadence ($b = 0$), each move draws from:

$$M_1 = N \times V \times C \times P = 24 \times 6 \times 8 \times 4 = 4{,}608 \text{ states/move}, \qquad H_{\text{move},1} = \log_2(4{,}608) = 12.169925\text{ bits}$$

$$M_2 = L \times T \times A \times W \times G = 24 \times 24 \times 6 \times 8 \times 4 = 110{,}592 \text{ states/move}, \qquad H_{\text{move},2} = \log_2(110{,}592) = 16.754888\text{ bits}$$

The extra $\log_2 24 = 4.585\text{ bits}$ per move in protocol 2 is the thing field. Values reported by the WASM:

<!-- gen:states:start -->
| Protocol | Fields per move | States per move (WASM) | Bits per move | Scene choices | Scene bits |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 (shape worlds) | 24 landmarks × 6 gestures × 8 views × 4 harmonics | 4,608 | 12.169925 | 6 | 2.5850 |
| 2 (memory palaces) | 24 stations × 24 things × 6 actions × 8 views × 4 tints | 110,592 | 16.754888 | 10 | 3.3219 |
<!-- gen:states:end -->

### 1.4 Sequence permutations and exact combinatorial space

For protocol $p$ with $S_p$ scenes and $M_p$ states per move, fixed length $k$ without cadence:

$$|\Omega_{p,0}(k)| = S_p \cdot M_p^{\,k}, \qquad H_{\max,p,0}(k) = \log_2 S_p + k \log_2 M_p$$

With cadence enabled ($b = 1$), each of the $k - 1$ transitions adds a factor of 3:

$$|\Omega_{p,1}(k)| = S_p \cdot M_p^{\,k} \cdot 3^{k-1}, \qquad H_{\max,p,1}(k) = \log_2 S_p + k \log_2 M_p + (k - 1)\log_2 3$$

Across the full variable-length union $k \in \{6, \dots, 16\}$:

$$|\Omega_{\text{union},p,b}| = \sum_{k=6}^{16} |\Omega_{p,b}(k)|$$

For protocol 1 without cadence this is $6 \cdot \frac{4{,}608^{17} - 4{,}608^6}{4{,}607}$. The union is dominated by its $k = 16$ term, so its size in bits is only a hair above $H_{\max}(16)$:

<!-- gen:union:start -->
| Protocol | Rhythm | Bits over all lengths 6..16 | Number of sequences |
| --- | --- | ---: | ---: |
| 1 | off | 197.3041 | 2.48 × 10^59 |
| 1 | on | 221.0783 | 3.56 × 10^66 |
| 2 | off | 271.4001 | 5.01 × 10^81 |
| 2 | on | 295.1746 | 7.18 × 10^88 |
<!-- gen:union:end -->

### 1.5 Verified combinatorics and password equivalents

Password equivalency converts bits $H$ to the length $L_\Sigma = H / \log_2 |\Sigma|$ of a uniformly random string drawn from alphabet $\Sigma$:

- Printable ASCII: $|\Sigma| = 95$, $\log_2 95 = 6.5699\text{ bits/char}$
- Mixed alphanumeric: $|\Sigma| = 62$, $\log_2 62 = 5.9542\text{ bits/char}$
- Lowercase + digits: $|\Sigma| = 36$, $\log_2 36 = 5.1699\text{ bits/char}$
- Numeric PIN: $|\Sigma| = 10$, $\log_2 10 = 3.3219\text{ bits/digit}$

These are ceilings for uniformly random choices (see the caveat above). The bits column is `combinatorialBits(k, rhythm, protocol)` from the WASM.

**Table 1a. Protocol 1, no rhythm.**

<!-- gen:comb-v1:start -->
| Moves k | Bits (WASM) | log10 of space | ASCII-95 chars | Alnum-62 chars | Lower+digit-36 chars | PIN digits |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 6 | 75.6045 | 22.76 | 11.51 | 12.70 | 14.62 | 22.76 |
| 7 | 87.7744 | 26.42 | 13.36 | 14.74 | 16.98 | 26.42 |
| 8 | 99.9444 | 30.09 | 15.21 | 16.79 | 19.33 | 30.09 |
| 9 | 112.1143 | 33.75 | 17.06 | 18.83 | 21.69 | 33.75 |
| 10 | 124.2842 | 37.41 | 18.92 | 20.87 | 24.04 | 37.41 |
| 11 | 136.4541 | 41.08 | 20.77 | 22.92 | 26.39 | 41.08 |
| 12 | 148.6241 | 44.74 | 22.62 | 24.96 | 28.75 | 44.74 |
| 13 | 160.7940 | 48.40 | 24.47 | 27.01 | 31.10 | 48.40 |
| 14 | 172.9639 | 52.07 | 26.33 | 29.05 | 33.46 | 52.07 |
| 15 | 185.1338 | 55.73 | 28.18 | 31.09 | 35.81 | 55.73 |
| 16 | 197.3038 | 59.39 | 30.03 | 33.14 | 38.16 | 59.39 |
<!-- gen:comb-v1:end -->

**Table 1b. Protocol 1, rhythm on.**

<!-- gen:comb-v1-rhythm:start -->
| Moves k | Bits (WASM) | log10 of space | ASCII-95 chars | Alnum-62 chars | Lower+digit-36 chars | PIN digits |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 6 | 83.5293 | 25.14 | 12.71 | 14.03 | 16.16 | 25.14 |
| 7 | 97.2842 | 29.29 | 14.81 | 16.34 | 18.82 | 29.29 |
| 8 | 111.0391 | 33.43 | 16.90 | 18.65 | 21.48 | 33.43 |
| 9 | 124.7940 | 37.57 | 18.99 | 20.96 | 24.14 | 37.57 |
| 10 | 138.5489 | 41.71 | 21.09 | 23.27 | 26.80 | 41.71 |
| 11 | 152.3038 | 45.85 | 23.18 | 25.58 | 29.46 | 45.85 |
| 12 | 166.0587 | 49.99 | 25.28 | 27.89 | 32.12 | 49.99 |
| 13 | 179.8135 | 54.13 | 27.37 | 30.20 | 34.78 | 54.13 |
| 14 | 193.5684 | 58.27 | 29.46 | 32.51 | 37.44 | 58.27 |
| 15 | 207.3233 | 62.41 | 31.56 | 34.82 | 40.10 | 62.41 |
| 16 | 221.0782 | 66.55 | 33.65 | 37.13 | 42.76 | 66.55 |
<!-- gen:comb-v1-rhythm:end -->

**Table 2a. Protocol 2, no rhythm.**

<!-- gen:comb-v2:start -->
| Moves k | Bits (WASM) | log10 of space | ASCII-95 chars | Alnum-62 chars | Lower+digit-36 chars | PIN digits |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 6 | 103.8513 | 31.26 | 15.81 | 17.44 | 20.09 | 31.26 |
| 7 | 120.6061 | 36.31 | 18.36 | 20.26 | 23.33 | 36.31 |
| 8 | 137.3610 | 41.35 | 20.91 | 23.07 | 26.57 | 41.35 |
| 9 | 154.1159 | 46.39 | 23.46 | 25.88 | 29.81 | 46.39 |
| 10 | 170.8708 | 51.44 | 26.01 | 28.70 | 33.05 | 51.44 |
| 11 | 187.6257 | 56.48 | 28.56 | 31.51 | 36.29 | 56.48 |
| 12 | 204.3806 | 61.52 | 31.11 | 34.33 | 39.53 | 61.52 |
| 13 | 221.1355 | 66.57 | 33.66 | 37.14 | 42.77 | 66.57 |
| 14 | 237.8904 | 71.61 | 36.21 | 39.95 | 46.01 | 71.61 |
| 15 | 254.6452 | 76.66 | 38.76 | 42.77 | 49.26 | 76.66 |
| 16 | 271.4001 | 81.70 | 41.31 | 45.58 | 52.50 | 81.70 |
<!-- gen:comb-v2:end -->

**Table 2b. Protocol 2, rhythm on.**

<!-- gen:comb-v2-rhythm:start -->
| Moves k | Bits (WASM) | log10 of space | ASCII-95 chars | Alnum-62 chars | Lower+digit-36 chars | PIN digits |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 6 | 111.7761 | 33.65 | 17.01 | 18.77 | 21.62 | 33.65 |
| 7 | 130.1159 | 39.17 | 19.80 | 21.85 | 25.17 | 39.17 |
| 8 | 148.4558 | 44.69 | 22.60 | 24.93 | 28.72 | 44.69 |
| 9 | 166.7956 | 50.21 | 25.39 | 28.01 | 32.26 | 50.21 |
| 10 | 185.1355 | 55.73 | 28.18 | 31.09 | 35.81 | 55.73 |
| 11 | 203.4753 | 61.25 | 30.97 | 34.17 | 39.36 | 61.25 |
| 12 | 221.8152 | 66.77 | 33.76 | 37.25 | 42.90 | 66.77 |
| 13 | 240.1550 | 72.29 | 36.55 | 40.33 | 46.45 | 72.29 |
| 14 | 258.4949 | 77.81 | 39.35 | 43.41 | 50.00 | 77.81 |
| 15 | 276.8347 | 83.34 | 42.14 | 46.49 | 53.55 | 83.34 |
| 16 | 295.1746 | 88.86 | 44.93 | 49.57 | 57.09 | 88.86 |
<!-- gen:comb-v2-rhythm:end -->

**Table 3. Protocol 2 against protocol 1.** The gap is $\log_2(10/6) + 4.585k$ bits: the larger palace count once, plus the thing field on every move. Rhythm adds the same amount to both protocols, so the gap does not change with rhythm.

<!-- gen:comb-compare:start -->
| Moves k | v1 bits | v2 bits | v2 minus v1 | v1 + rhythm | v2 + rhythm | v2 minus v1 (rhythm) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 6 | 75.60 | 103.85 | +28.25 | 83.53 | 111.78 | +28.25 |
| 7 | 87.77 | 120.61 | +32.83 | 97.28 | 130.12 | +32.83 |
| 8 | 99.94 | 137.36 | +37.42 | 111.04 | 148.46 | +37.42 |
| 9 | 112.11 | 154.12 | +42.00 | 124.79 | 166.80 | +42.00 |
| 10 | 124.28 | 170.87 | +46.59 | 138.55 | 185.14 | +46.59 |
| 11 | 136.45 | 187.63 | +51.17 | 152.30 | 203.48 | +51.17 |
| 12 | 148.62 | 204.38 | +55.76 | 166.06 | 221.82 | +55.76 |
| 13 | 160.79 | 221.14 | +60.34 | 179.81 | 240.16 | +60.34 |
| 14 | 172.96 | 237.89 | +64.93 | 193.57 | 258.49 | +64.93 |
| 15 | 185.13 | 254.65 | +69.51 | 207.32 | 276.83 | +69.51 |
| 16 | 197.30 | 271.40 | +74.10 | 221.08 | 295.17 | +74.10 |
<!-- gen:comb-compare:end -->

## 2. Human-bias discounted effective min-entropy ($H_{\infty}^{\text{eff}}$)

The uniform combinatorial space $H_{\max}$ is an upper bound. Real users show motor and memory bias (for example keeping the camera still, clicking neighbouring landmarks with `Tap` + `Pure`, or walking the stations in numbered order). Relying on $H_{\max}$ alone would overstate real security, so `crates/pazzle-core/src/entropy.rs` computes a conservative transition-by-transition effective entropy $H_{\infty}^{\text{eff}} \le H_{\max}$. The verifier rejects enrollment below the policy floor: `60 bits` for Enterprise Standard, `78 bits` for High Assurance and `50 bits` for the Interactive Demo Window.

### 2.1 Protocol 1 rules

1. **Exact consecutive repeat penalty:** Repeating the exact tuple $(n_i, v_i, c_i, p_i) = (n_{i-1}, v_{i-1}, c_{i-1}, p_{i-1})$ contributes only `0.5 bits` instead of `12.17 bits`.
2. **Spatial locality Markov discount:** Staying on the same node contributes `0.35 × log2(24)`; moving within the same 6-node cluster contributes `0.85 × log2(24)`; jumping across clusters contributes the full `log2(24)`.
3. **Stationary camera zero-credit rule:** If the camera stays in one sector across the sequence (`unique_sectors == 1`) or does not change sector on step $i$, that step receives `0.0` sector bits. Camera vantage is credited (`0.85 × log2(8)`) only when the user actually orbits to a new sector.
4. **Single-verb and single-harmonic zero-credit rule:** If only one verb is used across all moves, transitions $i \ge 2$ receive `0.0` verb bits (the first move gets `0.25 × log2(6)`). If only one harmonic tier is used, harmonic contributes `0.0` bits in total. When several verbs or harmonics are used, credit scales linearly with the normalized empirical Shannon entropy $\hat{H} / \log_2 |D|$.
5. **Cadence:** with rhythm on, each transition adds `log2(3) × (0.35 + 0.65 × cadence diversity)`.
6. **Ceiling:** the total is clamped to $H_{\max}$.

### 2.2 Protocol 2 rules

Same shape as protocol 1, with two extra discounts that model how people choose routes and things (ADR-0004). For move $i \ge 2$, with previous move $i - 1$:

| Field | Rule | Credit |
|---|---|---:|
| Station | same station as the previous move | `0.35 × log2(24)` |
| Station | next or previous station on the numbered walk ($\lvert \ell_i - \ell_{i-1} \rvert = 1$) | `0.55 × log2(24)` |
| Station | another station in the same zone of 6 | `0.85 × log2(24)` |
| Station | a station in a different zone | `1.00 × log2(24)` |
| Thing | same thing as the previous move | `0.35 × log2(24)` |
| Thing | a thing already used earlier in the journey | `0.60 × log2(24)` |
| Thing | a thing not used before | `1.00 × log2(24)` |
| Action | as the protocol 1 verb (zero if only one action is used) | see 2.1 |
| View | as the protocol 1 camera sector (zero if unchanged) | `0.85 × 3` or `0` |
| Tint | as the protocol 1 harmonic (zero if only one tint is used) | see 2.1 |
| Rhythm | as protocol 1 cadence | see 2.1 |
| Whole move | exact repeat of the previous move | `0.5 bit` total |

The first move earns the palace bits, full station and thing bits, full view bits, action bits as in protocol 1, and tint bits only if more than one tint appears in the journey. The total is clamped to $H_{\max}$.

**Walk-order discount.** An attacker who knows the layout would try the numbered walk first: start at some station and step forward one at a time. A step to the neighbouring station on the walk therefore earns 55% of the station bits instead of 100%. The rule uses the numeric difference, so station 23 followed by station 0 counts as a zone change, not a walk step. A walk that stays inside one zone already pays the same-zone discount (85%) on the steps that are not neighbours.

**Repeated-thing discount.** People reuse favourite things. Picking the same thing again right away earns 35% of the thing bits; bringing back any thing used earlier earns 60%.

### 2.3 Worked examples

Each row is a fixed 8-move or 16-move journey evaluated by the WASM (palace 0). The first three rows walk stations 0 to 7 in order; compare them with the zone-jumping row to see the size of the walk-order and repeated-thing discounts.

<!-- gen:examples:start -->
| Journey (8 moves unless noted) | Ceiling bits | Effective bits | Tier | Stations | Things | Actions | Views | Tints |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| Walk order 0-7, new thing each step, one action, view and tint | 137.36 | 65.88 | good | 8 | 8 | 1 | 1 | 1 |
| Same as above, but actions, views and tints vary | 137.36 | 119.42 | maximum | 8 | 8 | 6 | 8 | 4 |
| Walk order 0-7 with varied fields, but only two things | 137.36 | 108.42 | maximum | 8 | 2 | 6 | 8 | 4 |
| Stations jump between zones, new things, varied fields | 137.36 | 133.87 | maximum | 8 | 8 | 6 | 8 | 4 |
| Every station in the first zone (0-5), new things, varied fields | 137.36 | 129.05 | maximum | 6 | 8 | 6 | 8 | 4 |
| Zone-jumping journey above with rhythm on | 148.46 | 144.83 | maximum | 8 | 8 | 6 | 8 | 4 |
| 16 moves, no repeated station or thing, rhythm on | 295.17 | 288.23 | maximum | 16 | 16 | 6 | 8 | 4 |
<!-- gen:examples:end -->

What the rows show:

- Following the walk costs about 14 bits over 7 steps (row 2 against row 4): the station field drops from 4.585 to 2.52 bits on each walk step.
- Using only two things costs another 11 bits (row 3 against row 2).
- The costliest shortcut is keeping one action, one view and one tint: row 1 loses more than 50 bits against row 2. That journey still clears the 60-bit Enterprise floor because the station and thing choices alone carry a lot of weight, but it fails the 78-bit High Assurance floor.

### 2.4 Monte Carlo validation (10,000 trials per cohort through `pazzle_core.wasm`)

Each cohort draws 10,000 sequences from a seeded generator (mulberry32, seed in section 0) and sends every one through `evaluateSequence`. "Uniform" cohorts pick every field uniformly at random. The biased cohorts copy common human shortcuts: the protocol 1 bias is one landmark cluster, a fixed camera, 85% `Tap` / 15% `Double-Tap` and one harmonic; the protocol 2 biases are walking the numbered stations in order, keeping one action, view and tint, using only two things, or staying in one zone.

<!-- gen:monte-carlo:start -->
| Cohort | k | Unique commitments | Collisions | Mean ceiling bits | Mean effective bits | Min | 5th pct | Median | >= 50 bits | >= 60 bits | >= 78 bits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| v1 uniform | 8 | 10,000 | 0 | 99.94 | 85.01 | 66.28 | 77.69 | 85.26 | 100.00% | 100.00% | 94.23% |
| v1 uniform, rhythm on | 8 | 10,000 | 0 | 111.04 | 95.03 | 75.77 | 87.65 | 95.28 | 100.00% | 100.00% | 99.97% |
| v1 biased: one cluster, fixed view, 85% Tap, one harmonic | 8 | 10,000 | 0 | 99.94 | 38.68 | 21.11 | 31.30 | 39.32 | 0.16% | 0.00% | 0.00% |
| v2 uniform | 6 | 10,000 | 0 | 103.85 | 90.28 | 69.30 | 83.16 | 90.51 | 100.00% | 100.00% | 99.65% |
| v2 uniform | 8 | 10,000 | 0 | 137.36 | 119.34 | 98.75 | 110.80 | 119.60 | 100.00% | 100.00% | 100.00% |
| v2 uniform, rhythm on | 8 | 10,000 | 0 | 148.46 | 129.32 | 109.86 | 120.76 | 129.61 | 100.00% | 100.00% | 100.00% |
| v2 uniform | 10 | 10,000 | 0 | 170.87 | 148.11 | 121.09 | 138.76 | 148.37 | 100.00% | 100.00% | 100.00% |
| v2 uniform | 16 | 10,000 | 0 | 271.40 | 233.28 | 206.61 | 221.97 | 233.54 | 100.00% | 100.00% | 100.00% |
| v2 walk order, new things, one action, view and tint | 8 | 10,000 | 0 | 137.36 | 65.88 | 65.88 | 65.88 | 65.88 | 100.00% | 100.00% | 0.00% |
| v2 walk order, other fields random | 8 | 10,000 | 0 | 137.36 | 107.57 | 90.24 | 100.04 | 107.83 | 100.00% | 100.00% | 100.00% |
| v2 random stations, only two things | 8 | 10,000 | 0 | 137.36 | 106.58 | 87.26 | 98.54 | 106.86 | 100.00% | 100.00% | 100.00% |
| v2 all stations in one zone | 8 | 10,000 | 0 | 137.36 | 111.90 | 91.97 | 103.32 | 112.12 | 100.00% | 100.00% | 100.00% |
<!-- gen:monte-carlo:end -->

Notes:

- Zero commitment collisions in every cohort, as expected for SHA-256 over distinct canonical bytes.
- v1.0.0 published 84.96 bits (uniform) and 38.78 bits (biased) from an earlier unseeded run. The seeded run above gives 85.01 and 38.68; the difference is sampling noise.
- The careless walk-order cohort lands on exactly one value because its discounts do not depend on which stations, things, action, view or tint were drawn.

### 2.5 What the effective estimate does not capture

The effective estimate is a set of hand-set discounts, not a measured model of how people choose journeys. No Pazzle user study has been run. Keep these limits in mind:

- **Human choice is not uniform.** Studies of graphical and spatial passwords consistently find that people favour salient spots, simple patterns and familiar orders. A real attacker would sort guesses by popularity (most-used palace, the first stations on the walk, the most striking things), so the effective figure is a ceiling for careful users, not a promise for careless ones.
- **Popular things and stations.** The estimator treats every station and thing as equally likely. In practice some things in each palace will be chosen far more often than others. A blocklist of common journeys (see the threat model roadmap) would address part of this.
- **Walk order is only partly discounted.** A strict walk-order journey with varied actions, views and tints still scores about 108 bits on average (table above), because only the station field is discounted. An attacker who guesses "walk order from station $x$" removes almost all station entropy, not 45% of it. The 0.55 factor is a compromise so that people who follow the method of loci are not blocked outright; the policy floors and the lockout bound carry the rest of the load.
- **Observation.** Anyone who sees the screen during sign-in can learn the journey. Entropy does not help against shoulder surfing or screen recording.

## 3. Online guessing bound under exponential backoff and auto-reset

The lockout policy is per account and does not depend on the protocol. Signing in to a protocol 2 account with a protocol 1 sequence (or the reverse) produces different canonical bytes and fails like any wrong sequence, so it costs the attacker an attempt and reveals nothing about which protocol the account uses.

Let a lockout policy be $(g, b, r, M_{\text{cap}}, Q_{\text{reset}})$ where:

- $g$ is the grace attempt count (0 delay),
- $b$ is the base lockout delay after failure $g + 1$,
- $r$ is the exponential multiplier so failure $f > g$ incurs delay $d(f) = \min\big(M_{\text{cap}}, b \cdot r^{f - g - 1}\big)$,
- $Q_{\text{reset}}$ is the quiet window after which failure counters auto-reset to 0.

Delay after each failure, from `lockoutDelayMs` in the WASM:

<!-- gen:lockout-schedule:start -->
| Failure number | Enterprise Standard | High Assurance | Interactive Demo Window |
| ---: | ---: | ---: | ---: |
| 1 | 0 (grace) | 0 (grace) | 0 (grace) |
| 2 | 0 (grace) | 0 (grace) | 0 (grace) |
| 3 | 0 (grace) | 5 s | 2 s |
| 4 | 2 s | 15 s | 4 s |
| 5 | 4 s | 45 s | 8 s |
| 6 | 8 s | 2.3 min | 16 s |
| 7 | 16 s | 6.8 min | 32 s |
| 8 | 32 s | 20.3 min | 32 s |
| 9 | 1.1 min | 1.01 h | 32 s |
| 10 | 2.1 min | 3.04 h | 32 s |
| 12 | 8.5 min | 24.00 h | 32 s |
| 16 | 2.28 h | 24.00 h | 32 s |
| 20 | 24.00 h | 24.00 h | 32 s |
<!-- gen:lockout-schedule:end -->

### Theorem (optimal burst-and-reset adversary bound)

A naive analysis assumes an attacker who submits continuously hits the 24-hour cap $M_{\text{cap}}$ and is limited to about 1 attempt per day (about 36,525 attempts in 100 years). Because Pazzle resets counters automatically after the quiet window $Q_{\text{reset}}$, a smarter online adversary can run a **burst-and-reset strategy**:

1. Submit a burst of $B$ failures ($B \ge g + 1$), incurring cumulative intra-burst delay $\sum_{f=1}^{B-1} d(f)$.
2. Pause for $\max(d(B), Q_{\text{reset}})$ until the server auto-resets `failed_attempts = 0`.
3. Repeat for the full attack horizon $T$.

The exact upper bound on total online guesses in horizon $T$ is:

$$N_{\max}(T) = \max\left( N_{\text{continuous}}(T),\; \max_{1 \le B \le 32} \left( \left\lfloor \frac{T}{\tau(B)} \right\rfloor B + N_{\text{continuous}}(T \bmod \tau(B)) \right) \right)$$

where $\tau(B) = \left(\sum_{f=1}^{B-1} d(f)\right) + \max(d(B), Q_{\text{reset}})$.

`crates/pazzle-core/src/lockout.rs::max_attempts_in_seconds` evaluates this exact maximum over both strategies. The breach probability for a secret with $H$ effective bits is $P = N_{\max}(100\text{ y}) / 2^{H}$ (one year = 31,557,600 s). Outputs from `pazzle_core.wasm`:

<!-- gen:online:start -->
| Policy | Settings | Max attempts / day | Max attempts / year | Max attempts / 100 years | P(breach, 100 y) at 50 bits | P(breach, 100 y) at 60 bits | P(breach, 100 y) at 78 bits | P(breach, 100 y) at 100 bits | P(breach, 100 y) at 120 bits |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Enterprise Standard | `g=3, b=2 s, r=2, cap=24 h, reset=24 h` | 19 | 5,346 | 533,810 | `4.741 × 10^-10` | `4.630 × 10^-13` | `1.766 × 10^-18` | `4.211 × 10^-25` | `4.016 × 10^-31` |
| High Assurance | `g=2, b=5 s, r=3, cap=24 h, reset=48 h` | 12 | 1,839 | 183,481 | `1.630 × 10^-10` | `1.591 × 10^-13` | `6.071 × 10^-19` | `1.447 × 10^-25` | `1.380 × 10^-31` |
| Interactive Demo Window | `g=2, b=2 s, r=2, cap=32 s, reset=20 s` | 16,619 | 6,068,771 | 606,876,926 | `5.390 × 10^-7` | `5.264 × 10^-10` | `2.008 × 10^-15` | `4.787 × 10^-22` | `4.566 × 10^-28` |
<!-- gen:online:end -->

The same bound at the Monte Carlo means from section 2.4, under Enterprise Standard:

<!-- gen:headline:start -->
| Journey | Effective bits | Max online attempts in 100 years | P(breach, 100 y) | About 1 in |
| --- | ---: | ---: | ---: | ---: |
| Enterprise floor | 60.00 | 533,810 | `4.630 × 10^-13` | 2.16 × 10^12 |
| v2 walk order, new things, one action, view and tint (mean) | 65.88 | 533,810 | `7.835 × 10^-15` | 1.28 × 10^14 |
| v1 uniform 8 moves (mean) | 85.01 | 533,810 | `1.368 × 10^-20` | 7.31 × 10^19 |
| v2 uniform 8 moves (mean) | 119.34 | 533,810 | `6.358 × 10^-31` | 1.57 × 10^30 |
<!-- gen:headline:end -->

Even with the optimal burst-and-reset adversary over a full century, an Enterprise account at the 60-bit floor has a breach probability of about 1 in 2.2 trillion. These figures assume the attacker guesses blindly in the order the estimator models; see section 2.5 for why a real attacker who knows common journeys does better than that.

## 4. Offline database compromise (Argon2id + server pepper)

If an attacker obtains a full copy of `pazzle.sqlite` without the separate `PAZZLE_PEPPER_KEY`, brute force is not possible, because every verifier hash is computed as:

$$V = \text{Argon2id}\Big(\text{HMAC-SHA256}\big(K_{\text{pepper}},\; \text{SHA-256}(\text{"PAZZLE-COMMIT-V1"} \parallel \text{tenant} \parallel \text{user} \parallel \text{canonical})\big),\; \text{salt}_{256},\; m=64\text{ MiB},\; t=3,\; p=1\Big)$$

The domain string is the same for both protocols; the canonical bytes differ in their first byte (`0x01` or `0x02`).

In the worst case, the attacker also steals $K_{\text{pepper}}$ and runs a 1,000-GPU cluster at $R = 10^6$ Argon2id (`64 MiB, t=3`) guesses per second ($3.156 \times 10^{13}$ per year). The expected time to search half the keyspace is:

$$E[T_{\text{years}}] = \frac{2^{H_{\text{eff}} - 1}}{R \cdot 31{,}557{,}600}$$

This is the formula behind the WASM's `offlineCrackYearsLog10`; section 6 checks that the script and the WASM agree.

<!-- gen:offline:start -->
| Effective bits H | Expected guesses 2^(H-1) | Expected time at 10^6 Argon2id guesses/s | Multiple of universe age (1.38 × 10^10 y) |
| --- | ---: | ---: | ---: |
| 50 bits (demo floor) | 5.63 × 10^14 | 18 years | 1.29 × 10^-9 |
| 60 bits (Enterprise floor) | 5.76 × 10^17 | 18,267 years | 1.32 × 10^-6 |
| 78 bits (High Assurance floor) | 1.51 × 10^23 | 4.79 × 10^9 years | 3.47 × 10^-1 |
| 85.01 bits (mean uniform 8-move v1 sequence, above) | 1.95 × 10^25 | 6.18 × 10^11 years | 4.48 × 10^1 |
| 100 bits | 6.34 × 10^29 | 2.01 × 10^16 years | 1.46 × 10^6 |
| 119.34 bits (mean uniform 8-move v2 journey, above) | 4.20 × 10^35 | 1.33 × 10^22 years | 9.64 × 10^11 |
| 124 bits | 1.06 × 10^37 | 3.37 × 10^23 years | 2.44 × 10^13 |
<!-- gen:offline:end -->

## 5. 10-second human ergonomics budget (Fitts's law estimate)

This section is a model estimate, not a measurement. No timing study has been run.

**Protocol 1.** Using Fitts's law $T_{\text{move}} = a + b \log_2(1 + D/W)$ for 3D landmarks subtending angular diameter $W \ge 4.5^\circ$ at average angular separation $D \approx 22^\circ$ ($\text{ID} \approx 2.56\text{ bits}$), a practiced user selects a target and gesture in `0.45 s – 0.85 s`, and makes a single compass quadrant shift (`Q`/`E` or a short drag) in `0.25 s – 0.40 s`. An 8-move sequence with 3 camera shifts therefore takes an estimated **4.35 to 8.0 seconds** (8 × 0.45 + 3 × 0.25 to 8 × 0.85 + 3 × 0.40), inside the 10.0-second window. Version 1.0.0 of this document gave 5.5 to 8.2 seconds, which did not follow from these parameters; the Lab uses the corrected range.

**Protocol 2.** A palace move needs two targets (a thing and a station) instead of one, while action, view and tint stay selected from one move to the next unless changed. With the same Fitts parameters, two pointing steps per move put a practiced 6-move journey at roughly 5.4 to 10.2 seconds and an 8-move journey at roughly 7.2 to 13.6 seconds before any setting changes. Longer journeys may not fit in ten seconds without practice. That is why the untimed study step and blind timed practice come before enrollment, and why the server enforces `durationMs ≤ 10,000` on every submission rather than trusting the client.

## 6. Cross-checks

The generator recomputes three things and compares them with the WASM. The combinatorial bits come back from the WASM as raw 64-bit floats, so they must match exactly. The evaluation JSON rounds bits and log10 years to 4 decimals and probabilities to 7 significant digits, so the other two checks allow for that rounding (up to about 6.5e-5).

<!-- gen:checks:start -->
| Check | Largest difference | Result |
| --- | ---: | --- |
| WASM combinatorial bits vs closed form log2(S) + k·log2(M) + (k-1)·log2(3), k = 6..16 | 0.00e+0 | exact match |
| WASM offline crack time vs (H-1)·log10(2) - log10(R·year), every evaluated journey | 6.49e-5 | match within output rounding (< 1e-4) |
| WASM online breach probability vs attempts(100 y) / 2^H, relative, every evaluated journey | 3.51e-5 | match within output rounding (< 1e-4) |
<!-- gen:checks:end -->

## 7. Reproduce

```sh
npm ci
make math-tables-write
```

If the WASM SHA-256 printed in section 0 differs from `shasum -a 256 public/wasm/pazzle_core.wasm`, the tables are stale: rerun the command.

## 6. Password generator collision bounds (`v2.1.0`)

For `n` independently distributed outputs of `b` bits, the birthday bound upper-bounds the probability that any two outputs collide by `P <= n^2 / 2^(b + 1)` (computed live by `pazzle_gen_birthday_log10` in the Math & Lockout Lab).

| Format | Bits (`b`) | `n = 10^9` | `n = 10^12` | `n = 10^15` | `n = 10^18` |
|---|---:|---:|---:|---:|---:|
| Full BLAKE3 (`hex64` / `b64url43`) | `256.0` | `4.32 × 10^-60` | `4.32 × 10^-54` | `4.32 × 10^-48` | `4.32 × 10^-42` |
| Strong mixed (`strong32`) | `209.7` | `3.62 × 10^-46` | `3.62 × 10^-40` | `3.62 × 10^-34` | `3.62 × 10^-28` |
| Letters and digits (`alnum20`) | `119.1` | `7.10 × 10^-19` | `7.10 × 10^-13` | `7.10 × 10^-7` | `7.10 × 10^-1` |

Collisions between users or sites are negligible at 256 bits even across a quintillion outputs (`10^18`). Guessing a weak journey is the real threat; see [ADR-0006](adr/ADR-0006-key-derivation.md) and [the threat model](threat-model.md).

## 8. Random journey entropy (`v2.2.0`)

The **Random journey** card (Generate tab, and a smaller version on the Enroll study step) builds a journey for you instead of asking you to invent one. The browser draws every field from `crypto.getRandomValues` with rejection sampling (`src/core/randomJourney.ts`): for a field with `n` values it takes a 32-bit draw `u`, keeps it only when `u < floor(2^32 / n) · n` and returns `u mod n`, otherwise it draws again. Every value is therefore exactly equally likely. No other random source is used. The fields and their ranges match the canonical protocol 2 limits: palace 0..9, station 0..23, thing 0..23, action 0..5, view 0..7, tint 0..3. Rhythm is off, because the generator is untimed.

**Move count.** For a target of `T` bits the card uses

$$k = \min\left(16, \max\left(6, \left\lceil \frac{T}{\log_2 M} \right\rceil\right)\right), \qquad M = 24 \cdot 24 \cdot 6 \cdot 8 \cdot 4 = 110{,}592,$$

so each move adds `log2(110,592) ≈ 16.75` bits (the value comes from `statesPerMove(2)` in the core). The palace bits are left out of this choice on purpose, so the target is met even when you keep your current place.

**What the true strength is.** Because every field is drawn uniformly and independently, the true entropy of a random journey is the full combinatorial count, with no discount:

- **Random place:** the palace is byte 1 of the canonical bytes (`[0x02][scene][flags][k]` followed by `k` six-byte moves; see `encode_palace_canonical` in `crates/pazzle-core/src/canonical.rs`), so picking it at random adds `log2(10) ≈ 3.32` bits. The true strength equals the core's own `combinatorialBits(k, false, 2)`, which already includes that palace term (section 1.4).
- **Keep current place:** you chose the palace, so it adds nothing. The true strength is `k · log2(110,592)`.

The organization ID and username are not in the canonical bytes (they only enter the commitment), so they add no entropy here.

**Why the live strength meter shows less.** The meter's effective estimate (section 2) assumes a person picked the journey and discounts habits people have, such as reusing a station or never turning the camera. A fair random draw sometimes repeats a station by chance, and the meter discounts that too, even though a random draw has no habits for an attacker to exploit. The card shows both numbers and says which one is the true strength.

The table below is printed by `make math-tables`. It uses the app's own generator with a seeded stream (seed in section 0, plus one) so the numbers are reproducible; the app itself always uses the browser CSPRNG. "Meter estimate" is the core's `effectiveMinBits` over 1,000 random-place draws per target.

<!-- gen:random-journey:start -->
| Target bits | Moves k | True bits, place kept | True bits, random place | Meets target | Meter estimate, mean | Meter estimate, lowest |
| ---: | ---: | ---: | ---: | --- | ---: | ---: |
| 64 | 6 | 100.53 | 103.85 | yes | 90.22 | 77.25 |
| 80 | 6 | 100.53 | 103.85 | yes | 90.26 | 73.75 |
| 100 | 6 | 100.53 | 103.85 | yes | 90.15 | 77.54 |
| 128 | 8 | 134.04 | 137.36 | yes | 119.36 | 101.99 |
| 160 | 10 | 167.55 | 170.87 | yes | 147.98 | 129.27 |
| 192 | 12 | 201.06 | 204.38 | yes | 177.00 | 153.74 |
| 256 | 16 | 268.08 | 271.40 | yes | 233.40 | 208.10 |
<!-- gen:random-journey:end -->

**Safety notes.** A random journey is far stronger than a journey you make up, but it only protects you if you can repeat it. Learn it with the numbered list and the one-line stories on the card, or keep the study card somewhere as safe as a password store. Anyone who sees the card can rebuild every password the journey produces. Rolling again throws the old journey away for good; there is no way to get it back.

**Same hash either way.** "Use this journey and generate" loads the journey into the Generate scene and runs the normal pipeline: canonical bytes, RFC 9497 OPRF with the server, Argon2id, then BLAKE3. Replaying the same journey by hand later produces the same canonical bytes and therefore the same output. `tests/functional/random-journey-flow.test.ts` checks this end to end, and also checks that changing a single camera view gives a different hash and a failed key check.
