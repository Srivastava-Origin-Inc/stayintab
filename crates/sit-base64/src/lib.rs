//! Base64 and Base64url encode and decode (RFC 4648).
//!
//! Decoding accepts either alphabet, with or without padding, ignores whitespace, and strips a
//! `data:...;base64,` prefix. Decoded bytes are returned as text when they are valid UTF-8 and as
//! hex otherwise.

use base64::alphabet;
use base64::engine::{general_purpose::GeneralPurpose, DecodePaddingMode, GeneralPurposeConfig};
use base64::Engine;
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

fn engine(url: bool, pad: bool) -> GeneralPurpose {
    let cfg = GeneralPurposeConfig::new()
        .with_encode_padding(pad)
        .with_decode_padding_mode(DecodePaddingMode::Indifferent)
        .with_decode_allow_trailing_bits(true);
    GeneralPurpose::new(if url { &alphabet::URL_SAFE } else { &alphabet::STANDARD }, cfg)
}

pub fn encode_vec(data: &[u8], url: bool, pad: bool, wrap: bool) -> String {
    let s = engine(url, pad).encode(data);
    if !wrap {
        return s;
    }
    s.as_bytes().chunks(76).map(|c| std::str::from_utf8(c).unwrap()).collect::<Vec<_>>().join("\n")
}

/// Strip whitespace and a data URL prefix; detect the alphabet.
fn prepare(input: &str) -> (String, Option<String>, bool) {
    let t = input.trim();
    let (mime, body) = match t.strip_prefix("data:").and_then(|r| r.split_once(";base64,")) {
        Some((m, b)) => (Some(m.to_string()), b),
        None => (None, t),
    };
    let clean: String = body.chars().filter(|c| !c.is_whitespace()).collect();
    let url = clean.contains('-') || clean.contains('_');
    (clean, mime, url)
}

pub fn decode_vec(input: &str) -> Result<(Vec<u8>, Option<String>, bool), Value> {
    let (clean, mime, url) = prepare(input);
    if clean.is_empty() {
        return Err(json!({ "ok": false, "error": "enter Base64 text to decode" }));
    }
    if (clean.contains('+') || clean.contains('/')) && url {
        return Err(json!({ "ok": false, "error": "mixes the standard (+ /) and URL-safe (- _) alphabets" }));
    }
    engine(url, true).decode(&clean).map(|b| (b, mime, url)).map_err(|e| {
        let msg = match e {
            base64::DecodeError::InvalidByte(i, b) => format!("character {} ({:?}) is not Base64", i + 1, b as char),
            base64::DecodeError::InvalidLength(n) => format!("length {n} is not valid Base64 (one character too many or too few)"),
            base64::DecodeError::InvalidLastSymbol(i, b) => format!("last character {:?} at position {} is not valid here", b as char, i + 1),
            base64::DecodeError::InvalidPadding => "padding (=) is in the wrong place".into(),
        };
        json!({ "ok": false, "error": msg })
    })
}

pub fn decode_json(input: &str) -> Value {
    match decode_vec(input) {
        Err(e) => e,
        Ok((bytes, mime, url)) => {
            let text = std::str::from_utf8(&bytes).ok().filter(|s| !s.chars().any(|c| c.is_control() && !matches!(c, '\n' | '\r' | '\t')));
            let preview: String = bytes.iter().take(512).map(|b| format!("{b:02x}")).collect::<Vec<_>>().join(" ");
            json!({
                "ok": true,
                "alphabet": if url { "URL-safe (Base64url)" } else { "standard" },
                "bytes": bytes.len(),
                "mime": mime,
                "text": text,
                "hex": if text.is_none() { Some(preview) } else { None },
                "truncated_hex": text.is_none() && bytes.len() > 512,
            })
        }
    }
}

#[wasm_bindgen]
pub fn encode_text(text: &str, url: bool, pad: bool, wrap: bool) -> String {
    encode_vec(text.as_bytes(), url, pad, wrap)
}

#[wasm_bindgen]
pub fn encode_bytes(data: &[u8], url: bool, pad: bool, wrap: bool) -> String {
    encode_vec(data, url, pad, wrap)
}

#[wasm_bindgen]
pub fn decode(input: &str) -> String {
    decode_json(input).to_string()
}

/// Raw decoded bytes for saving as a file; empty on error.
#[wasm_bindgen]
pub fn decode_to_bytes(input: &str) -> Vec<u8> {
    decode_vec(input).map(|(b, _, _)| b).unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    // RFC 4648 section 10 test vectors.
    #[test]
    fn rfc_vectors() {
        for (plain, enc) in [("", ""), ("f", "Zg=="), ("fo", "Zm8="), ("foo", "Zm9v"), ("foob", "Zm9vYg=="), ("fooba", "Zm9vYmE="), ("foobar", "Zm9vYmFy")] {
            assert_eq!(encode_vec(plain.as_bytes(), false, true, false), enc);
            if !enc.is_empty() {
                assert_eq!(decode_json(enc)["text"], plain);
            }
        }
    }

    #[test]
    fn url_safe_and_no_padding() {
        let data = [0xfbu8, 0xff, 0xfe];
        assert_eq!(encode_vec(&data, false, true, false), "+//+");
        assert_eq!(encode_vec(&data, true, true, false), "-__-");
        assert_eq!(encode_vec(b"f", true, false, false), "Zg");
        assert_eq!(decode_json("Zg")["text"], "f");
        assert_eq!(decode_json("-__-")["alphabet"], "URL-safe (Base64url)");
    }

    #[test]
    fn binary_goes_to_hex() {
        let r = decode_json("+//+");
        assert!(r["text"].is_null());
        assert_eq!(r["hex"], "fb ff fe");
    }

    #[test]
    fn whitespace_wrap_and_data_url() {
        let long = "a".repeat(100);
        let wrapped = encode_vec(long.as_bytes(), false, true, true);
        assert!(wrapped.contains('\n'));
        assert_eq!(decode_json(&wrapped)["text"], long);
        let r = decode_json("data:text/plain;base64,aGk=");
        assert_eq!(r["mime"], "text/plain");
        assert_eq!(r["text"], "hi");
    }

    #[test]
    fn errors_are_specific() {
        assert!(decode_json("ab$c")["error"].as_str().unwrap().contains("character 3"));
        assert!(decode_json("a+b-")["error"].as_str().unwrap().contains("mixes"));
        assert_eq!(decode_json("abcde")["ok"], false);
    }

    #[test]
    fn utf8_text() {
        let s = "Café ✓";
        assert_eq!(decode_json(&encode_vec(s.as_bytes(), false, true, false))["text"], s);
    }
}
