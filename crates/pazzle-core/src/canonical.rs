//! Deterministic canonicalization and validation for 3D spatial-action sequences.

use core::f64::consts::PI;

pub const PROTOCOL_VERSION: u8 = 1;
pub const SCENE_COUNT: u8 = 6;
pub const NODES_PER_SCENE: u8 = 24;
pub const VERB_COUNT: u8 = 6;
pub const CAMERA_SECTORS: u8 = 8;
pub const HARMONIC_TIERS: u8 = 4;
pub const CADENCE_BUCKETS: u8 = 3;
pub const MIN_MOVES: usize = 6;
pub const MAX_MOVES: usize = 16;
pub const MAX_DURATION_MS: u32 = 10_000;

/// Protocol 2 (memory-palace journeys) constants. See ADR-0004.
pub const PALACE_PROTOCOL_VERSION: u8 = 2;
pub const PALACE_COUNT: u8 = 10;
pub const LOCI_PER_PALACE: u8 = 24;
pub const ITEMS_PER_PALACE: u8 = 24;
pub const LOCI_PER_ZONE: u8 = 6;
pub const ACTION_COUNT: u8 = 6;
pub const VIEW_COUNT: u8 = 8;
pub const TINT_COUNT: u8 = 4;

/// Single discrete move performed inside a 3D Pazzle scene.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct MoveTuple {
    pub node: u8,     // 0..23
    pub verb: u8,     // 0..5 (Tap, DoubleTap, Hold, OrbitCW, OrbitCCW, Chord)
    pub sector: u8,   // 0..7 (4 azimuth quadrants x 2 pitch bands)
    pub harmonic: u8, // 0..3 (Pure, Echo, Prism, Nova)
    pub cadence: u8,  // 0..2 (Brisk, Steady, Measured) — 0 for move 0 or non-cadence mode
}

/// One memory-palace move: leave a thing at a station and make it do something.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PalaceMove {
    pub locus: u8,   // 0..23 station on the numbered walk (4 zones of 6)
    pub item: u8,    // 0..23 character or object from the palace
    pub action: u8,  // 0..5 (Stand, Spin, Hop, Topple, Grow, Float)
    pub view: u8,    // 0..7 (4 compass quadrants x 2 heights)
    pub tint: u8,    // 0..3 (Gold, Rose, Sea, Leaf)
    pub cadence: u8, // 0..2 (brisk, steady, measured) — 0 for move 0 or rhythm off
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ValidationError {
    InvalidScene(u8),
    TooFewMoves(usize),
    TooManyMoves(usize),
    DurationExceeded(u32),
    InvalidNode { index: usize, value: u8 },
    InvalidVerb { index: usize, value: u8 },
    InvalidSector { index: usize, value: u8 },
    InvalidHarmonic { index: usize, value: u8 },
    InvalidCadence { index: usize, value: u8 },
    InvalidLocus { index: usize, value: u8 },
    InvalidItem { index: usize, value: u8 },
    InvalidAction { index: usize, value: u8 },
    InvalidView { index: usize, value: u8 },
    InvalidTint { index: usize, value: u8 },
}

/// Validate a sequence against protocol bounds and the 10-second completion window.
pub fn validate_sequence(
    scene_id: u8,
    use_cadence: bool,
    duration_ms: u32,
    moves: &[MoveTuple],
) -> Result<(), ValidationError> {
    if scene_id >= SCENE_COUNT {
        return Err(ValidationError::InvalidScene(scene_id));
    }
    if moves.len() < MIN_MOVES {
        return Err(ValidationError::TooFewMoves(moves.len()));
    }
    if moves.len() > MAX_MOVES {
        return Err(ValidationError::TooManyMoves(moves.len()));
    }
    if duration_ms > MAX_DURATION_MS {
        return Err(ValidationError::DurationExceeded(duration_ms));
    }
    for (index, m) in moves.iter().enumerate() {
        if m.node >= NODES_PER_SCENE {
            return Err(ValidationError::InvalidNode { index, value: m.node });
        }
        if m.verb >= VERB_COUNT {
            return Err(ValidationError::InvalidVerb { index, value: m.verb });
        }
        if m.sector >= CAMERA_SECTORS {
            return Err(ValidationError::InvalidSector { index, value: m.sector });
        }
        if m.harmonic >= HARMONIC_TIERS {
            return Err(ValidationError::InvalidHarmonic { index, value: m.harmonic });
        }
        if use_cadence && m.cadence >= CADENCE_BUCKETS {
            return Err(ValidationError::InvalidCadence { index, value: m.cadence });
        }
    }
    Ok(())
}

/// Deterministically encode a validated sequence into canonical bytes.
/// When `use_cadence` is false, cadence bytes are normalized to 0 so timing jitter
/// cannot cause false rejections.
pub fn encode_canonical(
    scene_id: u8,
    use_cadence: bool,
    moves: &[MoveTuple],
) -> Result<Vec<u8>, ValidationError> {
    validate_sequence(scene_id, use_cadence, 0, moves)?;
    let flags = if use_cadence { 0x01u8 } else { 0x00u8 };
    let mut out = Vec::with_capacity(4 + moves.len() * 5);
    out.push(PROTOCOL_VERSION);
    out.push(scene_id);
    out.push(flags);
    out.push(moves.len() as u8);
    for (idx, m) in moves.iter().enumerate() {
        let cadence = if use_cadence && idx > 0 { m.cadence } else { 0 };
        out.push(m.node);
        out.push(m.verb);
        out.push(m.sector);
        out.push(m.harmonic);
        out.push(cadence);
    }
    Ok(out)
}

/// Validate a protocol 2 journey against ADR-0004 bounds and the 10-second window.
pub fn validate_palace_sequence(
    scene_id: u8,
    use_cadence: bool,
    duration_ms: u32,
    moves: &[PalaceMove],
) -> Result<(), ValidationError> {
    if scene_id >= PALACE_COUNT {
        return Err(ValidationError::InvalidScene(scene_id));
    }
    if moves.len() < MIN_MOVES {
        return Err(ValidationError::TooFewMoves(moves.len()));
    }
    if moves.len() > MAX_MOVES {
        return Err(ValidationError::TooManyMoves(moves.len()));
    }
    if duration_ms > MAX_DURATION_MS {
        return Err(ValidationError::DurationExceeded(duration_ms));
    }
    for (index, m) in moves.iter().enumerate() {
        if m.locus >= LOCI_PER_PALACE {
            return Err(ValidationError::InvalidLocus { index, value: m.locus });
        }
        if m.item >= ITEMS_PER_PALACE {
            return Err(ValidationError::InvalidItem { index, value: m.item });
        }
        if m.action >= ACTION_COUNT {
            return Err(ValidationError::InvalidAction { index, value: m.action });
        }
        if m.view >= VIEW_COUNT {
            return Err(ValidationError::InvalidView { index, value: m.view });
        }
        if m.tint >= TINT_COUNT {
            return Err(ValidationError::InvalidTint { index, value: m.tint });
        }
        if use_cadence && m.cadence >= CADENCE_BUCKETS {
            return Err(ValidationError::InvalidCadence { index, value: m.cadence });
        }
    }
    Ok(())
}

/// Encode a validated protocol 2 journey into canonical bytes:
/// `[0x02][scene][flags][k]` then `k x [locus, item, action, view, tint, cadence]`.
/// Cadence is written as 0 for move 0 and whenever rhythm is off.
pub fn encode_palace_canonical(
    scene_id: u8,
    use_cadence: bool,
    moves: &[PalaceMove],
) -> Result<Vec<u8>, ValidationError> {
    validate_palace_sequence(scene_id, use_cadence, 0, moves)?;
    let flags = if use_cadence { 0x01u8 } else { 0x00u8 };
    let mut out = Vec::with_capacity(4 + moves.len() * 6);
    out.push(PALACE_PROTOCOL_VERSION);
    out.push(scene_id);
    out.push(flags);
    out.push(moves.len() as u8);
    for (idx, m) in moves.iter().enumerate() {
        let cadence = if use_cadence && idx > 0 { m.cadence } else { 0 };
        out.push(m.locus);
        out.push(m.item);
        out.push(m.action);
        out.push(m.view);
        out.push(m.tint);
        out.push(cadence);
    }
    Ok(out)
}

/// Quantize orbital camera angles into 8 discrete sectors (4 azimuth quadrants x 2 pitch bands).
/// Azimuth is wrapped into [0, 2*PI); elevation >= 0.42 rad selects the upper hemisphere ring.
pub fn quantize_camera_sector(azimuth_rad: f64, elevation_rad: f64) -> u8 {
    let two_pi = 2.0 * PI;
    let wrapped = ((azimuth_rad % two_pi) + two_pi) % two_pi;
    let quadrant = ((wrapped / (PI / 2.0)).floor() as u8).min(3);
    let pitch_band = if elevation_rad >= 0.42 { 1u8 } else { 0u8 };
    pitch_band * 4 + quadrant
}

/// Quantize inter-move interval in milliseconds into 3 human-repeatable cadence tiers.
/// Brisk: < 600ms, Steady: 600..1399ms, Measured: >= 1400ms.
pub fn quantize_cadence_ms(delta_ms: u32) -> u8 {
    if delta_ms < 600 {
        0
    } else if delta_ms < 1400 {
        1
    } else {
        2
    }
}
