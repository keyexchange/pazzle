# ADR-0004: Memory-palace journeys (protocol v2)

Status: Accepted for 2.0.0 · Author: Prof Ash (ash@keyexchange.org)

## Context

Version 1.0.0 asks people to touch abstract shapes in six orbit worlds. The 3D orbit view,
the live entropy panel and the Math & Lockout Lab worked well. What was missing is a reason
for the sequence to stick in memory. Version 1.1.0 tried figurines in a flat diorama and lost
the 3D view and the live math, so it was rolled back.

The method of loci (the journey method used by memory competitors) works because people are
very good at remembering places and routes, and because a vivid, interacting image left at a
known spot can be recalled by walking the route in the mind. The research notes are in
[docs/research/memory-palace.md](../research/memory-palace.md).

## Decision

Add protocol v2 next to protocol v1. Existing v1 keys keep working, byte for byte.

### Palaces

Ten familiar places (`scene` 0..9): Family Home, Kitchen, Classroom, Office, Market Street,
Park Garden, Train Station, Harbor Beach, Museum Hall, Forest Campsite.

Each palace has:

- 24 **stations** (loci) along one numbered walking path with a fixed direction, grouped in
  4 zones of 6 (for example hall, living room, stairs, bedroom), spread over floor, table,
  shelf and overhead heights so each station is distinct.
- 24 **things** (items) that belong in that place: characters and objects with clearly
  different shapes and colours.

### One move

A move leaves one thing at one station and makes it do something:

| Field | Range | Meaning |
|---|---|---|
| `locus` | 0..23 | Station on the walk |
| `item` | 0..23 | Character or object from that palace |
| `action` | 0..5 | Stand, Spin, Hop, Topple, Grow, Float |
| `view` | 0..7 | Camera vantage when placed: 4 compass quadrants x 2 heights |
| `tint` | 0..3 | Glow colour: Gold, Rose, Sea, Leaf |
| `cadence` | 0..2 | Optional rhythm since the previous move: brisk, steady, measured |

States per move = 24 x 24 x 6 x 8 x 4 = 110,592 (about 16.75 bits), times 3 with rhythm.
A journey has 6 to 16 moves and must be performed within 10 seconds when signing in.
Study and practice are untimed. Each move needs two pointing steps (a thing and a station), so
by a Fitts's-law estimate (not a measurement, see `docs/mathematical-proof.md` section 5) a
practiced 6-move journey takes roughly 5 to 10 seconds; longer journeys may not fit without practice.

The secret journey may visit stations in any order. The station numbers help the person
plan a route; the estimator gives less credit to steps that simply follow the numbered walk,
because an attacker would try those first.

### Canonical bytes (v2)

```
byte 0      protocol = 0x02
byte 1      scene (0..9)
byte 2      flags (bit 0 = rhythm on)
byte 3      move count k (6..16)
then k x 6  locus, item, action, view, tint, cadence
```

Cadence is written as 0 for move 0 and whenever rhythm is off. v1 canonical bytes start with
0x01 and keep their 5-byte move layout, so the two can never collide. The commitment
(domain-separated SHA-256 then server-side Argon2id with a per-account salt and pepper) is
unchanged.

### Bias-adjusted (effective) entropy for v2

Same shape as v1 with two extra discounts that model human route choice:

- Locus: same station as the previous move 0.35x; the next or previous station on the
  numbered walk 0.55x; same zone 0.85x; otherwise full.
- Item: same thing as the previous move 0.35x; a thing already used earlier 0.6x;
  otherwise full.
- Action, view, tint and cadence: as v1 verb, sector, harmonic and cadence.
- An exact repeat of the previous move adds 0.5 bit.
- Never more than the combinatorial ceiling.

### Server

- Requests carry `protocol: 1 | 2` (missing means 1 for older clients).
- Scene range: 0..5 for v1, 0..9 for v2. Accounts store their protocol; sign-in with the
  wrong protocol fails like a wrong sequence (no oracle).
- SQLite schema gains `protocol INTEGER NOT NULL DEFAULT 1` through an idempotent migration.

## Options considered

1. **Replace v1 with v2.** Simpler code, but every enrolled key breaks. Rejected.
2. **Item only, no station.** 24 x 6 x 8 x 4 = 4,608 states per move (same as v1), but the
   journey has no places, which is the whole point of the method. Rejected.
3. **Station + item, any order (chosen).** Keeps the place-and-image pairing the research
   supports and adds about 4.6 bits per move over v1.
4. **Stations forced in walk order.** Closest to competition practice but cuts the station
   field to C(24, k) total choices. Rejected; the walk order is offered as a guide instead,
   and the estimator discounts it.

## Verification

- Rust unit tests for v2 validation, canonical bytes, entropy discounts and v1 byte parity.
- WASM loader tests in Vitest against the built `public/wasm/pazzle_core.wasm`.
- Functional HTTP tests that enroll and sign in with both protocols.
- Math tables in `docs/mathematical-proof.md` are regenerated from the built WASM.
