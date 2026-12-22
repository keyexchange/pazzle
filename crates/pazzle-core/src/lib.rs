#![deny(unsafe_code)]
//! Pazzle Core — Memory-safe Rust and WebAssembly engine for 3D spatial-action
//! canonicalization, bias-adjusted entropy analysis, exponential backoff lockout,
//! and domain-separated SHA-256/HMAC commitments.
//!
//! All domain modules (`canonical`, `crypto_bridge`, `entropy`, `lockout`) forbid
//! unsafe code. Only the `#[no_mangle]` WebAssembly ABI symbols opt into symbol
//! export naming, with zero unsafe blocks and zero raw pointer dereferences.

pub mod canonical;
pub mod crypto_bridge;
pub mod entropy;
pub mod generator;
pub mod lockout;
mod wordlist;

use std::cell::RefCell;
use zeroize::Zeroize;

use canonical::{
    encode_canonical, encode_palace_canonical, quantize_cadence_ms, quantize_camera_sector,
    validate_palace_sequence, validate_sequence, MoveTuple, PalaceMove,
};
use crypto_bridge::{sequence_commitment, to_hex};
use entropy::{
    analyze_palace_sequence, analyze_sequence, combinatorial_entropy_bits,
    palace_combinatorial_entropy_bits, palace_states_per_move, states_per_move, EntropyReport,
};
use lockout::{delay_for_failure, max_attempts_in_seconds, LockoutPolicy};

// Safe thread-local I/O buffers for the zero-pointer WebAssembly ABI.
thread_local! {
    static WASM_IN: RefCell<Vec<u8>> = RefCell::new(Vec::with_capacity(256));
    static WASM_OUT: RefCell<Vec<u8>> = RefCell::new(Vec::with_capacity(512));
}

// SAFETY: Every exported symbol is uniquely prefixed with `pazzle_` for the
// WebAssembly ABI. None of the function bodies execute unsafe blocks or touch raw pointers.
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_version_packed() -> u32 {
    // Major=2, Minor=2, Patch=0 -> 0x00020200
    (2 << 16) | (2 << 8)
}

#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_palace_states_per_move() -> u32 {
    palace_states_per_move()
}

#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_palace_combinatorial_bits(move_count: u32, use_cadence: u32) -> f64 {
    palace_combinatorial_entropy_bits(move_count as usize, use_cadence != 0)
}

#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_states_per_move() -> u32 {
    states_per_move()
}

#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_combinatorial_bits(move_count: u32, use_cadence: u32) -> f64 {
    combinatorial_entropy_bits(move_count as usize, use_cadence != 0)
}

#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_quantize_sector(azimuth_rad: f64, elevation_rad: f64) -> u32 {
    quantize_camera_sector(azimuth_rad, elevation_rad) as u32
}

#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_quantize_cadence(delta_ms: u32) -> u32 {
    quantize_cadence_ms(delta_ms) as u32
}

#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_lockout_delay_ms(
    grace_attempts: u32,
    base_delay_ms: u64,
    multiplier: u32,
    max_delay_ms: u64,
    failure_number: u32,
) -> u64 {
    let policy = LockoutPolicy {
        grace_attempts,
        base_delay_ms,
        multiplier,
        max_delay_ms,
        auto_reset_quiet_ms: max_delay_ms,
    };
    delay_for_failure(&policy, failure_number)
}

#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_max_attempts(
    grace_attempts: u32,
    base_delay_ms: u64,
    multiplier: u32,
    max_delay_ms: u64,
    auto_reset_quiet_ms: u64,
    horizon_seconds: u64,
) -> u64 {
    let policy = LockoutPolicy {
        grace_attempts,
        base_delay_ms,
        multiplier,
        max_delay_ms,
        auto_reset_quiet_ms,
    };
    max_attempts_in_seconds(&policy, horizon_seconds)
}

#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_input_clear() {
    WASM_IN.with(|buf| buf.borrow_mut().clear());
}

#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_input_push(byte: u32) {
    WASM_IN.with(|buf| {
        let mut b = buf.borrow_mut();
        if b.len() < 8192 {
            b.push((byte & 0xff) as u8);
        }
    });
}

#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_output_clear() {
    WASM_OUT.with(|buf| {
        let mut b = buf.borrow_mut();
        b.as_mut_slice().zeroize();
        b.clear();
    });
}

#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_output_len() -> u32 {
    WASM_OUT.with(|buf| buf.borrow().len() as u32)
}

#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_output_byte(index: u32) -> u32 {
    WASM_OUT.with(|buf| {
        let b = buf.borrow();
        b.get(index as usize).copied().unwrap_or(0) as u32
    })
}

/// Evaluate a protocol 1 payload pushed via `pazzle_input_push`:
/// Wire format:
/// [scene_id: u8][use_cadence: u8][duration_ms: u32 BE][tenant_len: u16 BE][tenant][user_len: u16 BE][user][move_count: u8][moves: 5 bytes each]
/// Writes JSON summary into WASM_OUT and returns 0 on success or a non-zero error code.
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_eval_payload() -> u32 {
    run_eval(parse_and_evaluate)
}

/// Evaluate a protocol 2 (memory-palace) payload pushed via `pazzle_input_push`.
/// Same header as protocol 1; each move is 6 bytes: locus, item, action, view, tint, cadence.
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_eval_palace_payload() -> u32 {
    run_eval(parse_and_evaluate_palace)
}

fn run_secret_eval(evaluate: fn(&[u8]) -> Result<String, u32>) -> u32 {
    let code = run_eval(evaluate);
    WASM_IN.with(|in_buf| {
        let mut b = in_buf.borrow_mut();
        b.as_mut_slice().zeroize();
        b.clear();
    });
    code
}

/// Wire: [blind_seed: 64][input: rest]
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_gen_oprf_blind() -> u32 {
    run_secret_eval(|data| {
        if data.len() <= 64 {
            return Err(10);
        }
        let mut seed = [0u8; 64];
        seed.copy_from_slice(&data[..64]);
        let res = generator::oprf_blind(&data[64..], seed)?;
        Ok(format!(
            "{{\"ok\":true,\"stateHex\":\"{}\",\"blindedHex\":\"{}\"}}",
            to_hex(&res.state),
            to_hex(&res.blinded)
        ))
    })
}

/// Wire: [seed: 32][blinded: 32][info: rest]
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_gen_oprf_evaluate() -> u32 {
    run_secret_eval(|data| {
        if data.len() < 64 {
            return Err(20);
        }
        let evaluated = generator::oprf_evaluate(&data[..32], &data[64..], &data[32..64])?;
        Ok(format!(
            "{{\"ok\":true,\"evaluatedHex\":\"{}\"}}",
            to_hex(&evaluated)
        ))
    })
}

/// Wire: [state_len: u16 BE][state][evaluated: 32][input: rest]
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_gen_oprf_finalize() -> u32 {
    run_secret_eval(|data| {
        if data.len() < 2 {
            return Err(30);
        }
        let state_len = u16::from_be_bytes([data[0], data[1]]) as usize;
        if 2 + state_len + 32 >= data.len() {
            return Err(30);
        }
        let state = &data[2..2 + state_len];
        let evaluated = &data[2 + state_len..2 + state_len + 32];
        let input = &data[2 + state_len + 32..];
        let out = generator::oprf_finalize(input, state, evaluated)?;
        Ok(format!("{{\"ok\":true,\"oprfOutHex\":\"{}\"}}", to_hex(&out)))
    })
}

/// Wire: [m_cost: u32 BE][t_cost: u32 BE][p_cost: u32 BE][salt_len: u8][salt][password: rest]
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_gen_argon2id() -> u32 {
    run_secret_eval(|data| {
        if data.len() < 13 {
            return Err(40);
        }
        let m_cost = u32::from_be_bytes([data[0], data[1], data[2], data[3]]);
        let t_cost = u32::from_be_bytes([data[4], data[5], data[6], data[7]]);
        let p_cost = u32::from_be_bytes([data[8], data[9], data[10], data[11]]);
        let salt_len = data[12] as usize;
        if 13 + salt_len >= data.len() {
            return Err(40);
        }
        let root =
            generator::argon2id_root(&data[13 + salt_len..], &data[13..13 + salt_len], m_cost, t_cost, p_cost)?;
        Ok(format!("{{\"ok\":true,\"rootHex\":\"{}\"}}", to_hex(&root)))
    })
}

/// Wire: [root: 32][counter: u32 BE][profile_code: u8][site_utf8: rest]
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_gen_derive() -> u32 {
    run_secret_eval(|data| {
        if data.len() <= 37 {
            return Err(51);
        }
        let root = &data[..32];
        let counter = u32::from_be_bytes([data[32], data[33], data[34], data[35]]);
        let profile = generator::OutputProfile::from_code(data[36])?;
        let d = generator::derive_site_output(root, &data[37..], counter, profile)?;
        Ok(format!(
            "{{\"ok\":true,\"profile\":\"{}\",\"output\":\"{}\",\"fullBlake3Hex\":\"{}\",\"profileBits\":{:.2},\"truncatedWarning\":{},\"keyCheckWords\":[\"{}\",\"{}\"],\"keyCheckHex\":\"{}\",\"verifierHex\":\"{}\"}}",
            d.profile,
            generator::json_escape(&d.output),
            d.full_blake3_hex,
            d.profile_bits,
            d.truncated_warning,
            d.key_check_words[0],
            d.key_check_words[1],
            d.key_check_hex,
            d.verifier_hex,
        ))
    })
}

/// Wire: [user_seed: 32]
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_gen_seed_marker() -> u32 {
    run_secret_eval(|data| {
        let m = generator::derive_seed_marker(data)?;
        Ok(format!(
            "{{\"ok\":true,\"palaceId\":{},\"itemId\":{},\"tintId\":{},\"startStation\":{},\"endStation\":{},\"tagHex\":\"{}\"}}",
            m.palace_id, m.item_id, m.tint_id, m.start_station, m.end_station, m.tag_hex
        ))
    })
}

/// Wire: [utf8_text]
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_gen_qr() -> u32 {
    run_secret_eval(|data| {
        let qr = generator::encode_qr_matrix(data)?;
        Ok(format!(
            "{{\"ok\":true,\"width\":{},\"modules\":\"{}\"}}",
            qr.width, qr.modules
        ))
    })
}

#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_gen_birthday_log10(n_log10: f64, bits: f64) -> f64 {
    generator::birthday_bound_log10(n_log10, bits)
}

fn run_eval(evaluate: fn(&[u8]) -> Result<String, u32>) -> u32 {
    WASM_IN.with(|in_buf| {
        let data = in_buf.borrow();
        let (json, code) = match evaluate(&data) {
            Ok(s) => (s, 0),
            Err(code) => (format!("{{\"ok\":false,\"errorCode\":{}}}", code), code),
        };
        WASM_OUT.with(|out_buf| {
            let mut out = out_buf.borrow_mut();
            out.clear();
            out.extend_from_slice(json.as_bytes());
        });
        code
    })
}

/// Shared payload header: scene, rhythm flag, duration, tenant, user and the move bytes.
struct PayloadHeader<'a> {
    scene_id: u8,
    use_cadence: bool,
    duration_ms: u32,
    tenant: &'a [u8],
    user: &'a [u8],
    move_count: usize,
    moves: &'a [u8],
}

fn parse_header(data: &[u8], move_width: usize) -> Result<PayloadHeader<'_>, u32> {
    if data.len() < 11 {
        return Err(1);
    }
    let scene_id = data[0];
    let use_cadence = data[1] != 0;
    let duration_ms = u32::from_be_bytes([data[2], data[3], data[4], data[5]]);
    let tenant_len = u16::from_be_bytes([data[6], data[7]]) as usize;
    let mut offset = 8;
    if offset + tenant_len + 2 > data.len() {
        return Err(2);
    }
    let tenant = &data[offset..offset + tenant_len];
    offset += tenant_len;
    let user_len = u16::from_be_bytes([data[offset], data[offset + 1]]) as usize;
    offset += 2;
    if offset + user_len + 1 > data.len() {
        return Err(3);
    }
    let user = &data[offset..offset + user_len];
    offset += user_len;
    let move_count = data[offset] as usize;
    offset += 1;
    if offset + move_count * move_width != data.len() {
        return Err(4);
    }
    Ok(PayloadHeader {
        scene_id,
        use_cadence,
        duration_ms,
        tenant,
        user,
        move_count,
        moves: &data[offset..],
    })
}

fn parse_and_evaluate(data: &[u8]) -> Result<String, u32> {
    let h = parse_header(data, 5)?;
    let moves: Vec<MoveTuple> = h
        .moves
        .chunks_exact(5)
        .map(|c| MoveTuple {
            node: c[0],
            verb: c[1],
            sector: c[2],
            harmonic: c[3],
            cadence: c[4],
        })
        .collect();
    debug_assert_eq!(moves.len(), h.move_count);

    if validate_sequence(h.scene_id, h.use_cadence, h.duration_ms, &moves).is_err() {
        return Err(5);
    }
    let canonical = encode_canonical(h.scene_id, h.use_cadence, &moves).map_err(|_| 6u32)?;
    let commit = sequence_commitment(h.tenant, h.user, &canonical);
    let report = analyze_sequence(&moves, h.use_cadence, &LockoutPolicy::default(), 1_000_000.0);
    Ok(report_json(&to_hex(&commit), &to_hex(&canonical), &report))
}

fn parse_and_evaluate_palace(data: &[u8]) -> Result<String, u32> {
    let h = parse_header(data, 6)?;
    let moves: Vec<PalaceMove> = h
        .moves
        .chunks_exact(6)
        .map(|c| PalaceMove {
            locus: c[0],
            item: c[1],
            action: c[2],
            view: c[3],
            tint: c[4],
            cadence: c[5],
        })
        .collect();
    debug_assert_eq!(moves.len(), h.move_count);

    if validate_palace_sequence(h.scene_id, h.use_cadence, h.duration_ms, &moves).is_err() {
        return Err(5);
    }
    let canonical = encode_palace_canonical(h.scene_id, h.use_cadence, &moves).map_err(|_| 6u32)?;
    let commit = sequence_commitment(h.tenant, h.user, &canonical);
    let report =
        analyze_palace_sequence(&moves, h.use_cadence, &LockoutPolicy::default(), 1_000_000.0);
    Ok(report_json(&to_hex(&commit), &to_hex(&canonical), &report))
}

fn report_json(commitment_hex: &str, canonical_hex: &str, report: &EntropyReport) -> String {
    format!(
        "{{\"ok\":true,\"protocol\":{},\"commitmentHex\":\"{}\",\"canonicalHex\":\"{}\",\"moveCount\":{},\"statesPerMove\":{},\"combinatorialBits\":{:.4},\"effectiveMinBits\":{:.4},\"spaceLog10\":{:.4},\"effectiveSpaceLog10\":{:.4},\"equivAscii95Len\":{:.2},\"equivAlnum62Len\":{:.2},\"equivLower36Len\":{:.2},\"equivPin10Len\":{:.2},\"uniqueNodes\":{},\"uniqueVerbs\":{},\"uniqueSectors\":{},\"uniqueHarmonics\":{},\"uniqueItems\":{},\"onlineBreachProb100y\":{:.6e},\"offlineCrackYearsLog10\":{:.4},\"strengthTier\":\"{}\"}}",
        report.protocol,
        commitment_hex,
        canonical_hex,
        report.move_count,
        report.states_per_move,
        report.combinatorial_bits,
        report.effective_min_bits,
        report.space_log10,
        report.effective_space_log10,
        report.equiv_ascii95_len,
        report.equiv_alnum62_len,
        report.equiv_lower36_len,
        report.equiv_pin10_len,
        report.unique_nodes,
        report.unique_verbs,
        report.unique_sectors,
        report.unique_harmonics,
        report.unique_items,
        report.online_breach_prob_100y,
        report.offline_crack_years_log10,
        report.strength_tier,
    )
}

#[cfg(test)]
mod tests;
#[cfg(test)]
mod tests_generator;
#[cfg(test)]
mod tests_palace;
