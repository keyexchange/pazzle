#![forbid(unsafe_code)]
//! Official cryptographic test vectors and property tests for Pazzle 2.1.0 generator.
//!
//! Verified primary-source vectors:
//! - RFC 9497 Appendix A.1.1 (ristretto255-SHA512 OPRF mode, Test Vector 1)
//! - RFC 9106 Section 5.3 (Argon2id version 19, m=32 KiB, t=3, p=4)
//! - BLAKE3 official test_vectors.json (input_len = 0, 1, 2, 3)

use std::collections::HashSet;

use argon2::{Algorithm, Argon2, ParamsBuilder, Version};
use voprf::{OprfClient, OprfServer, Ristretto255};

use crate::crypto_bridge::to_hex;
use crate::generator::{
    argon2id_root, birthday_bound_log10, derive_seed_marker, derive_site_output, encode_qr_matrix,
    json_escape, oprf_blind, oprf_evaluate, oprf_finalize, OutputProfile, OPRF_KEY_INFO,
};
use crate::wordlist::WORDS;

fn from_hex(s: &str) -> Vec<u8> {
    assert_eq!(s.len() % 2, 0);
    (0..s.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap())
        .collect()
}

#[test]
fn blake3_official_test_vectors() {
    let key: [u8; 32] = *b"whats the Elvish word for friend";
    let ctx = "BLAKE3 2019-12-27 16:29:52 test vectors context";
    let cases: [(usize, &str, &str, &str); 4] = [
        (
            0,
            "af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262",
            "92b2b75604ed3c761f9d6f62392c8a9227ad0ea3f09573e783f1498a4ed60d26",
            "2cc39783c223154fea8dfb7c1b1660f2ac2dcbd1c1de8277b0b0dd39b7e50d7d",
        ),
        (
            1,
            "2d3adedff11b61f14c886e35afa036736dcd87a74d27b5c1510225d0f592e213",
            "6d7878dfff2f485635d39013278ae14f1454b8c0a3a2d34bc1ab38228a80c95b",
            "b3e2e340a117a499c6cf2398a19ee0d29cca2bb7404c73063382693bf66cb06c",
        ),
        (
            2,
            "7b7015bb92cf0b318037702a6cdd81dee41224f734684c2c122cd6359cb1ee63",
            "5392ddae0e0a69d5f40160462cbd9bd889375082ff224ac9c758802b7a6fd20a",
            "1f166565a7df0098ee65922d7fea425fb18b9943f19d6161e2d17939356168e6",
        ),
        (
            3,
            "e1be4d7a8ab5560aa4199eea339849ba8e293d55ca0a81006726d184519e647f",
            "39e67b76b5a007d4921969779fe666da67b5213b096084ab674742f0d5ec62b9",
            "440aba35cb006b61fc17c0529255de438efc06a8c9ebf3f2ddac3b5a86705797",
        ),
    ];
    for (len, exp_hash, exp_keyed, exp_derive) in cases {
        let input: Vec<u8> = (0..len).map(|i| (i % 251) as u8).collect();
        assert_eq!(blake3::hash(&input).to_hex().as_str(), exp_hash);
        assert_eq!(blake3::keyed_hash(&key, &input).to_hex().as_str(), exp_keyed);
        assert_eq!(to_hex(&blake3::derive_key(ctx, &input)), exp_derive);
    }
}

#[test]
fn rfc9106_section_5_3_argon2id_vector() {
    let pwd = [0x01u8; 32];
    let salt = [0x02u8; 16];
    let secret = [0x03u8; 8];
    let ad = [0x04u8; 12];
    let params = ParamsBuilder::new()
        .m_cost(32)
        .t_cost(3)
        .p_cost(4)
        .data(argon2::AssociatedData::new(&ad).unwrap())
        .output_len(32)
        .build()
        .unwrap();
    let a2 = Argon2::new_with_secret(&secret, Algorithm::Argon2id, Version::V0x13, params).unwrap();
    let mut tag = [0u8; 32];
    a2.hash_password_into(&pwd, &salt, &mut tag).unwrap();
    assert_eq!(
        to_hex(&tag),
        "0d640df58d78766c08c037a34a8b53c9d01ef0452d75b65eb52520e96b01e659"
    );
}

#[test]
fn rfc9497_appendix_a11_ristretto255_oprf_vector_1() {
    let seed = from_hex("a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3");
    let info = from_hex("74657374206b6579");
    let input = from_hex("00");
    let blind_bytes = from_hex("64d37aed22a27f5191de1c1d69fadb899d8862b58eb4220029e036ec4c1f6706");
    let exp_sk = "5ebcea5ee37023ccb9fc2d2019f9d7737be85591ae8652ffa9ef0f4d37063b0e";
    let exp_blinded = "609a0ae68c15a3cf6903766461307e5c8bb2f95e7e6550e1ffa2dc99e412803c";
    let exp_eval = "7ec6578ae5120958eb2db1745758ff379e77cb64fe77b0b2d8cc917ea0869c7e";
    let exp_out = "527759c3d9366f277d8c6020418d96bb393ba2afb20ff90df23fb7708264e2f3ab9135e3bd69955851de4b1f9fe8a0973396719b7912ba9ee8aa7d0b5e24bcf6";

    let server = OprfServer::<Ristretto255>::new_from_seed(&seed, &info).unwrap();
    assert_eq!(to_hex(&server.serialize()), exp_sk);

    let blinded_bytes = from_hex(exp_blinded);
    let client = OprfClient::<Ristretto255>::deserialize(&blind_bytes).unwrap();

    let eval_bytes = oprf_evaluate(&seed, &info, &blinded_bytes).unwrap();
    assert_eq!(to_hex(&eval_bytes), exp_eval);

    let out = oprf_finalize(&input, &client.serialize(), &eval_bytes).unwrap();
    assert_eq!(to_hex(&out), exp_out);

    let direct_out = server.evaluate(&input).unwrap();
    assert_eq!(to_hex(&direct_out), exp_out);
}

#[test]
fn oprf_blind_roundtrip_is_unlinkable_and_deterministic() {
    let seed = [0x42u8; 32];
    let input = b"canonical-journey-bytes";
    let b1 = oprf_blind(input, [0x11u8; 64]).unwrap();
    let b2 = oprf_blind(input, [0x22u8; 64]).unwrap();
    assert_ne!(b1.blinded, b2.blinded);

    let e1 = oprf_evaluate(&seed, OPRF_KEY_INFO, &b1.blinded).unwrap();
    let e2 = oprf_evaluate(&seed, OPRF_KEY_INFO, &b2.blinded).unwrap();
    let o1 = oprf_finalize(input, &b1.state, &e1).unwrap();
    let o2 = oprf_finalize(input, &b2.state, &e2).unwrap();
    assert_eq!(o1, o2);

    // Different input produces different output
    let b3 = oprf_blind(b"other-journey", [0x11u8; 64]).unwrap();
    let e3 = oprf_evaluate(&seed, OPRF_KEY_INFO, &b3.blinded).unwrap();
    let o3 = oprf_finalize(b"other-journey", &b3.state, &e3).unwrap();
    assert_ne!(o1, o3);

    // Error paths
    assert!(oprf_blind(b"", [0u8; 64]).is_err());
    assert!(oprf_evaluate(&[0u8; 16], OPRF_KEY_INFO, &b1.blinded).is_err());
    assert!(oprf_finalize(b"", &b1.state, &e1).is_err());
    assert!(oprf_finalize(input, &[0u8; 3], &e1).is_err());
}

#[test]
fn argon2id_and_derive_profiles_and_sensitivity() {
    let root = argon2id_root(b"oprf-output-bytes", &[0x55u8; 32], 64, 1, 1).unwrap();
    let root_same = argon2id_root(b"oprf-output-bytes", &[0x55u8; 32], 64, 1, 1).unwrap();
    let root_diff = argon2id_root(b"oprf-output-bytes", &[0x56u8; 32], 64, 1, 1).unwrap();
    assert_eq!(root, root_same);
    assert_ne!(root, root_diff);
    assert!(argon2id_root(b"", &[0u8; 16], 64, 1, 1).is_err());
    assert!(argon2id_root(b"pw", &[0u8; 4], 64, 1, 1).is_err());
    assert!(argon2id_root(b"pw", &[0u8; 16], 4, 1, 1).is_err());

    let h = derive_site_output(&root, b"example.com", 1, OutputProfile::Hex64).unwrap();
    assert_eq!(h.output.len(), 64);
    assert_eq!(h.output, h.full_blake3_hex);
    assert!(!h.truncated_warning);
    assert_eq!(h.key_check_hex.len(), 4);
    assert_eq!(h.verifier_hex.len(), 64);

    let b64 = derive_site_output(&root, b"example.com", 1, OutputProfile::B64Url43).unwrap();
    assert_eq!(b64.output.len(), 43);
    assert!(!b64.output.contains('='));
    assert_eq!(b64.full_blake3_hex, h.full_blake3_hex);
    assert!(!b64.truncated_warning);

    let strong = derive_site_output(&root, b"example.com", 1, OutputProfile::Strong32).unwrap();
    assert_eq!(strong.output.len(), 32);
    assert!(strong.output.bytes().any(|b| b.is_ascii_lowercase()));
    assert!(strong.output.bytes().any(|b| b.is_ascii_uppercase()));
    assert!(strong.output.bytes().any(|b| b.is_ascii_digit()));
    assert!(strong.output.bytes().any(|b| !b.is_ascii_alphanumeric()));
    assert_eq!(strong.full_blake3_hex, h.full_blake3_hex);
    assert!(!strong.truncated_warning);

    let alnum = derive_site_output(&root, b"example.com", 1, OutputProfile::Alnum20).unwrap();
    assert_eq!(alnum.output.len(), 20);
    assert!(alnum.output.bytes().all(|b| b.is_ascii_alphanumeric()));
    assert!(alnum.truncated_warning);
    assert_eq!(alnum.full_blake3_hex, h.full_blake3_hex);

    // Site and counter separation
    let h_c2 = derive_site_output(&root, b"example.com", 2, OutputProfile::Hex64).unwrap();
    let h_s2 = derive_site_output(&root, b"other.com", 1, OutputProfile::Hex64).unwrap();
    assert_ne!(h.output, h_c2.output);
    assert_ne!(h.output, h_s2.output);
    assert_eq!(h.key_check_words, h_s2.key_check_words);
    assert_eq!(h.verifier_hex, h_s2.verifier_hex);

    // Validation errors
    assert!(derive_site_output(&[0u8; 16], b"example.com", 1, OutputProfile::Hex64).is_err());
    assert!(derive_site_output(&root, b"", 1, OutputProfile::Hex64).is_err());
    assert!(derive_site_output(&root, b"example.com", 0, OutputProfile::Hex64).is_err());
    assert!(OutputProfile::from_code(99).is_err());
}

#[test]
fn wordlist_is_256_unique_clean_words() {
    let set: HashSet<&str> = WORDS.iter().copied().collect();
    assert_eq!(WORDS.len(), 256);
    assert_eq!(set.len(), 256);
    for w in WORDS {
        assert!(!w.is_empty());
        assert!(w.bytes().all(|b| b.is_ascii_lowercase()));
    }
}

#[test]
fn seed_marker_qr_birthday_and_escape() {
    let m1 = derive_seed_marker(&[0x7au8; 32]).unwrap();
    assert!(m1.palace_id < 10);
    assert!(m1.item_id < 24);
    assert!(m1.tint_id < 4);
    assert!(m1.start_station < 24);
    assert!(m1.end_station < 24);
    assert_ne!(m1.start_station, m1.end_station);
    assert_eq!(m1.tag_hex.len(), 8);
    assert!(derive_seed_marker(&[0u8; 10]).is_err());

    let qr = encode_qr_matrix(b"otpauth://totp/Pazzle:alice?secret=JBSWY3DPEHPK3PXP&issuer=Pazzle")
        .unwrap();
    assert!(qr.width >= 21);
    assert_eq!(qr.modules.len(), qr.width * qr.width);
    assert!(qr.modules.bytes().all(|b| b == b'0' || b == b'1'));
    assert!(encode_qr_matrix(b"").is_err());

    // n = 10^18, b = 256 -> ~4.318e-42 (log10 ~ -41.3647)
    let logp = birthday_bound_log10(18.0, 256.0);
    assert!((logp - (-41.3647)).abs() < 0.001, "got {logp}");
    assert_eq!(birthday_bound_log10(200.0, 256.0), 0.0);
    assert_eq!(birthday_bound_log10(-1.0, 256.0), f64::NEG_INFINITY);
    assert_eq!(birthday_bound_log10(0.0, 256.0), f64::NEG_INFINITY);

    assert_eq!(json_escape("a\"b\\c"), "a\\\"b\\\\c");
}
