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
pub mod lockout;

use std::cell::RefCell;

use canonical::{
    encode_canonical, quantize_cadence_ms, quantize_camera_sector, validate_sequence, MoveTuple,
};
use crypto_bridge::{sequence_commitment, to_hex};
use entropy::{analyze_sequence, combinatorial_entropy_bits, states_per_move};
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
    // Major=1, Minor=0, Patch=0 -> 0x00010000
    (1 << 16) | (0 << 8) | 0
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
        if b.len() < 4096 {
            b.push((byte & 0xff) as u8);
        }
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

/// Evaluate an encoded input payload pushed via `pazzle_input_push`:
/// Wire format:
/// [scene_id: u8][use_cadence: u8][duration_ms: u32 BE][tenant_len: u16 BE][tenant][user_len: u16 BE][user][move_count: u8][moves: 5 bytes each]
/// Writes JSON summary into WASM_OUT and returns 0 on success or non-zero error code.
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn pazzle_eval_payload() -> u32 {
    WASM_IN.with(|in_buf| {
        let data = in_buf.borrow();
        let json = match parse_and_evaluate(&data) {
            Ok(s) => s,
            Err(code) => {
                WASM_OUT.with(|out_buf| {
                    let mut out = out_buf.borrow_mut();
                    out.clear();
                    out.extend_from_slice(format!("{{\"ok\":false,\"errorCode\":{}}}", code).as_bytes());
                });
                return code;
            }
        };
        WASM_OUT.with(|out_buf| {
            let mut out = out_buf.borrow_mut();
            out.clear();
            out.extend_from_slice(json.as_bytes());
        });
        0
    })
}

fn parse_and_evaluate(data: &[u8]) -> Result<String, u32> {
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
    if offset + move_count * 5 != data.len() {
        return Err(4);
    }

    let mut moves = Vec::with_capacity(move_count);
    for i in 0..move_count {
        let base = offset + i * 5;
        moves.push(MoveTuple {
            node: data[base],
            verb: data[base + 1],
            sector: data[base + 2],
            harmonic: data[base + 3],
            cadence: data[base + 4],
        });
    }

    if validate_sequence(scene_id, use_cadence, duration_ms, &moves).is_err() {
        return Err(5);
    }
    let canonical = encode_canonical(scene_id, use_cadence, &moves).map_err(|_| 6u32)?;
    let commit = sequence_commitment(tenant, user, &canonical);
    let report = analyze_sequence(&moves, use_cadence, &LockoutPolicy::default(), 1_000_000.0);

    Ok(format!(
        "{{\"ok\":true,\"commitmentHex\":\"{}\",\"canonicalHex\":\"{}\",\"moveCount\":{},\"statesPerMove\":{},\"combinatorialBits\":{:.4},\"effectiveMinBits\":{:.4},\"spaceLog10\":{:.4},\"effectiveSpaceLog10\":{:.4},\"equivAscii95Len\":{:.2},\"equivAlnum62Len\":{:.2},\"equivLower36Len\":{:.2},\"equivPin10Len\":{:.2},\"uniqueNodes\":{},\"uniqueVerbs\":{},\"uniqueSectors\":{},\"uniqueHarmonics\":{},\"onlineBreachProb100y\":{:.6e},\"offlineCrackYearsLog10\":{:.4},\"strengthTier\":\"{}\"}}",
        to_hex(&commit),
        to_hex(&canonical),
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
        report.online_breach_prob_100y,
        report.offline_crack_years_log10,
        report.strength_tier,
    ))
}

#[cfg(test)]
mod tests;
