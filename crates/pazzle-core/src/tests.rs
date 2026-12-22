use super::*;
use canonical::{MoveTuple, ValidationError};
use crypto_bridge::{ct_eq, hmac_sha256, sha256, to_hex};
use lockout::{evaluate_lockout, record_failure, record_success, LockoutState};

#[test]
fn test_sha256_nist_vectors() {
    assert_eq!(
        to_hex(&sha256(b"")),
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    );
    assert_eq!(
        to_hex(&sha256(b"abc")),
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
    assert_eq!(
        to_hex(&sha256(
            b"abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"
        )),
        "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"
    );
}

#[test]
fn test_hmac_sha256_rfc4231_vectors() {
    // RFC 4231 Test Case 2: key = "Jefe", data = "what do ya want for nothing?"
    let mac = hmac_sha256(b"Jefe", b"what do ya want for nothing?");
    assert_eq!(
        to_hex(&mac),
        "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843"
    );
    // Long key > 64 bytes exercises key-hashing branch
    let long_key = [0xaau8; 131];
    let mac2 = hmac_sha256(&long_key, b"Test Using Larger Than Block-Size Key - Hash Key First");
    assert_eq!(
        to_hex(&mac2),
        "60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54"
    );
}

#[test]
fn test_constant_time_equality() {
    assert!(ct_eq(b"pazzle-digest", b"pazzle-digest"));
    assert!(!ct_eq(b"pazzle-digest", b"pazzle-digesu"));
    assert!(!ct_eq(b"short", b"longer"));
}

#[test]
fn test_canonical_validation_and_encoding() {
    let moves: Vec<MoveTuple> = (0..8)
        .map(|i| MoveTuple {
            node: (i * 3) as u8,
            verb: (i % 6) as u8,
            sector: (i % 8) as u8,
            harmonic: (i % 4) as u8,
            cadence: (i % 3) as u8,
        })
        .collect();

    assert!(validate_sequence(2, false, 7_400, &moves).is_ok());
    let enc_no_cad = encode_canonical(2, false, &moves).expect("valid encode");
    assert_eq!(enc_no_cad.len(), 4 + 8 * 5);
    assert_eq!(enc_no_cad[2], 0x00);
    // Cadence bytes must be normalized to 0 when use_cadence is false
    for i in 0..8 {
        assert_eq!(enc_no_cad[4 + i * 5 + 4], 0);
    }

    let enc_cad = encode_canonical(2, true, &moves).expect("valid cadence encode");
    assert_eq!(enc_cad[2], 0x01);
    assert_eq!(enc_cad[4 + 4], 0); // Move 0 cadence always 0
    assert_eq!(enc_cad[4 + 5 + 4], 1); // Move 1 cadence preserved

    // Reject out-of-bounds
    assert_eq!(
        validate_sequence(6, false, 5_000, &moves),
        Err(ValidationError::InvalidScene(6))
    );
    assert_eq!(
        validate_sequence(0, false, 10_001, &moves),
        Err(ValidationError::DurationExceeded(10_001))
    );
    assert_eq!(
        validate_sequence(0, false, 5_000, &moves[..5]),
        Err(ValidationError::TooFewMoves(5))
    );
}

#[test]
fn test_camera_and_cadence_quantization() {
    assert_eq!(quantize_camera_sector(0.1, 0.1), 0);
    assert_eq!(quantize_camera_sector(1.7, 0.1), 1);
    assert_eq!(quantize_camera_sector(3.3, 0.1), 2);
    assert_eq!(quantize_camera_sector(-0.1, 0.1), 3);
    assert_eq!(quantize_camera_sector(0.1, 0.75), 4);
    assert_eq!(quantize_cadence_ms(250), 0);
    assert_eq!(quantize_cadence_ms(950), 1);
    assert_eq!(quantize_cadence_ms(1600), 2);
}

#[test]
fn test_entropy_math_honesty_and_bias_penalties() {
    let policy = LockoutPolicy::default();
    assert_eq!(states_per_move(), 4_608);

    // 8 diverse moves across clusters, verbs, camera sectors, and harmonics
    let diverse: Vec<MoveTuple> = (0..8)
        .map(|i| MoveTuple {
            node: ((i * 7) % 24) as u8,
            verb: (i % 6) as u8,
            sector: (i % 8) as u8,
            harmonic: (i % 4) as u8,
            cadence: (i % 3) as u8,
        })
        .collect();
    let rep_diverse = analyze_sequence(&diverse, false, &policy, 1_000_000.0);
    assert!((rep_diverse.combinatorial_bits - 99.9443).abs() < 0.01);
    assert!(rep_diverse.effective_min_bits >= 92.0);
    assert!(rep_diverse.online_breach_prob_100y < 1e-20);
    assert!(rep_diverse.strength_tier == "strong" || rep_diverse.strength_tier == "maximum");

    // 8 stationary-camera, single-verb, single-harmonic taps -> honest lower effective entropy
    let lazy: Vec<MoveTuple> = (0..8)
        .map(|i| MoveTuple {
            node: i as u8,
            verb: 0,
            sector: 0,
            harmonic: 0,
            cadence: 0,
        })
        .collect();
    let rep_lazy = analyze_sequence(&lazy, false, &policy, 1_000_000.0);
    assert!(rep_lazy.effective_min_bits < 45.0);
    assert!(rep_lazy.effective_min_bits < rep_diverse.effective_min_bits - 35.0);

    // 10 diverse moves with cadence enabled -> >115 effective bits, maximum tier
    let max_moves: Vec<MoveTuple> = (0..10)
        .map(|i| MoveTuple {
            node: ((i * 7 + 1) % 24) as u8,
            verb: (i % 6) as u8,
            sector: ((i * 3) % 8) as u8,
            harmonic: (i % 4) as u8,
            cadence: (i % 3) as u8,
        })
        .collect();
    let rep_max = analyze_sequence(&max_moves, true, &policy, 1_000_000.0);
    assert!(rep_max.combinatorial_bits > 138.0);
    assert!(rep_max.effective_min_bits >= 105.0);
    assert_eq!(rep_max.strength_tier, "maximum");
}

#[test]
fn test_exponential_backoff_and_auto_reset() {
    let policy = LockoutPolicy::default();
    let mut state = LockoutState::default();
    let t0 = 1_700_000_000_000u64;

    // 3 grace attempts -> zero lockout
    for i in 0..3 {
        let ev = record_failure(state, &policy, t0 + i * 1_000);
        assert!(!ev.is_locked);
        assert_eq!(ev.remaining_ms, 0);
        state = ev.state;
    }

    // Failure 4 -> 2s, Failure 5 -> 4s, Failure 6 -> 8s, Failure 7 -> 16s
    let expected = [2_000u64, 4_000, 8_000, 16_000, 32_000];
    let mut now = t0 + 10_000;
    for &exp_delay in &expected {
        let ev = record_failure(state, &policy, now);
        assert!(ev.is_locked);
        assert_eq!(ev.remaining_ms, exp_delay);
        state = ev.state;
        now += exp_delay + 1;
    }

    // Auto-reset after quiet window (24h)
    let after_quiet = evaluate_lockout(state, &policy, state.last_failure_ms + policy.auto_reset_quiet_ms);
    assert!(after_quiet.auto_reset_applied);
    assert!(!after_quiet.is_locked);
    assert_eq!(after_quiet.state.failed_attempts, 0);

    // Explicit success resets immediately
    assert_eq!(record_success().failed_attempts, 0);

    // 100-year online attempts cap accounts for optimal burst-then-auto-reset strategy (~18 attempts/day -> ~650k/100y)
    let cap_100y = max_attempts_in_seconds(&policy, 100 * 31_557_600);
    assert!(cap_100y > 36_500 && cap_100y < 1_000_000);
}

#[test]
fn test_wasm_abi_roundtrip() {
    assert_eq!(pazzle_version_packed(), 0x00020200);
    assert_eq!(pazzle_states_per_move(), 4_608);
    assert!((pazzle_combinatorial_bits(8, 0) - 99.9443).abs() < 0.01);

    pazzle_input_clear();
    let tenant = b"acme-enterprise";
    let user = b"alice.chen";
    let mut payload = Vec::new();
    payload.push(1); // scene 1
    payload.push(0); // no cadence
    payload.extend_from_slice(&6_400u32.to_be_bytes());
    payload.extend_from_slice(&(tenant.len() as u16).to_be_bytes());
    payload.extend_from_slice(tenant);
    payload.extend_from_slice(&(user.len() as u16).to_be_bytes());
    payload.extend_from_slice(user);
    payload.push(8); // 8 moves
    for i in 0..8u8 {
        payload.push((i * 3) % 24);
        payload.push(i % 6);
        payload.push(i % 8);
        payload.push(i % 4);
        payload.push(0);
    }
    for b in payload {
        pazzle_input_push(b as u32);
    }
    let rc = pazzle_eval_payload();
    assert_eq!(rc, 0);
    let len = pazzle_output_len() as usize;
    let mut out = Vec::with_capacity(len);
    for i in 0..len {
        out.push(pazzle_output_byte(i as u32) as u8);
    }
    let json = String::from_utf8(out).expect("utf8 json");
    assert!(json.contains("\"ok\":true"));
    assert!(json.contains("\"strengthTier\":\"strong\""));
    assert!(json.contains("\"commitmentHex\":\""));
}
