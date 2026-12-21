//! Message digests: MD5, SHA-1, SHA-224/256/384/512, SHA3-256/512.
//! MD5 and SHA-1 are offered for checksums only; the UI marks them as broken for security use.

use serde_json::{json, Map, Value};
use sha2::Digest;
use wasm_bindgen::prelude::*;

pub const ALGORITHMS: &[&str] =
    &["md5", "sha1", "sha224", "sha256", "sha384", "sha512", "sha3-256", "sha3-512"];

fn hex(bytes: &[u8]) -> String {
    const H: &[u8; 16] = b"0123456789abcdef";
    let mut s = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        s.push(H[(b >> 4) as usize] as char);
        s.push(H[(b & 15) as usize] as char);
    }
    s
}

pub fn digest(alg: &str, data: &[u8]) -> Option<String> {
    Some(match alg {
        "md5" => hex(&md5::Md5::digest(data)),
        "sha1" => hex(&sha1::Sha1::digest(data)),
        "sha224" => hex(&sha2::Sha224::digest(data)),
        "sha256" => hex(&sha2::Sha256::digest(data)),
        "sha384" => hex(&sha2::Sha384::digest(data)),
        "sha512" => hex(&sha2::Sha512::digest(data)),
        "sha3-256" => hex(&sha3::Sha3_256::digest(data)),
        "sha3-512" => hex(&sha3::Sha3_512::digest(data)),
        _ => return None,
    })
}

pub fn all(data: &[u8]) -> Value {
    let mut m = Map::new();
    for a in ALGORITHMS {
        m.insert((*a).into(), Value::String(digest(a, data).expect("known algorithm")));
    }
    json!({ "ok": true, "bytes": data.len(), "digests": m })
}

/// Hash UTF-8 text with every algorithm.
#[wasm_bindgen]
pub fn hash_text(text: &str) -> String {
    all(text.as_bytes()).to_string()
}

/// Hash raw bytes (e.g. a file read with FileReader) with every algorithm.
#[wasm_bindgen]
pub fn hash_bytes(data: &[u8]) -> String {
    all(data).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    // Published test vectors for the message "abc".
    #[test]
    fn abc_vectors() {
        let d = all(b"abc");
        let g = |a: &str| d["digests"][a].as_str().unwrap().to_string();
        assert_eq!(g("md5"), "900150983cd24fb0d6963f7d28e17f72");
        assert_eq!(g("sha1"), "a9993e364706816aba3e25717850c26c9cd0d89d");
        assert_eq!(g("sha256"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        assert_eq!(g("sha3-256"), "3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532");
    }

    #[test]
    fn empty_input() {
        assert_eq!(
            digest("sha256", b"").unwrap(),
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        );
    }

    #[test]
    fn unknown_alg() {
        assert!(digest("crc32", b"x").is_none());
    }
}
