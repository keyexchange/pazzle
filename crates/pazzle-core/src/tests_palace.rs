//! Protocol 2 (memory-palace journeys) tests and protocol 1 byte-parity checks. See ADR-0004.

use super::*;
use canonical::{
    encode_palace_canonical, validate_palace_sequence, PalaceMove, ValidationError, MAX_MOVES,
    MIN_MOVES, PALACE_PROTOCOL_VERSION,
};
use entropy::{
    analyze_palace_sequence, finish_report, palace_combinatorial_entropy_bits, palace_item_factor,
    palace_locus_factor, palace_states_per_move, Uniques,
};

fn pm(locus: u8, item: u8, action: u8, view: u8, tint: u8, cadence: u8) -> PalaceMove {
    PalaceMove { locus, item, action, view, tint, cadence }
}

fn varied(k: usize) -> Vec<PalaceMove> {
    (0..k)
        .map(|i| pm(((i * 7 + 3) % 24) as u8, ((i * 5 + 1) % 24) as u8, (i % 6) as u8, ((i * 3) % 8) as u8, (i % 4) as u8, (i % 3) as u8))
        .collect()
}

/// Journey with one action, one view and one tint, so only stations and things earn
/// per-step credit. That makes the effective bits easy to compute by hand.
fn flat(steps: &[(u8, u8)]) -> Vec<PalaceMove> {
    steps.iter().map(|&(l, i)| pm(l, i, 2, 5, 1, 0)).collect()
}

const L24: f64 = 4.584962500721156; // log2(24)
const L10: f64 = 3.321928094887362; // log2(10)
const L6: f64 = 2.584962500721156; // log2(6)
const L8: f64 = 3.0; // log2(8)

/// Effective bits of a `flat` journey before the first per-step term.
fn flat_base() -> f64 {
    L10 + L24 + L24 + L6 * 0.25 + L8
}

fn assert_close(actual: f64, expected: f64) {
    assert!((actual - expected).abs() < 1e-9, "actual {actual} expected {expected}");
}

fn eval(moves: &[PalaceMove], cadence: bool) -> entropy::EntropyReport {
    analyze_palace_sequence(moves, cadence, &LockoutPolicy::default(), 1_000_000.0)
}

#[test]
fn palace_state_space_and_ceiling() {
    assert_eq!(palace_states_per_move(), 110_592);
    assert_eq!(pazzle_palace_states_per_move(), 110_592);
    assert_eq!(palace_combinatorial_entropy_bits(0, true), 0.0);
    let per_move = 110_592f64.log2();
    for k in MIN_MOVES..=MAX_MOVES {
        let plain = L10 + (k as f64) * per_move;
        assert_close(palace_combinatorial_entropy_bits(k, false), plain);
        assert_close(palace_combinatorial_entropy_bits(k, true), plain + ((k - 1) as f64) * 3f64.log2());
        assert_close(pazzle_palace_combinatorial_bits(k as u32, 1), plain + ((k - 1) as f64) * 3f64.log2());
    }
    // A single move with rhythm has no interval to time.
    assert_close(palace_combinatorial_entropy_bits(1, true), L10 + per_move);
    // log2(24), about 4.585 bits, more per move than protocol 1 (24 things on top of 4,608 states).
    assert_close(per_move - (states_per_move() as f64).log2(), L24);
}

#[test]
fn palace_validation_bounds() {
    let ok = varied(8);
    assert_eq!(validate_palace_sequence(9, true, 10_000, &ok), Ok(()));
    assert_eq!(validate_palace_sequence(10, false, 0, &ok), Err(ValidationError::InvalidScene(10)));
    assert_eq!(validate_palace_sequence(0, false, 0, &ok[..5]), Err(ValidationError::TooFewMoves(5)));
    assert_eq!(validate_palace_sequence(0, false, 0, &varied(17)), Err(ValidationError::TooManyMoves(17)));
    assert_eq!(validate_palace_sequence(0, false, 0, &varied(16)), Ok(()));
    assert_eq!(validate_palace_sequence(0, false, 10_001, &ok), Err(ValidationError::DurationExceeded(10_001)));

    let mut bad = ok.clone();
    bad[3].locus = 24;
    assert_eq!(validate_palace_sequence(0, false, 0, &bad), Err(ValidationError::InvalidLocus { index: 3, value: 24 }));
    let mut bad = ok.clone();
    bad[4].item = 24;
    assert_eq!(validate_palace_sequence(0, false, 0, &bad), Err(ValidationError::InvalidItem { index: 4, value: 24 }));
    let mut bad = ok.clone();
    bad[0].action = 6;
    assert_eq!(validate_palace_sequence(0, false, 0, &bad), Err(ValidationError::InvalidAction { index: 0, value: 6 }));
    let mut bad = ok.clone();
    bad[7].view = 8;
    assert_eq!(validate_palace_sequence(0, false, 0, &bad), Err(ValidationError::InvalidView { index: 7, value: 8 }));
    let mut bad = ok.clone();
    bad[1].tint = 4;
    assert_eq!(validate_palace_sequence(0, false, 0, &bad), Err(ValidationError::InvalidTint { index: 1, value: 4 }));
    let mut bad = ok.clone();
    bad[2].cadence = 3;
    assert_eq!(validate_palace_sequence(0, true, 0, &bad), Err(ValidationError::InvalidCadence { index: 2, value: 3 }));
    // With rhythm off the cadence byte is ignored and written as 0.
    assert_eq!(validate_palace_sequence(0, false, 0, &bad), Ok(()));
    // Largest legal values on every field.
    let top: Vec<PalaceMove> = (0..6).map(|_| pm(23, 23, 5, 7, 3, 2)).collect();
    assert_eq!(validate_palace_sequence(9, true, 0, &top), Ok(()));
}

#[test]
fn palace_canonical_layout() {
    let moves = vec![
        pm(0, 1, 2, 3, 0, 2),
        pm(5, 6, 1, 7, 3, 1),
        pm(23, 23, 5, 0, 1, 2),
        pm(12, 0, 0, 4, 2, 0),
        pm(7, 18, 3, 6, 3, 1),
        pm(1, 9, 4, 2, 0, 2),
    ];
    let with_rhythm = encode_palace_canonical(9, true, &moves).expect("valid");
    let expected_rhythm: Vec<u8> = vec![
        0x02, 9, 0x01, 6, //
        0, 1, 2, 3, 0, 0, // move 0 cadence forced to 0
        5, 6, 1, 7, 3, 1, //
        23, 23, 5, 0, 1, 2, //
        12, 0, 0, 4, 2, 0, //
        7, 18, 3, 6, 3, 1, //
        1, 9, 4, 2, 0, 2,
    ];
    assert_eq!(with_rhythm, expected_rhythm);
    assert_eq!(with_rhythm.len(), 4 + 6 * 6);
    assert_eq!(with_rhythm[0], PALACE_PROTOCOL_VERSION);

    let no_rhythm = encode_palace_canonical(9, false, &moves).expect("valid");
    assert_eq!(no_rhythm[2], 0x00);
    for i in 0..6 {
        assert_eq!(no_rhythm[4 + i * 6 + 5], 0, "cadence byte of move {i}");
        assert_eq!(no_rhythm[4 + i * 6..4 + i * 6 + 5], with_rhythm[4 + i * 6..4 + i * 6 + 5]);
    }
    assert_eq!(encode_palace_canonical(10, false, &moves), Err(ValidationError::InvalidScene(10)));

    // v1 and v2 encodings can never collide: the first byte is the protocol.
    let v1_moves: Vec<MoveTuple> = moves
        .iter()
        .map(|m| MoveTuple { node: m.locus, verb: m.action, sector: m.view, harmonic: m.tint, cadence: m.cadence })
        .collect();
    let v1 = encode_canonical(5, true, &v1_moves).expect("valid v1");
    assert_eq!(v1[0], 0x01);
    assert_ne!(v1[0], with_rhythm[0]);
}

#[test]
fn palace_locus_and_item_factors() {
    assert_eq!(palace_locus_factor(4, 4), 0.35);
    assert_eq!(palace_locus_factor(4, 5), 0.55);
    assert_eq!(palace_locus_factor(5, 4), 0.55);
    // Adjacent stations across a zone border still follow the walk.
    assert_eq!(palace_locus_factor(5, 6), 0.55);
    assert_eq!(palace_locus_factor(0, 3), 0.85);
    assert_eq!(palace_locus_factor(23, 18), 0.85);
    assert_eq!(palace_locus_factor(5, 7), 1.0);
    // The walk is a path, not a loop.
    assert_eq!(palace_locus_factor(23, 0), 1.0);
    assert_eq!(palace_locus_factor(0, 23), 1.0);

    let earlier = [pm(0, 3, 0, 0, 0, 0), pm(1, 9, 0, 0, 0, 0)];
    assert_eq!(palace_item_factor(&earlier, 9), 0.35);
    assert_eq!(palace_item_factor(&earlier, 3), 0.6);
    assert_eq!(palace_item_factor(&earlier, 4), 1.0);
    assert_eq!(palace_item_factor(&[], 4), 1.0);
}

#[test]
fn palace_entropy_each_discount_applied() {
    // Six far-apart stations in different zones and six new things: full credit every step.
    let full = flat(&[(0, 0), (8, 1), (16, 2), (2, 3), (10, 4), (18, 5)]);
    let r = eval(&full, false);
    assert_close(r.effective_min_bits, flat_base() + 5.0 * (L24 + L24));
    assert_eq!(r.unique_nodes, 6);
    assert_eq!(r.unique_items, 6);
    assert_eq!(r.unique_verbs, 1);
    assert_eq!(r.unique_sectors, 1);
    assert_eq!(r.unique_harmonics, 1);
    assert_eq!(r.protocol, 2);
    assert_eq!(r.states_per_move, 110_592);

    // Same station as previous move (last step only).
    let same = flat(&[(0, 0), (8, 1), (16, 2), (2, 3), (10, 4), (10, 5)]);
    assert_close(eval(&same, false).effective_min_bits, flat_base() + 4.0 * (2.0 * L24) + L24 * 0.35 + L24);
    // Next station on the walk.
    let next = flat(&[(0, 0), (8, 1), (16, 2), (2, 3), (10, 4), (11, 5)]);
    assert_close(eval(&next, false).effective_min_bits, flat_base() + 4.0 * (2.0 * L24) + L24 * 0.55 + L24);
    // Previous station on the walk.
    let back = flat(&[(0, 0), (8, 1), (16, 2), (2, 3), (10, 4), (9, 5)]);
    assert_close(eval(&back, false).effective_min_bits, flat_base() + 4.0 * (2.0 * L24) + L24 * 0.55 + L24);
    // Same zone, not adjacent.
    let zone = flat(&[(0, 0), (8, 1), (16, 2), (2, 3), (10, 4), (7, 5)]);
    assert_close(eval(&zone, false).effective_min_bits, flat_base() + 4.0 * (2.0 * L24) + L24 * 0.85 + L24);
    // Same thing as previous move.
    let same_item = flat(&[(0, 0), (8, 1), (16, 2), (2, 3), (10, 4), (18, 4)]);
    assert_close(eval(&same_item, false).effective_min_bits, flat_base() + 4.0 * (2.0 * L24) + L24 + L24 * 0.35);
    assert_eq!(eval(&same_item, false).unique_items, 5);
    // A thing used earlier in the journey.
    let reused = flat(&[(0, 0), (8, 1), (16, 2), (2, 3), (10, 4), (18, 1)]);
    assert_close(eval(&reused, false).effective_min_bits, flat_base() + 4.0 * (2.0 * L24) + L24 + L24 * 0.6);
    // Exact repeat of the previous move adds half a bit.
    let repeat = flat(&[(0, 0), (8, 1), (16, 2), (2, 3), (10, 4), (10, 4)]);
    assert_close(eval(&repeat, false).effective_min_bits, flat_base() + 4.0 * (2.0 * L24) + 0.5);
    // Careless walk: stations 0,1,2,... in order with one thing repeated each time.
    let careless = flat(&[(0, 0), (1, 0), (2, 0), (3, 0), (4, 0), (5, 0)]);
    let rc = eval(&careless, false);
    assert_close(rc.effective_min_bits, flat_base() + 5.0 * (L24 * 0.55 + L24 * 0.35));
    assert_eq!(rc.strength_tier, "weak");
}

#[test]
fn palace_entropy_shared_terms_match_protocol_one() {
    // Action/view/tint/cadence use the protocol 1 verb/sector/harmonic/cadence rules, so a v2
    // journey whose stations and things always earn full credit differs from the matching v1
    // sequence by exactly the extra scene, station and thing terms.
    let k = 10;
    let v2: Vec<PalaceMove> = (0..k)
        .map(|i| pm(((i * 7) % 24) as u8, i as u8, (i % 6) as u8, ((i * 3) % 8) as u8, (i % 4) as u8, (i % 3) as u8))
        .collect();
    let v1: Vec<MoveTuple> = v2
        .iter()
        .map(|m| MoveTuple { node: m.locus, verb: m.action, sector: m.view, harmonic: m.tint, cadence: m.cadence })
        .collect();
    for cadence in [false, true] {
        let r2 = eval(&v2, cadence);
        let r1 = analyze_sequence(&v1, cadence, &LockoutPolicy::default(), 1_000_000.0);
        // v1 node credit: steps 7 apart are in different clusters of 6 or the same cluster.
        let mut v1_node = L24;
        let mut v2_locus = L24;
        for i in 1..k {
            let (p, c) = (v2[i - 1].locus, v2[i].locus);
            v1_node += if p / 6 == c / 6 { L24 * 0.85 } else { L24 };
            v2_locus += L24 * palace_locus_factor(p, c);
        }
        let expected = r1.effective_min_bits - 6f64.log2() - v1_node + L10 + v2_locus + (k as f64) * L24;
        assert_close(r2.effective_min_bits, expected.min(r2.combinatorial_bits));
        assert!(r2.effective_min_bits <= r2.combinatorial_bits);
        assert_eq!(r2.unique_items, k);
        assert_eq!(r2.unique_verbs, r1.unique_verbs);
        assert_eq!(r2.unique_sectors, r1.unique_sectors);
        assert_eq!(r2.unique_harmonics, r1.unique_harmonics);
    }
}

#[test]
fn palace_ceiling_and_empty() {
    let policy = LockoutPolicy::default();
    // The shared tail never reports more than the combinatorial ceiling.
    let u = Uniques { nodes: 1, verbs: 1, sectors: 1, harmonics: 1, items: 1 };
    let clamped = finish_report(6, 110_592, 50.0, 80.0, u, 2, &policy, 1_000_000.0);
    assert_eq!(clamped.effective_min_bits, 50.0);
    assert_eq!(clamped.combinatorial_bits, 50.0);
    assert_eq!(clamped.strength_tier, "fair");
    // Huge values report a zero online breach chance.
    let u = Uniques { nodes: 1, verbs: 1, sectors: 1, harmonics: 1, items: 1 };
    let huge = finish_report(6, 110_592, 2000.0, 1500.0, u, 2, &policy, 0.0);
    assert_eq!(huge.online_breach_prob_100y, 0.0);
    assert_eq!(huge.strength_tier, "maximum");

    for k in MIN_MOVES..=MAX_MOVES {
        for cadence in [false, true] {
            let r = eval(&varied(k), cadence);
            assert!(r.effective_min_bits <= r.combinatorial_bits + 1e-12);
            assert!(r.effective_min_bits > 0.8 * r.combinatorial_bits, "k={k} cadence={cadence}");
        }
    }
    let max = eval(&varied(16), true);
    assert_eq!(max.strength_tier, "maximum");
    assert!(max.combinatorial_bits > 290.0);

    let empty = eval(&[], true);
    assert_eq!(empty.move_count, 0);
    assert_eq!(empty.protocol, 2);
    assert_eq!(empty.states_per_move, 110_592);
    assert_eq!(empty.strength_tier, "empty");
    // Out-of-range bytes are ignored by the counters rather than panicking.
    let wild = vec![pm(200, 200, 200, 200, 200, 200); 6];
    let w = eval(&wild, true);
    assert_eq!(w.unique_nodes, 0);
    assert_eq!(w.unique_items, 0);
}

#[test]
fn protocol_one_bytes_and_numbers_unchanged() {
    // Reference values produced by the 1.0.0 WASM build (tests/fixtures/pazzle_core_v1.0.0.wasm).
    let moves: Vec<MoveTuple> = (0..8u8)
        .map(|i| MoveTuple { node: (i * 3) % 24, verb: i % 6, sector: i % 8, harmonic: i % 4, cadence: 0 })
        .collect();
    let canonical = encode_canonical(1, false, &moves).expect("valid");
    assert_eq!(
        to_hex(&canonical),
        "0101000800000000000301010100060202020009030303000c040400000f0505010012000602001501070300"
    );
    assert_eq!(
        to_hex(&crypto_bridge::sequence_commitment(b"acme-enterprise", b"alice.chen", &canonical)),
        "a434cbb97f83f27f2998334b3e7679c87726cf34c145da7cee6f92d6e94ce58f"
    );
    let r = analyze_sequence(&moves, false, &LockoutPolicy::default(), 1_000_000.0);
    assert_eq!(format!("{:.4}", r.effective_min_bits), "93.6993");
    assert_eq!(format!("{:.4}", r.combinatorial_bits), "99.9444");
    assert_eq!(format!("{:.6e}", r.online_breach_prob_100y), "3.319638e-23");
    assert_eq!(format!("{:.4}", r.offline_crack_years_log10), "14.4062");
    assert_eq!(r.unique_items, 0);
    assert_eq!(r.protocol, 1);
    assert_eq!(r.strength_tier, "strong");

    let moves2: Vec<MoveTuple> = (0..10u8)
        .map(|i| MoveTuple { node: (i * 7 + 1) % 24, verb: i % 6, sector: (i * 3) % 8, harmonic: i % 4, cadence: i % 3 })
        .collect();
    let c2 = encode_canonical(5, true, &moves2).expect("valid");
    assert_eq!(
        to_hex(&crypto_bridge::sequence_commitment(b"t", b"u", &c2)),
        "ce5f8b9d59ba3c5fad449a36d451fed548ce1c01cff381398a441c0262093a5b"
    );
    let r2 = analyze_sequence(&moves2, true, &LockoutPolicy::default(), 1_000_000.0);
    assert_eq!(format!("{:.4}", r2.effective_min_bits), "134.0324");
    assert_eq!(format!("{:.4}", r2.combinatorial_bits), "138.5489");
}

fn push_payload(scene: u8, cadence: bool, duration: u32, tenant: &[u8], user: &[u8], count: u8, move_bytes: &[u8]) {
    let mut payload = vec![scene, u8::from(cadence)];
    payload.extend_from_slice(&duration.to_be_bytes());
    payload.extend_from_slice(&(tenant.len() as u16).to_be_bytes());
    payload.extend_from_slice(tenant);
    payload.extend_from_slice(&(user.len() as u16).to_be_bytes());
    payload.extend_from_slice(user);
    payload.push(count);
    payload.extend_from_slice(move_bytes);
    pazzle_input_clear();
    for b in payload {
        pazzle_input_push(u32::from(b));
    }
}

fn read_output() -> String {
    let len = pazzle_output_len() as usize;
    let out: Vec<u8> = (0..len).map(|i| pazzle_output_byte(i as u32) as u8).collect();
    String::from_utf8(out).expect("utf8")
}

#[test]
fn palace_wasm_abi_roundtrip_and_errors() {
    let moves = varied(8);
    let bytes: Vec<u8> = moves.iter().flat_map(|m| [m.locus, m.item, m.action, m.view, m.tint, m.cadence]).collect();
    push_payload(7, true, 8_000, b"acme", b"bob", 8, &bytes);
    assert_eq!(pazzle_eval_palace_payload(), 0);
    let json = read_output();
    let canonical = encode_palace_canonical(7, true, &moves).expect("valid");
    let commit = crypto_bridge::sequence_commitment(b"acme", b"bob", &canonical);
    assert!(json.starts_with("{\"ok\":true,\"protocol\":2,"), "{json}");
    assert!(json.contains(&format!("\"canonicalHex\":\"{}\"", to_hex(&canonical))));
    assert!(json.contains(&format!("\"commitmentHex\":\"{}\"", to_hex(&commit))));
    assert!(json.contains("\"statesPerMove\":110592"));
    assert!(json.contains("\"uniqueItems\":8"));
    assert!(json.contains("\"uniqueNodes\":8"));

    // Same commitment for the same journey, different for a one-byte change.
    let mut changed = bytes.clone();
    changed[1] = (changed[1] + 1) % 24;
    push_payload(7, true, 8_000, b"acme", b"bob", 8, &changed);
    assert_eq!(pazzle_eval_palace_payload(), 0);
    assert!(!read_output().contains(&to_hex(&commit)));

    // Error codes match protocol 1: short buffer, bad tenant, bad user, length, validation.
    pazzle_input_clear();
    for b in [1u8, 2, 3] {
        pazzle_input_push(u32::from(b));
    }
    assert_eq!(pazzle_eval_palace_payload(), 1);
    assert_eq!(read_output(), "{\"ok\":false,\"errorCode\":1}");
    pazzle_input_clear();
    for b in [0u8, 0, 0, 0, 0, 0, 0xff, 0xff, 0, 0, 0] {
        pazzle_input_push(u32::from(b));
    }
    assert_eq!(pazzle_eval_palace_payload(), 2);
    pazzle_input_clear();
    for b in [0u8, 0, 0, 0, 0, 0, 0, 0, 0xff, 0xff, 0] {
        pazzle_input_push(u32::from(b));
    }
    assert_eq!(pazzle_eval_palace_payload(), 3);
    // A protocol 1 payload (5 bytes per move) is rejected by the palace entry point.
    push_payload(1, false, 5_000, b"t", b"u", 8, &[0u8; 40]);
    assert_eq!(pazzle_eval_palace_payload(), 4);
    push_payload(10, false, 5_000, b"t", b"u", 8, &bytes);
    assert_eq!(pazzle_eval_palace_payload(), 5);
    push_payload(3, false, 10_001, b"t", b"u", 8, &bytes);
    assert_eq!(pazzle_eval_palace_payload(), 5);

    // Protocol 1 entry point still answers in the 1.0.0 shape plus protocol and uniqueItems.
    let v1: Vec<u8> = (0..8u8).flat_map(|i| [(i * 3) % 24, i % 6, i % 8, i % 4, 0]).collect();
    push_payload(1, false, 6_400, b"acme-enterprise", b"alice.chen", 8, &v1);
    assert_eq!(pazzle_eval_payload(), 0);
    let j1 = read_output();
    assert!(j1.contains("\"protocol\":1,"));
    assert!(j1.contains("\"uniqueItems\":0,"));
    assert!(j1.contains("\"commitmentHex\":\"a434cbb97f83f27f2998334b3e7679c87726cf34c145da7cee6f92d6e94ce58f\""));
    assert!(j1.contains("\"effectiveMinBits\":93.6993,"));
    // A palace payload is rejected by the protocol 1 entry point.
    push_payload(1, false, 6_400, b"t", b"u", 8, &bytes);
    assert_eq!(pazzle_eval_payload(), 4);
    push_payload(6, false, 6_400, b"t", b"u", 8, &v1);
    assert_eq!(pazzle_eval_payload(), 5);
    assert_eq!(pazzle_version_packed(), 0x0002_0200);
}
