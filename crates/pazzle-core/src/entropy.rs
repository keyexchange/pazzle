//! Combinatorial search-space math, bias-adjusted min-entropy, password equivalency,
//! and online/offline attack probability proofs.

use crate::canonical::{
    MoveTuple, PalaceMove, ACTION_COUNT, CADENCE_BUCKETS, CAMERA_SECTORS, HARMONIC_TIERS,
    ITEMS_PER_PALACE, LOCI_PER_PALACE, LOCI_PER_ZONE, NODES_PER_SCENE, PALACE_COUNT, SCENE_COUNT,
    TINT_COUNT, VERB_COUNT, VIEW_COUNT,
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
    /// Unique things placed (protocol 2 only; 0 for protocol 1).
    pub unique_items: usize,
    /// Wire protocol the report was computed for (1 or 2).
    pub protocol: u8,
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
            unique_items: 0,
            protocol: 1,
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
    finish_report(
        k,
        spm,
        comb_bits,
        eff_bits,
        Uniques {
            nodes: unique_nodes,
            verbs: unique_verbs,
            sectors: unique_sectors,
            harmonics: unique_harmonics,
            items: 0,
        },
        1,
        policy,
        offline_hashes_per_sec,
    )
}

/// Distinct values seen per field, reported back to the caller.
pub(crate) struct Uniques {
    pub(crate) nodes: usize,
    pub(crate) verbs: usize,
    pub(crate) sectors: usize,
    pub(crate) harmonics: usize,
    pub(crate) items: usize,
}

/// Shared tail for both protocols: ceiling clamp, space sizes, attack estimates, tier.
/// The arithmetic is identical to the 1.0.0 code so protocol 1 numbers do not move.
#[allow(clippy::too_many_arguments)]
pub(crate) fn finish_report(
    k: usize,
    spm: u32,
    comb_bits: f64,
    eff_bits: f64,
    uniques: Uniques,
    protocol: u8,
    policy: &LockoutPolicy,
    offline_hashes_per_sec: f64,
) -> EntropyReport {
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
        unique_nodes: uniques.nodes,
        unique_verbs: uniques.verbs,
        unique_sectors: uniques.sectors,
        unique_harmonics: uniques.harmonics,
        unique_items: uniques.items,
        protocol,
        online_breach_prob_100y: online_prob,
        offline_crack_years_log10: offline_years_log10,
        strength_tier,
    }
}

/// Exact number of discrete states per protocol 2 move (without rhythm):
/// 24 stations x 24 things x 6 actions x 8 views x 4 tints = 110,592.
pub fn palace_states_per_move() -> u32 {
    (LOCI_PER_PALACE as u32)
        * (ITEMS_PER_PALACE as u32)
        * (ACTION_COUNT as u32)
        * (VIEW_COUNT as u32)
        * (TINT_COUNT as u32)
}

/// Exact combinatorial bits for a protocol 2 journey of `move_count` moves.
pub fn palace_combinatorial_entropy_bits(move_count: usize, use_cadence: bool) -> f64 {
    if move_count == 0 {
        return 0.0;
    }
    let scene_bits = (PALACE_COUNT as f64).log2();
    let per_move_bits = (palace_states_per_move() as f64).log2();
    let cadence_bits = if use_cadence && move_count > 1 {
        ((move_count - 1) as f64) * (CADENCE_BUCKETS as f64).log2()
    } else {
        0.0
    };
    scene_bits + (move_count as f64) * per_move_bits + cadence_bits
}

/// Station discount factor for a step from `prev` to `cur` (ADR-0004):
/// same station 0.35, next or previous station on the numbered walk 0.55,
/// same zone 0.85, otherwise 1.0.
pub fn palace_locus_factor(prev: u8, cur: u8) -> f64 {
    if cur == prev {
        0.35
    } else if cur.abs_diff(prev) == 1 {
        0.55
    } else if cur / LOCI_PER_ZONE == prev / LOCI_PER_ZONE {
        0.85
    } else {
        1.0
    }
}

/// Thing discount factor (ADR-0004): same thing as the previous move 0.35,
/// a thing already used earlier in the journey 0.6, otherwise 1.0.
pub fn palace_item_factor(earlier: &[PalaceMove], cur: u8) -> f64 {
    match earlier.last() {
        Some(prev) if prev.item == cur => 0.35,
        _ if earlier.iter().any(|m| m.item == cur) => 0.6,
        _ => 1.0,
    }
}

/// Bias-adjusted entropy report for a protocol 2 memory-palace journey.
/// Same shape as protocol 1 with station and thing discounts that model human route choice.
pub fn analyze_palace_sequence(
    moves: &[PalaceMove],
    use_cadence: bool,
    policy: &LockoutPolicy,
    offline_hashes_per_sec: f64,
) -> EntropyReport {
    let k = moves.len();
    let spm = palace_states_per_move();
    if k == 0 {
        let mut empty = analyze_sequence(&[], use_cadence, policy, offline_hashes_per_sec);
        empty.states_per_move = spm;
        empty.protocol = 2;
        return empty;
    }

    let mut locus_counts = [0u32; LOCI_PER_PALACE as usize];
    let mut item_counts = [0u32; ITEMS_PER_PALACE as usize];
    let mut action_counts = [0u32; ACTION_COUNT as usize];
    let mut view_counts = [0u32; VIEW_COUNT as usize];
    let mut tint_counts = [0u32; TINT_COUNT as usize];
    let mut cadence_counts = [0u32; CADENCE_BUCKETS as usize];

    for (idx, m) in moves.iter().enumerate() {
        if let Some(c) = locus_counts.get_mut(m.locus as usize) {
            *c += 1;
        }
        if let Some(c) = item_counts.get_mut(m.item as usize) {
            *c += 1;
        }
        if let Some(c) = action_counts.get_mut(m.action as usize) {
            *c += 1;
        }
        if let Some(c) = view_counts.get_mut(m.view as usize) {
            *c += 1;
        }
        if let Some(c) = tint_counts.get_mut(m.tint as usize) {
            *c += 1;
        }
        if use_cadence && idx > 0 {
            if let Some(c) = cadence_counts.get_mut(m.cadence as usize) {
                *c += 1;
            }
        }
    }

    let unique_loci = locus_counts.iter().filter(|&&c| c > 0).count();
    let unique_items = item_counts.iter().filter(|&&c| c > 0).count();
    let unique_actions = action_counts.iter().filter(|&&c| c > 0).count();
    let unique_views = view_counts.iter().filter(|&&c| c > 0).count();
    let unique_tints = tint_counts.iter().filter(|&&c| c > 0).count();

    let scene_bits = (PALACE_COUNT as f64).log2();
    let locus_full = (LOCI_PER_PALACE as f64).log2();
    let item_full = (ITEMS_PER_PALACE as f64).log2();
    let action_full = (ACTION_COUNT as f64).log2();
    let view_full = (VIEW_COUNT as f64).log2();
    let tint_full = (TINT_COUNT as f64).log2();
    let cadence_full = (CADENCE_BUCKETS as f64).log2();

    let action_diversity = (empirical_shannon_bits(&action_counts, k) / action_full).clamp(0.0, 1.0);
    let tint_diversity = (empirical_shannon_bits(&tint_counts, k) / tint_full).clamp(0.0, 1.0);
    let cadence_diversity = if use_cadence && k > 1 {
        (empirical_shannon_bits(&cadence_counts, k - 1) / cadence_full).clamp(0.0, 1.0)
    } else {
        0.0
    };

    let mut eff_bits = scene_bits;
    for idx in 0..k {
        let cur = moves[idx];
        if idx == 0 {
            eff_bits += locus_full;
            eff_bits += item_full;
            eff_bits += if unique_actions > 1 {
                action_full * (0.45 + 0.55 * action_diversity)
            } else {
                action_full * 0.25
            };
            eff_bits += view_full;
            eff_bits += if unique_tints > 1 {
                tint_full * (0.40 + 0.60 * tint_diversity)
            } else {
                0.0
            };
            continue;
        }
        let prev = moves[idx - 1];
        // An exact repeat of the previous move adds only a little ordering signal.
        if cur.locus == prev.locus
            && cur.item == prev.item
            && cur.action == prev.action
            && cur.view == prev.view
            && cur.tint == prev.tint
        {
            eff_bits += 0.5;
            continue;
        }

        eff_bits += locus_full * palace_locus_factor(prev.locus, cur.locus);
        eff_bits += item_full * palace_item_factor(&moves[..idx], cur.item);

        // Action: as protocol 1 verb.
        eff_bits += if unique_actions == 1 {
            0.0
        } else if cur.action == prev.action {
            action_full * 0.35 * action_diversity
        } else {
            action_full * (0.50 + 0.50 * action_diversity)
        };

        // View: as protocol 1 camera sector.
        eff_bits += if unique_views == 1 || cur.view == prev.view {
            0.0
        } else {
            view_full * 0.85
        };

        // Tint: as protocol 1 harmonic.
        eff_bits += if unique_tints == 1 {
            0.0
        } else if cur.tint == prev.tint {
            tint_full * 0.30 * tint_diversity
        } else {
            tint_full * (0.50 + 0.50 * tint_diversity)
        };

        if use_cadence {
            eff_bits += cadence_full * (0.35 + 0.65 * cadence_diversity);
        }
    }

    let comb_bits = palace_combinatorial_entropy_bits(k, use_cadence);
    finish_report(
        k,
        spm,
        comb_bits,
        eff_bits,
        Uniques {
            nodes: unique_loci,
            verbs: unique_actions,
            sectors: unique_views,
            harmonics: unique_tints,
            items: unique_items,
        },
        2,
        policy,
        offline_hashes_per_sec,
    )
}
