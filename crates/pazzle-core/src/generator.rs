#![forbid(unsafe_code)]
//! Password generator cryptographic primitives for Pazzle 2.1.0 (ADR-0006).
//!
//! Pipeline:
//!   canonical_v2(journey, rhythm=off)
//!     -> OPRF (RFC 9497, mode 0x00, suite ristretto255-SHA512)
//!     -> Argon2id (RFC 9106, memory >= 65536 KiB, t >= 3, p = 1, salt = per-account seed)
//!     -> root key (32 bytes)
//!     -> BLAKE3 derive_key("pazzle.org 2026 site-password v1", root || len(site) || site || counter)
//!
//! All randomness is supplied by the host (`crypto.getRandomValues` in browsers/Workers,
//! `node:crypto` on the server) so this module compiles to `wasm32-unknown-unknown` with
//! zero WASM imports.

use argon2::{Algorithm, Argon2, Params, Version};
use qrcode::{Color, QrCode};
use rand_core::{CryptoRng, Error as RngError, RngCore};
use voprf::{BlindedElement, EvaluationElement, OprfClient, OprfServer, Ristretto255};
use zeroize::Zeroize;

use crate::crypto_bridge::to_hex;
use crate::wordlist::WORDS;

pub const OPRF_KEY_INFO: &[u8] = b"pazzle.org 2026 oprf key v1";
pub const SITE_PASSWORD_CTX: &str = "pazzle.org 2026 site-password v1";
pub const SITE_PROFILE_CTX: &str = "pazzle.org 2026 site-profile v1";
pub const KEY_CHECK_CTX: &str = "pazzle.org 2026 key-check v1";
pub const VERIFIER_CTX: &str = "pazzle.org 2026 verifier v1";
pub const SEED_MARKER_CTX: &str = "pazzle.org 2026 seed-marker v1";

const PRINTABLE_94: &[u8] =
    b"!\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~";
const ALNUM_62: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/// Deterministic CSPRNG adapter fed by a fresh 64-byte host entropy seed.
/// Uses the raw 64 bytes first (matching a single Ristretto255 uniform scalar draw)
/// and falls back to BLAKE3 XOF expansion only if extra bytes are ever requested.
struct SeedRng {
    seed: [u8; 64],
    pos: usize,
    extra: blake3::OutputReader,
}

impl SeedRng {
    fn new(seed: [u8; 64]) -> Self {
        let mut hasher = blake3::Hasher::new_derive_key("pazzle.org 2026 blind rng fallback v1");
        hasher.update(&seed);
        Self {
            seed,
            pos: 0,
            extra: hasher.finalize_xof(),
        }
    }
}

impl Drop for SeedRng {
    fn drop(&mut self) {
        self.seed.zeroize();
    }
}

impl RngCore for SeedRng {
    fn next_u32(&mut self) -> u32 {
        let mut buf = [0u8; 4];
        self.fill_bytes(&mut buf);
        u32::from_le_bytes(buf)
    }

    fn next_u64(&mut self) -> u64 {
        let mut buf = [0u8; 8];
        self.fill_bytes(&mut buf);
        u64::from_le_bytes(buf)
    }

    fn fill_bytes(&mut self, dest: &mut [u8]) {
        let avail = self.seed.len().saturating_sub(self.pos);
        let take = avail.min(dest.len());
        if take > 0 {
            dest[..take].copy_from_slice(&self.seed[self.pos..self.pos + take]);
            self.pos += take;
        }
        if take < dest.len() {
            self.extra.fill(&mut dest[take..]);
        }
    }

    fn try_fill_bytes(&mut self, dest: &mut [u8]) -> Result<(), RngError> {
        self.fill_bytes(dest);
        Ok(())
    }
}

impl CryptoRng for SeedRng {}

/// Output of client-side OPRF blinding: opaque client state and the 32-byte blinded element.
pub struct BlindResult {
    pub state: Vec<u8>,
    pub blinded: [u8; 32],
}

/// Blind a canonical journey byte string using 64 fresh random bytes from the host.
pub fn oprf_blind(input: &[u8], blind_seed: [u8; 64]) -> Result<BlindResult, u32> {
    if input.is_empty() {
        return Err(10);
    }
    let mut rng = SeedRng::new(blind_seed);
    let res = OprfClient::<Ristretto255>::blind(input, &mut rng).map_err(|_| 11u32)?;
    let state = res.state.serialize().to_vec();
    let blinded_vec = res.message.serialize();
    let mut blinded = [0u8; 32];
    if blinded_vec.len() != 32 {
        return Err(12);
    }
    blinded.copy_from_slice(&blinded_vec);
    Ok(BlindResult { state, blinded })
}

/// Server-side OPRF evaluation from a 32-byte per-account seed and domain info.
pub fn oprf_evaluate(seed: &[u8], info: &[u8], blinded_bytes: &[u8]) -> Result<[u8; 32], u32> {
    if seed.len() != 32 || blinded_bytes.len() != 32 {
        return Err(20);
    }
    let server = OprfServer::<Ristretto255>::new_from_seed(seed, info).map_err(|_| 21u32)?;
    let blinded = BlindedElement::<Ristretto255>::deserialize(blinded_bytes).map_err(|_| 22u32)?;
    let evaluated = server.blind_evaluate(&blinded);
    let eval_bytes = evaluated.serialize();
    let mut out = [0u8; 32];
    if eval_bytes.len() != 32 {
        return Err(23);
    }
    out.copy_from_slice(&eval_bytes);
    Ok(out)
}

/// Client-side OPRF finalization returning the 64-byte unblinded OPRF output.
pub fn oprf_finalize(
    input: &[u8],
    state_bytes: &[u8],
    evaluated_bytes: &[u8],
) -> Result<[u8; 64], u32> {
    if input.is_empty() || evaluated_bytes.len() != 32 {
        return Err(30);
    }
    let client = OprfClient::<Ristretto255>::deserialize(state_bytes).map_err(|_| 31u32)?;
    let evaluated =
        EvaluationElement::<Ristretto255>::deserialize(evaluated_bytes).map_err(|_| 32u32)?;
    let output = client.finalize(input, &evaluated).map_err(|_| 33u32)?;
    let mut out = [0u8; 64];
    if output.len() != 64 {
        return Err(34);
    }
    out.copy_from_slice(&output);
    Ok(out)
}

/// Client-side Argon2id (RFC 9106) root-key derivation.
/// Memory grows on demand only when called; the Cloudflare Worker never calls this.
pub fn argon2id_root(
    password: &[u8],
    salt: &[u8],
    m_cost: u32,
    t_cost: u32,
    p_cost: u32,
) -> Result<[u8; 32], u32> {
    if password.is_empty() || salt.len() < 8 || salt.len() > 64 {
        return Err(40);
    }
    if !(8..=262_144).contains(&m_cost) || !(1..=10).contains(&t_cost) || !(1..=4).contains(&p_cost) {
        return Err(41);
    }
    let params = Params::new(m_cost, t_cost, p_cost, Some(32)).map_err(|_| 42u32)?;
    let argon2 = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);
    let mut out = [0u8; 32];
    argon2
        .hash_password_into(password, salt, &mut out)
        .map_err(|_| 43u32)?;
    Ok(out)
}

/// Output profile options for derived site passwords/tokens.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum OutputProfile {
    Hex64,
    B64Url43,
    Strong32,
    Alnum20,
}

impl OutputProfile {
    pub fn from_code(code: u8) -> Result<Self, u32> {
        match code {
            0 => Ok(Self::Hex64),
            1 => Ok(Self::B64Url43),
            2 => Ok(Self::Strong32),
            3 => Ok(Self::Alnum20),
            _ => Err(50),
        }
    }

    pub fn id(self) -> &'static str {
        match self {
            Self::Hex64 => "hex64",
            Self::B64Url43 => "b64url43",
            Self::Strong32 => "strong32",
            Self::Alnum20 => "alnum20",
        }
    }

    pub fn bits(self) -> f64 {
        match self {
            Self::Hex64 => 256.0,
            Self::B64Url43 => 256.0,
            Self::Strong32 => 32.0 * (PRINTABLE_94.len() as f64).log2(),
            Self::Alnum20 => 20.0 * (ALNUM_62.len() as f64).log2(),
        }
    }
}

/// Full derived output for a site + counter + profile.
pub struct DerivedOutput {
    pub profile: &'static str,
    pub output: String,
    pub full_blake3_hex: String,
    pub profile_bits: f64,
    pub truncated_warning: bool,
    pub key_check_words: [String; 2],
    pub key_check_hex: String,
    pub verifier_hex: String,
}

fn encode_base64url_nopad(input: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let mut out = String::with_capacity((input.len() * 4 + 2) / 3);
    let mut i = 0;
    while i + 3 <= input.len() {
        let n = ((input[i] as u32) << 16) | ((input[i + 1] as u32) << 8) | (input[i + 2] as u32);
        out.push(TABLE[((n >> 18) & 63) as usize] as char);
        out.push(TABLE[((n >> 12) & 63) as usize] as char);
        out.push(TABLE[((n >> 6) & 63) as usize] as char);
        out.push(TABLE[(n & 63) as usize] as char);
        i += 3;
    }
    let rem = input.len() - i;
    if rem == 1 {
        let n = (input[i] as u32) << 16;
        out.push(TABLE[((n >> 18) & 63) as usize] as char);
        out.push(TABLE[((n >> 12) & 63) as usize] as char);
    } else if rem == 2 {
        let n = ((input[i] as u32) << 16) | ((input[i + 1] as u32) << 8);
        out.push(TABLE[((n >> 18) & 63) as usize] as char);
        out.push(TABLE[((n >> 12) & 63) as usize] as char);
        out.push(TABLE[((n >> 6) & 63) as usize] as char);
    }
    out
}

fn has_required_classes(bytes: &[u8], require_symbol: bool) -> bool {
    let mut lower = false;
    let mut upper = false;
    let mut digit = false;
    let mut symbol = false;
    for &b in bytes {
        if b.is_ascii_lowercase() {
            lower = true;
        } else if b.is_ascii_uppercase() {
            upper = true;
        } else if b.is_ascii_digit() {
            digit = true;
        } else {
            symbol = true;
        }
    }
    lower && upper && digit && (!require_symbol || symbol)
}

fn sample_password(
    reader: &mut blake3::OutputReader,
    alphabet: &[u8],
    len: usize,
    require_symbol: bool,
) -> String {
    let bound = (256usize / alphabet.len()) * alphabet.len();
    let mut chunk = [0u8; 64];
    let mut candidate = Vec::with_capacity(len);
    loop {
        candidate.clear();
        while candidate.len() < len {
            reader.fill(&mut chunk);
            for &b in &chunk {
                if (b as usize) < bound {
                    candidate.push(alphabet[(b as usize) % alphabet.len()]);
                    if candidate.len() == len {
                        break;
                    }
                }
            }
        }
        if has_required_classes(&candidate, require_symbol) {
            chunk.zeroize();
            return String::from_utf8(candidate).unwrap_or_default();
        }
    }
}

/// Derive a site password/token, the full 256-bit BLAKE3 hash, 2-word key check, and verifier.
pub fn derive_site_output(
    root: &[u8],
    site: &[u8],
    counter: u32,
    profile: OutputProfile,
) -> Result<DerivedOutput, u32> {
    if root.len() != 32 {
        return Err(51);
    }
    if site.is_empty() || site.len() > 256 || counter == 0 {
        return Err(52);
    }
    let mut hasher = blake3::Hasher::new_derive_key(SITE_PASSWORD_CTX);
    hasher.update(root);
    hasher.update(&(site.len() as u32).to_be_bytes());
    hasher.update(site);
    hasher.update(&counter.to_be_bytes());
    let mut xof = hasher.finalize_xof();

    let mut full_hash = [0u8; 32];
    xof.fill(&mut full_hash);
    let full_blake3_hex = to_hex(&full_hash);

    let output = match profile {
        OutputProfile::Hex64 => full_blake3_hex.clone(),
        OutputProfile::B64Url43 => encode_base64url_nopad(&full_hash),
        OutputProfile::Strong32 | OutputProfile::Alnum20 => {
            // Separate XOF domain per formatted profile so truncated outputs share no stream block with the 256-bit hash.
            let mut ph = blake3::Hasher::new_derive_key(SITE_PROFILE_CTX);
            ph.update(root);
            ph.update(&(site.len() as u32).to_be_bytes());
            ph.update(site);
            ph.update(&counter.to_be_bytes());
            ph.update(profile.id().as_bytes());
            let mut pxof = ph.finalize_xof();
            if profile == OutputProfile::Strong32 {
                sample_password(&mut pxof, PRINTABLE_94, 32, true)
            } else {
                sample_password(&mut pxof, ALNUM_62, 20, false)
            }
        }
    };
    full_hash.zeroize();

    let mut kc = blake3::derive_key(KEY_CHECK_CTX, root);
    let w1 = WORDS[kc[0] as usize].to_string();
    let w2 = WORDS[kc[1] as usize].to_string();
    let key_check_hex = to_hex(&kc[..2]);
    kc.zeroize();

    let mut ver = blake3::derive_key(VERIFIER_CTX, root);
    let verifier_hex = to_hex(&ver);
    ver.zeroize();

    let profile_bits = profile.bits();
    Ok(DerivedOutput {
        profile: profile.id(),
        output,
        full_blake3_hex,
        profile_bits,
        truncated_warning: profile_bits < 128.0,
        key_check_words: [w1, w2],
        key_check_hex,
        verifier_hex,
    })
}

/// Deterministic visual recognition cue derived from the per-account 256-bit seed.
/// Security comes from the hidden seed and server OPRF key, not from this marker.
pub struct SeedMarker {
    pub palace_id: u8,
    pub item_id: u8,
    pub tint_id: u8,
    pub start_station: u8,
    pub end_station: u8,
    pub tag_hex: String,
}

pub fn derive_seed_marker(user_seed: &[u8]) -> Result<SeedMarker, u32> {
    if user_seed.len() != 32 {
        return Err(60);
    }
    let digest = blake3::derive_key(SEED_MARKER_CTX, user_seed);
    let palace_id = digest[0] % 10;
    let item_id = digest[1] % 24;
    let tint_id = digest[2] % 4;
    let start_station = digest[3] % 24;
    let mut end_station = digest[4] % 24;
    if end_station == start_station {
        end_station = (start_station + 7) % 24;
    }
    let tag_hex = to_hex(&digest[5..9]);
    Ok(SeedMarker {
        palace_id,
        item_id,
        tint_id,
        start_station,
        end_station,
        tag_hex,
    })
}

/// Encode a UTF-8 string (such as an `otpauth://` URI) as a QR code module matrix.
pub struct QrMatrix {
    pub width: usize,
    pub modules: String, // '1' = dark, '0' = light, length = width * width
}

pub fn encode_qr_matrix(data: &[u8]) -> Result<QrMatrix, u32> {
    if data.is_empty() || data.len() > 1024 {
        return Err(70);
    }
    let code = QrCode::new(data).map_err(|_| 71u32)?;
    let width = code.width();
    let colors = code.into_colors();
    let mut modules = String::with_capacity(colors.len());
    for c in colors {
        modules.push(match c {
            Color::Dark => '1',
            Color::Light => '0',
        });
    }
    Ok(QrMatrix { width, modules })
}

/// Upper bound on log10(P(collision)) among 10^n_log10 outputs of `bits` bits:
/// P <= n^2 / 2^(bits + 1), clamped at P <= 1 (log10 <= 0).
pub fn birthday_bound_log10(n_log10: f64, bits: f64) -> f64 {
    if !n_log10.is_finite() || !bits.is_finite() || bits <= 0.0 {
        return 0.0;
    }
    if n_log10 <= 0.0 {
        return f64::NEG_INFINITY;
    }
    let log10_2 = 2.0_f64.log10();
    let val = 2.0 * n_log10 - (bits + 1.0) * log10_2;
    val.min(0.0)
}

/// Minimal JSON string escaping for safe output of printable ASCII profiles/words.
pub fn json_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 4);
    for ch in s.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            c if (c as u32) < 0x20 => {
                out.push_str(&format!("\\u{:04x}", c as u32));
            }
            c => out.push(c),
        }
    }
    out
}
