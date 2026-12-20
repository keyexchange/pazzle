# What the palace can and cannot prove · v1.1.0

**PROTOTYPE only · Author: Prof Ash**

## Changing the artwork preserves the credential space

Each of four rooms holds six figures. For a zero-based room number r and position j, the stored node is `6r + j`. Dividing by six recovers the room as quotient and position as remainder. Every old node therefore corresponds to exactly one new location. Room changes without choosing a figure contribute no secret value. The review story is determined by the moves; it contributes no independent choices either.

The formulas below count unconstrained encodings, not human behavior. The ten-second limit can exclude combinations of rhythm intervals. The server stores the world, length and cadence flag with the account, so they should not be treated as inherently secret.

## 1. Formal State-Space Definition

A Pazzle credential consists of a secret scene choice $s$, a cadence mode flag $b \in \{0, 1\}$, and an ordered sequence of $k$ moves $\mathbf{m} = (m_1, m_2, \dots, m_k)$ performed within $\Delta T \le 10{,}000\text{ ms}$, with $k \in [6, 16]$:

- **Scene selection** $s \in \{0, 1, \dots, 5\}$: $S = 6$ visually distinct 3D worlds ($\log_2 6 = 2.5850\text{ bits}$). The UI does not provide an enrolled-world hint during sign-in.
- **Target landmark** $n_i \in \{0, \dots, 23\}$: $N = 24$ spatially separated 3D landmarks arranged in 4 clusters of 6 ($\log_2 24 = 4.5850\text{ bits}$).
- **Interaction verb** $v_i \in \{0, \dots, 5\}$: $V = 6$ discrete gestures (`Tap`, `Double-Tap`, `Hold`, `Orbit-CW`, `Orbit-CCW`, `Chord`) ($\log_2 6 = 2.5850\text{ bits}$).
- **Camera vantage sector** $c_i \in \{0, \dots, 7\}$: $C = 8$ quantized spherical sectors (4 compass quadrants × 2 elevation bands, threshold `0.42 rad`) ($\log_2 8 = 3.0000\text{ bits}$).
- **Harmonic modifier** $p_i \in \{0, \dots, 3\}$: $P = 4$ discrete states (`Pure`, `Echo`, `Prism`, `Nova`) ($\log_2 4 = 2.0000\text{ bits}$).
- **Optional cadence bucket** $r_i \in \{0, 1, 2\}$ (for moves $i \ge 2$ when $b = 1$): $R = 3$ inter-move intervals (`Brisk < 600ms`, `Steady 600–1399ms`, `Measured >= 1400ms`) ($\log_2 3 = 1.5850\text{ bits/transition}$).

### 1.1 Per-Move Multiplicative Cardinality

Without cadence timing ($b = 0$), each move draws from:

$$M = N \times V \times C \times P = 24 \times 6 \times 8 \times 4 = 4{,}608 \text{ distinct states/move}$$

$$H_{\text{move}} = \log_2(4{,}608) = 12.169925\text{ bits/move}$$

### 1.2 Ordered strings with repetition, ignoring time constraints

For fixed length $k$ without cadence ($b = 0$):

$$|\Omega_0(k)| = S \cdot M^k = 6 \cdot 4{,}608^k, \qquad H_{\max,0}(k) = \log_2(6) + k \log_2(4{,}608)$$

For fixed length $k$ with cadence enabled ($b = 1$):

$$|\Omega_1(k)| = S \cdot M^k \cdot R^{k-1} = 6 \cdot 4{,}608^k \cdot 3^{k-1}, \qquad H_{\max,1}(k) = \log_2(6) + k \log_2(4{,}608) + (k - 1)\log_2(3)$$

Across the full variable-length union space $k \in \{6, \dots, 16\}$ (without cadence):

$$|\Omega_{\text{union},0}| = \sum_{k=6}^{16} 6 \cdot 4{,}608^k = 6 \cdot \frac{4{,}608^{17} - 4{,}608^6}{4{,}608 - 1} \approx 2.48 \times 10^{59} \text{ sequences } (197.30\text{ bits})$$

## Interpreting the numbers

Without cadence, eight moves across six equally available worlds give about 99.94 bits of *capacity*. Only a uniform distribution over that entire set would have that much min-entropy. A deterministic favorite story can have no uncertainty at all, even with many different gestures. A score calculated from one route is not a measurement of a population's choice probabilities. For a uniformly sampled secret among N possible encodings, a single independent uniform guess matches with probability 1/N. No measured probability for human-chosen routes follows from these counts.

The lab's retry simulation illustrates selected schedules, not a proven upper bound. An earlier version incorrectly presented the simulation, a synthetic diversity score and a time budget as proof of safety and typical human performance. Those claims are withdrawn.

## How to evaluate the memory design

Compare the original and palace layouts in a counterbalanced study with disposable tasks, not personal credentials. Keep action counts and devices comparable. Measure immediate and delayed unaided recall, time from first to last move, proportion finishing within ten seconds, and wrong-room versus wrong-action errors. Count abandonments and report results separately for touch, pointers and keyboards. No such trial is included here.
