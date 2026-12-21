//! Decode JSON Web Tokens (RFC 7519) and verify HMAC signatures (HS256, HS384, HS512).
//!
//! Decoding never needs the key. Signature checks for RSA and elliptic-curve algorithms are not
//! done here; the result says so rather than implying the token is valid.

use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use chrono::{DateTime, SecondsFormat};
use hmac::{Hmac, Mac};
use serde_json::{json, Value};
use sha2::{Sha256, Sha384, Sha512};
use wasm_bindgen::prelude::*;

fn b64url(part: &str) -> Result<Vec<u8>, String> {
    URL_SAFE_NO_PAD.decode(part.trim_end_matches('=')).map_err(|e| e.to_string())
}

fn iso(secs: i64) -> Option<String> {
    DateTime::from_timestamp(secs, 0).map(|d| d.to_rfc3339_opts(SecondsFormat::Secs, true))
}

fn pretty(v: &Value) -> String {
    serde_json::to_string_pretty(v).unwrap_or_default()
}

fn ago(diff: i64) -> String {
    let a = diff.unsigned_abs();
    let t = if a < 120 { format!("{a} seconds") } else if a < 7200 { format!("{} minutes", a / 60) } else if a < 172_800 { format!("{} hours", a / 3600) } else { format!("{} days", a / 86_400) };
    if diff < 0 { format!("{t} ago") } else { format!("in {t}") }
}

pub fn decode_str(token: &str, now: i64) -> Value {
    let token: String = token.trim().trim_start_matches("Bearer ").trim_start_matches("bearer ").chars().filter(|c| !c.is_whitespace()).collect();
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() == 5 {
        let header = b64url(parts[0]).ok().and_then(|b| serde_json::from_slice::<Value>(&b).ok());
        return json!({ "ok": false, "error": "this is an encrypted token (JWE); its contents cannot be read without the key", "header": header.map(|h| pretty(&h)) });
    }
    if parts.len() != 3 {
        return json!({ "ok": false, "error": format!("a JWT has three parts separated by dots; this has {}", parts.len()) });
    }
    let mut warnings: Vec<String> = vec![];
    let header: Value = match b64url(parts[0]).map_err(|e| format!("header is not Base64url: {e}")).and_then(|b| serde_json::from_slice(&b).map_err(|e| format!("header is not JSON: {e}"))) {
        Ok(v) => v,
        Err(e) => return json!({ "ok": false, "error": e }),
    };
    let payload_bytes = match b64url(parts[1]) {
        Ok(b) => b,
        Err(e) => return json!({ "ok": false, "error": format!("payload is not Base64url: {e}"), "header": pretty(&header) }),
    };
    let payload: Value = match serde_json::from_slice(&payload_bytes) {
        Ok(v) => v,
        Err(_) => {
            return json!({ "ok": true, "header": pretty(&header), "payload": String::from_utf8_lossy(&payload_bytes),
                           "payload_is_json": false, "claims": [], "warnings": ["payload is not JSON, so it has no claims"], "status": "unknown" })
        }
    };
    let alg = header.get("alg").and_then(Value::as_str).unwrap_or("").to_string();
    if alg.eq_ignore_ascii_case("none") {
        warnings.push("alg is \"none\": the token is unsigned and anyone could have written it. Servers should reject it.".into());
    }
    if parts[2].is_empty() && !alg.eq_ignore_ascii_case("none") {
        warnings.push("the signature part is empty".into());
    }

    let mut claims = vec![];
    let mut status = "no expiry";
    let num = |k: &str| payload.get(k).and_then(Value::as_i64);
    for (k, label) in [("iat", "Issued at"), ("nbf", "Not valid before"), ("exp", "Expires")] {
        if let Some(v) = num(k) {
            claims.push(json!({ "claim": k, "label": label, "value": v, "time": iso(v), "relative": ago(v - now) }));
        } else if payload.get(k).is_some() {
            warnings.push(format!("{k} should be a number of seconds since 1970"));
        }
    }
    if let Some(exp) = num("exp") {
        if exp > 100_000_000_000 {
            warnings.push("exp looks like milliseconds; JWT times are in seconds".into());
        }
        status = if exp <= now { "expired" } else { "valid time" };
    } else {
        warnings.push("no exp claim: the token never expires".into());
    }
    if let Some(nbf) = num("nbf") {
        if nbf > now {
            status = "not yet valid";
        }
    }
    for (k, label) in [("iss", "Issuer"), ("sub", "Subject"), ("aud", "Audience"), ("jti", "Token ID")] {
        if let Some(v) = payload.get(k) {
            let text = match v {
                Value::String(s) => s.clone(),
                other => other.to_string(),
            };
            claims.push(json!({ "claim": k, "label": label, "value": text }));
        }
    }
    json!({
        "ok": true,
        "alg": alg,
        "typ": header.get("typ"),
        "kid": header.get("kid"),
        "header": pretty(&header),
        "payload": pretty(&payload),
        "payload_is_json": true,
        "signature_bytes": b64url(parts[2]).map(|b| b.len()).unwrap_or(0),
        "claims": claims,
        "status": status,
        "warnings": warnings,
    })
}

fn hmac_ok<M: Mac + hmac::digest::KeyInit>(key: &[u8], msg: &[u8], sig: &[u8]) -> bool {
    let mut m = <M as hmac::digest::KeyInit>::new_from_slice(key).expect("HMAC takes any key length");
    m.update(msg);
    m.verify_slice(sig).is_ok()
}

pub fn verify_str(token: &str, secret: &str, secret_is_base64: bool) -> Value {
    let token: String = token.trim().trim_start_matches("Bearer ").chars().filter(|c| !c.is_whitespace()).collect();
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 3 {
        return json!({ "ok": false, "error": "not a signed JWT (needs three parts)" });
    }
    let header: Value = match b64url(parts[0]).ok().and_then(|b| serde_json::from_slice(&b).ok()) {
        Some(h) => h,
        None => return json!({ "ok": false, "error": "header is not valid" }),
    };
    let alg = header.get("alg").and_then(Value::as_str).unwrap_or("");
    let key = if secret_is_base64 {
        match STANDARD.decode(secret.trim()).or_else(|_| URL_SAFE_NO_PAD.decode(secret.trim().trim_end_matches('='))) {
            Ok(k) => k,
            Err(_) => return json!({ "ok": false, "error": "the secret is not valid Base64" }),
        }
    } else {
        secret.as_bytes().to_vec()
    };
    let sig = match b64url(parts[2]) {
        Ok(s) => s,
        Err(_) => return json!({ "ok": false, "error": "the signature is not Base64url" }),
    };
    let msg = format!("{}.{}", parts[0], parts[1]);
    let valid = match alg {
        "HS256" => hmac_ok::<Hmac<Sha256>>(&key, msg.as_bytes(), &sig),
        "HS384" => hmac_ok::<Hmac<Sha384>>(&key, msg.as_bytes(), &sig),
        "HS512" => hmac_ok::<Hmac<Sha512>>(&key, msg.as_bytes(), &sig),
        other => return json!({ "ok": false, "error": format!("checking {other} signatures needs a public key and is not supported yet; only HS256, HS384 and HS512 can be checked here") }),
    };
    let mut warnings = vec![];
    if valid && key.len() < 32 && alg == "HS256" {
        warnings.push("the secret is shorter than 32 bytes, which is weak for HS256");
    }
    json!({ "ok": true, "alg": alg, "valid": valid, "warnings": warnings })
}

#[wasm_bindgen]
pub fn decode(token: &str, now_secs: f64) -> String {
    decode_str(token, now_secs as i64).to_string()
}

#[wasm_bindgen]
pub fn verify(token: &str, secret: &str, secret_is_base64: bool) -> String {
    verify_str(token, secret, secret_is_base64).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    // The well-known example token from the JWT introduction material, signed with HS256
    // and the secret "your-256-bit-secret".
    const T: &str = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";

    #[test]
    fn decodes_example() {
        let r = decode_str(T, 1_700_000_000);
        assert_eq!(r["ok"], true);
        assert_eq!(r["alg"], "HS256");
        assert!(r["payload"].as_str().unwrap().contains("John Doe"));
        assert_eq!(r["claims"][0]["claim"], "iat");
        assert_eq!(r["claims"][0]["time"], "2018-01-18T01:30:22Z");
        assert_eq!(r["status"], "no expiry");
        assert_eq!(r["signature_bytes"], 32);
    }

    #[test]
    fn bearer_prefix_and_whitespace() {
        assert_eq!(decode_str(&format!("Bearer {T}\n"), 0)["ok"], true);
    }

    #[test]
    fn verifies_hs256() {
        assert_eq!(verify_str(T, "your-256-bit-secret", false)["valid"], true);
        assert_eq!(verify_str(T, "wrong", false)["valid"], false);
    }

    fn make(header: &str, payload: &str, key: &[u8]) -> String {
        let h = URL_SAFE_NO_PAD.encode(header);
        let p = URL_SAFE_NO_PAD.encode(payload);
        let mut m = <Hmac<Sha512> as hmac::digest::KeyInit>::new_from_slice(key).unwrap();
        m.update(format!("{h}.{p}").as_bytes());
        format!("{h}.{p}.{}", URL_SAFE_NO_PAD.encode(m.finalize().into_bytes()))
    }

    #[test]
    fn expiry_status_and_hs512() {
        let t = make(r#"{"alg":"HS512"}"#, r#"{"exp":1000,"sub":"u1"}"#, b"k");
        assert_eq!(decode_str(&t, 2000)["status"], "expired");
        assert_eq!(decode_str(&t, 10)["status"], "valid time");
        assert_eq!(verify_str(&t, "k", false)["valid"], true);
        assert_eq!(verify_str(&t, "aw==", true)["valid"], true); // "k" in Base64
    }

    #[test]
    fn not_yet_valid_and_none_alg() {
        let h = URL_SAFE_NO_PAD.encode(r#"{"alg":"none"}"#);
        let p = URL_SAFE_NO_PAD.encode(r#"{"nbf":5000,"exp":9000}"#);
        let r = decode_str(&format!("{h}.{p}."), 1000);
        assert_eq!(r["status"], "not yet valid");
        assert!(r["warnings"].to_string().contains("unsigned"));
    }

    #[test]
    fn rs256_not_claimed_valid() {
        let h = URL_SAFE_NO_PAD.encode(r#"{"alg":"RS256"}"#);
        let r = verify_str(&format!("{h}.e30.AAAA"), "x", false);
        assert_eq!(r["ok"], false);
    }

    #[test]
    fn wrong_part_count() {
        assert!(decode_str("abc.def", 0)["error"].as_str().unwrap().contains("three parts"));
    }
}
