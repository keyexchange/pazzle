//! Combinatorial search-space math, bias-adjusted min-entropy, password equivalency,
//! and online/offline attack probability proofs.

use crate::canonical::{
    MoveTuple, CADENCE_BUCKETS, CAMERA_SECTORS, HARMONIC_TIERS, NODES_PER_SCENE, SCENE_COUNT,
    VERB_COUNT,
};
use crate::lockout::{max_attempts_in_seconds, LockoutPolicy};

const LOG2_95: f64 = 6.569855608330948; // Printable ASCII (95 chars)
const LOG2_62: f64 = 5.954196310386875; // Alphanumeric (62 chars)
const LOG2_36: f64 = 5.169925001442312; // Lowercase + digits (36 chars)
const LOG2_10: f64 = 3.321928094887362; // Numeric PIN (10 digits)
const SECONDS_PER_YEAR: f64 = 31_557_600.0; // Julian year (365.25 days)

#[derive(Debug, Clone, PartialEq)]
pub struct EntropyReport {
    pub move_count: usize,
    pub states_per_move: u32,
    pub combinatorial_bits: f64,
    pub effective_min_bits: f64,
    pub space_log10: f64,
    pub effective_space_log10: f64,
    pub equiv_ascii95_len: f64,
    pub equiv_alnum62_len: f64,
    pub equiv_lower36_len: f64,
    pub equiv_pin10_len: f64,
    pub unique_nodes: usize,
    pub unique_verbs: usize,
    pub unique_sectors: usize,
    pub unique_harmonics: usize,
    pub online_breach_prob_100y: f64,
    pub offline_crack_years_log10: f64,
    pub strength_tier: &'static str,
}

/// Exact number of discrete states per move (without cadence): 24 * 6 * 8 * 4 = 4,608.
pub fn states_per_move() -> u32 {
    (NODES_PER_SCENE as u32)
        * (VERB_COUNT as u32)
        * (CAMERA_SECTORS as u32)
        * (HARMONIC_TIERS as u32)
}

/// Exact combinatorial bits for a sequence of `move_count` moves.
pub fn combinatorial_entropy_bits(move_count: usize, use_cadence: bool) -> f64 {
    if move_count == 0 {
        return 0.0;
    }
    let scene_bits = (SCENE_COUNT as f64).log2();
    let per_move_bits = (states_per_move() as f64).log2();
    let cadence_bits = if use_cadence && move_count > 1 {
        ((move_count - 1) as f64) * (CADENCE_BUCKETS as f64).log2()
    } else {
        0.0
    };
    scene_bits + (move_count as f64) * per_move_bits + cadence_bits
}

/// Normalized empirical Shannon diversity factor in [0, 1] over observed category counts.
fn empirical_shannon_bits(counts: &[u32], total: usize) -> f64 {
    if total == 0 {
        return 0.0;
    }
    let n = total as f64;
    let mut h = 0.0;
    for &c in counts {
        if c > 0 {
            let p = (c as f64) / n;
            h -= p * p.log2();
        }
    }
    h
}

/// Compute a full, bias-adjusted entropy and attack-resistance report for a sequence.
/// Conservative penalties ensure stationary cameras, single-verb tapping, or repeated nodes
/// never overstate effective security.
pub fn analyze_sequence(
    moves: &[MoveTuple],
    use_cadence: bool,
    policy: &LockoutPolicy,
    offline_hashes_per_sec: f64,
) -> EntropyReport {
    let k = moves.len();
    let spm = states_per_move();
    if k == 0 {
        return EntropyReport {
            move_count: 0,
            states_per_move: spm,
            combinatorial_bits: 0.0,
            effective_min_bits: 0.0,
            space_log10: 0.0,
            effective_space_log10: 0.0,
            equiv_ascii95_len: 0.0,
            equiv_alnum62_len: 0.0,
            equiv_lower36_len: 0.0,
            equiv_pin10_len: 0.0,
            unique_nodes: 0,
            unique_verbs: 0,
            unique_sectors: 0,
            unique_harmonics: 0,
            online_breach_prob_100y: 1.0,
            offline_crack_years_log10: -10.0,
            strength_tier: "empty",
        };
    }

    let mut node_counts = [0u32; NODES_PER_SCENE as usize];
    let mut verb_counts = [0u32; VERB_COUNT as usize];
    let mut sector_counts = [0u32; CAMERA_SECTORS as usize];
    let mut harmonic_counts = [0u32; HARMONIC_TIERS as usize];
    let mut cadence_counts = [0u32; CADENCE_BUCKETS as usize];

    for (idx, m) in moves.iter().enumerate() {
        if (m.node as usize) < node_counts.len() {
            node_counts[m.node as usize] += 1;
        }
        if (m.verb as usize) < verb_counts.len() {
            verb_counts[m.verb as usize] += 1;
        }
        if (m.sector as usize) < sector_counts.len() {
            sector_counts[m.sector as usize] += 1;
        }
        if (m.harmonic as usize) < harmonic_counts.len() {
            harmonic_counts[m.harmonic as usize] += 1;
        }
        if use_cadence && idx > 0 && (m.cadence as usize) < cadence_counts.len() {
            cadence_counts[m.cadence as usize] += 1;
        }
    }

    let unique_nodes = node_counts.iter().filter(|&&c| c > 0).count();
    let unique_verbs = verb_counts.iter().filter(|&&c| c > 0).count();
    let unique_sectors = sector_counts.iter().filter(|&&c| c > 0).count();
    let unique_harmonics = harmonic_counts.iter().filter(|&&c| c > 0).count();

    // Conservative transition-by-transition effective bits:
    // - Scene choice contributes log2(6) once.
    // - Move 0 sets initial node + initial verb + initial sector + initial harmonic.
    // - Subsequent moves discount repeated exact tuples (0 bits), same-node repeats (40%),
    //   same-cluster neighbor transitions (85%), stationary camera (0 sector bits on repeat),
    //   and stationary harmonic tier (only credited when user actively varies harmonics).
    let scene_bits = (SCENE_COUNT as f64).log2();
    let node_full = (NODES_PER_SCENE as f64).log2();
    let verb_full = (VERB_COUNT as f64).log2();
    let sector_full = (CAMERA_SECTORS as f64).log2();
    let harmonic_full = (HARMONIC_TIERS as f64).log2();
    let cadence_full = (CADENCE_BUCKETS as f64).log2();

    let verb_diversity = (empirical_shannon_bits(&verb_counts, k) / verb_full).clamp(0.0, 1.0);
    let harmonic_diversity =
        (empirical_shannon_bits(&harmonic_counts, k) / harmonic_full).clamp(0.0, 1.0);
    let cadence_diversity = if use_cadence && k > 1 {
        (empirical_shannon_bits(&cadence_counts, k - 1) / cadence_full).clamp(0.0, 1.0)
    } else {
        0.0
    };

    let mut eff_bits = scene_bits;
    for idx in 0..k {
        let cur = moves[idx];
        if idx == 0 {
            eff_bits += node_full;
            eff_bits += if unique_verbs > 1 {
                verb_full * (0.45 + 0.55 * verb_diversity)
            } else {
                verb_full * 0.25
            };
            eff_bits += sector_full;
            eff_bits += if unique_harmonics > 1 {
                harmonic_full * (0.40 + 0.60 * harmonic_diversity)
            } else {
                0.0
            };
            continue;
        }
        let prev = moves[idx - 1];
        // Exact consecutive duplicate move adds minimal ordering signal only.
        if cur.node == prev.node
            && cur.verb == prev.verb
            && cur.sector == prev.sector
            && cur.harmonic == prev.harmonic
        {
            eff_bits += 0.5;
            continue;
        }

        // Spatial node contribution with cluster-locality Markov discount (clusters of 6).
        let node_contrib = if cur.node == prev.node {
            node_full * 0.35
        } else if cur.node / 6 == prev.node / 6 {
            node_full * 0.85
        } else {
            node_full
        };
        eff_bits += node_contrib;

        // Verb contribution scaled by observed gesture diversity.
        let verb_contrib = if unique_verbs == 1 {
            0.0
        } else if cur.verb == prev.verb {
            verb_full * 0.35 * verb_diversity
        } else {
            verb_full * (0.50 + 0.50 * verb_diversity)
        };
        eff_bits += verb_contrib;

        // Camera vantage contribution: 0 if stationary on this step, full-scaled if shifted.
        let sector_contrib = if unique_sectors == 1 || cur.sector == prev.sector {
            0.0
        } else {
            sector_full * 0.85
        };
        eff_bits += sector_contrib;

        // Harmonic modifier contribution: 0 if user never varies harmonics.
        let harm_contrib = if unique_harmonics == 1 {
            0.0
        } else if cur.harmonic == prev.harmonic {
            harmonic_full * 0.30 * harmonic_diversity
        } else {
            harmonic_full * (0.50 + 0.50 * harmonic_diversity)
        };
        eff_bits += harm_contrib;

        if use_cadence {
            eff_bits += cadence_full * (0.35 + 0.65 * cadence_diversity);
        }
    }

    let comb_bits = combinatorial_entropy_bits(k, use_cadence);
    // Effective min-entropy can never exceed combinatorial ceiling.
    let eff_bits = eff_bits.min(comb_bits);

    let log10_2 = 2.0f64.log10();
    let space_log10 = comb_bits * log10_2;
    let effective_space_log10 = eff_bits * log10_2;

    // Online attack probability over 100 years under server exponential lockout.
    let attempts_100y = max_attempts_in_seconds(policy, (100.0 * SECONDS_PER_YEAR) as u64) as f64;
    let online_prob = if eff_bits >= 1000.0 {
        0.0
    } else {
        (attempts_100y / 2.0f64.powf(eff_bits)).min(1.0)
    };

    // Offline Argon2id crack time (log10 years) for expected 50% keyspace search: 2^(H - 1) / (R * sec/yr).
    let rate = offline_hashes_per_sec.max(1.0);
    let offline_years_log10 = (eff_bits - 1.0) * log10_2 - (rate * SECONDS_PER_YEAR).log10();

    let strength_tier = if eff_bits >= 96.0 {
        "maximum"
    } else if eff_bits >= 78.0 {
        "strong"
    } else if eff_bits >= 60.0 {
        "good"
    } else if eff_bits >= 40.0 {
        "fair"
    } else {
        "weak"
    };

    EntropyReport {
        move_count: k,
        states_per_move: spm,
        combinatorial_bits: comb_bits,
        effective_min_bits: eff_bits,
        space_log10,
        effective_space_log10,
        equiv_ascii95_len: eff_bits / LOG2_95,
        equiv_alnum62_len: eff_bits / LOG2_62,
        equiv_lower36_len: eff_bits / LOG2_36,
        equiv_pin10_len: eff_bits / LOG2_10,
        unique_nodes,
        unique_verbs,
        unique_sectors,
        unique_harmonics,
        online_breach_prob_100y: online_prob,
        offline_crack_years_log10: offline_years_log10,
        strength_tier,
    }
}
