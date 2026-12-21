//! Generate UUID v4, UUID v7 and ULID identifiers, and inspect any UUID or ULID.
//!
//! Random bytes come from the page (crypto.getRandomValues), so the engine itself has no
//! source of randomness and its output is reproducible in tests.

use chrono::{DateTime, SecondsFormat};
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

const CROCKFORD: &[u8; 32] = b"0123456789ABCDEFGHJKMNPQRSTVWXYZ";
/// 100-nanosecond intervals between 1582-10-15 (UUID v1/v6 epoch) and 1970-01-01.
const GREGORIAN_OFFSET: u64 = 0x01B2_1DD2_1381_4000;

fn hex(b: &[u8; 16]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn hyphenated(b: &[u8; 16]) -> String {
    let h = hex(b);
    format!("{}-{}-{}-{}-{}", &h[..8], &h[8..12], &h[12..16], &h[16..20], &h[20..])
}

fn ulid_encode(b: &[u8; 16]) -> String {
    let n = u128::from_be_bytes(*b);
    (0..26).rev().map(|i| CROCKFORD[((n >> (i * 5)) & 31) as usize] as char).collect()
}

fn ulid_decode(s: &str) -> Option<[u8; 16]> {
    if s.len() != 26 {
        return None;
    }
    let mut n: u128 = 0;
    for (i, c) in s.chars().enumerate() {
        let c = match c.to_ascii_uppercase() {
            'O' => '0',
            'I' | 'L' => '1',
            c => c,
        };
        let v = CROCKFORD.iter().position(|&x| x as char == c)? as u128;
        if i == 0 && v > 7 {
            return None; // would overflow 128 bits
        }
        n = (n << 5) | v;
    }
    Some(n.to_be_bytes())
}

fn parse_uuid(s: &str) -> Option<[u8; 16]> {
    let s = s.trim();
    let s = s.strip_prefix("urn:uuid:").unwrap_or(s);
    let s = s.trim_start_matches('{').trim_end_matches('}');
    let h: String = s.chars().filter(|c| *c != '-').collect();
    if h.len() != 32 || !h.chars().all(|c| c.is_ascii_hexdigit()) {
        return None;
    }
    let mut b = [0u8; 16];
    for i in 0..16 {
        b[i] = u8::from_str_radix(&h[i * 2..i * 2 + 2], 16).ok()?;
    }
    Some(b)
}

fn iso_ms(ms: i64) -> Option<String> {
    DateTime::from_timestamp_millis(ms).map(|d| d.to_rfc3339_opts(SecondsFormat::Millis, true))
}

fn variant(b: &[u8; 16]) -> &'static str {
    match b[8] >> 5 {
        0..=3 => "NCS (reserved)",
        4 | 5 => "RFC 9562 (standard)",
        6 => "Microsoft (reserved)",
        _ => "future (reserved)",
    }
}

pub fn inspect_str(input: &str) -> Value {
    let s = input.trim();
    if let Some(b) = parse_uuid(s) {
        let n = u128::from_be_bytes(b);
        if n == 0 {
            return json!({ "ok": true, "kind": "uuid", "canonical": hyphenated(&b), "version": 0, "description": "Nil UUID (all zeros)" });
        }
        if n == u128::MAX {
            return json!({ "ok": true, "kind": "uuid", "canonical": hyphenated(&b), "version": 15, "description": "Max UUID (all ones)" });
        }
        let version = b[6] >> 4;
        let standard = b[8] >> 6 == 0b10;
        let mut time: Option<String> = None;
        if standard {
            match version {
                1 => {
                    let t = ((u64::from(b[6] & 0x0f) << 56) | (u64::from(b[7]) << 48) | (u64::from(b[4]) << 40) | (u64::from(b[5]) << 32)
                        | u64::from(u32::from_be_bytes([b[0], b[1], b[2], b[3]]))) as i128;
                    time = iso_ms(((t - GREGORIAN_OFFSET as i128) / 10_000) as i64);
                }
                6 => {
                    let t = ((u64::from(u32::from_be_bytes([b[0], b[1], b[2], b[3]])) << 28) | (u64::from(b[4]) << 20) | (u64::from(b[5]) << 12)
                        | (u64::from(b[6] & 0x0f) << 8) | u64::from(b[7])) as i128;
                    time = iso_ms(((t - GREGORIAN_OFFSET as i128) / 10_000) as i64);
                }
                7 => {
                    let ms = (n >> 80) as i64;
                    time = iso_ms(ms);
                }
                _ => {}
            }
        }
        let description = match (standard, version) {
            (true, 1) => "Version 1: time-based with a node (often MAC) address",
            (true, 3) => "Version 3: name-based (MD5)",
            (true, 4) => "Version 4: random",
            (true, 5) => "Version 5: name-based (SHA-1)",
            (true, 6) => "Version 6: time-based, reordered for sorting",
            (true, 7) => "Version 7: Unix-time-based, sortable",
            (true, 8) => "Version 8: custom layout",
            (true, _) => "Unknown version",
            (false, _) => "Not an RFC 9562 UUID (variant bits differ)",
        };
        let mut warnings = vec![];
        if s.chars().any(|c| c.is_ascii_uppercase()) {
            warnings.push("Written in upper case; the standard form is lower case, and some systems compare UUIDs as text.");
        }
        if standard && version == 1 {
            warnings.push("Version 1 UUIDs can reveal when and on which machine they were made.");
        }
        return json!({
            "ok": true, "kind": "uuid", "canonical": hyphenated(&b), "hex": hex(&b),
            "version": version, "variant": variant(&b), "description": description,
            "time": time, "as_ulid": ulid_encode(&b), "warnings": warnings,
        });
    }
    if let Some(b) = ulid_decode(s) {
        let ms = (u128::from_be_bytes(b) >> 80) as i64;
        return json!({
            "ok": true, "kind": "ulid", "canonical": ulid_encode(&b), "description": "ULID: 48-bit Unix milliseconds + 80 random bits",
            "time": iso_ms(ms), "as_uuid": hyphenated(&b), "warnings": [],
        });
    }
    json!({ "ok": false, "error": "not a UUID (32 hex digits) or a ULID (26 characters)" })
}

/// kind: "v4" | "v7" | "ulid". `random` must hold at least 16 bytes per id.
pub fn generate_vec(kind: &str, count: usize, random: &[u8], now_ms: u64) -> Result<Vec<String>, String> {
    let count = count.clamp(1, 1000);
    if random.len() < count * 16 {
        return Err("not enough random bytes".into());
    }
    let mut ids: Vec<[u8; 16]> = (0..count)
        .map(|i| {
            let mut b = [0u8; 16];
            b.copy_from_slice(&random[i * 16..i * 16 + 16]);
            match kind {
                "v4" => {
                    b[6] = (b[6] & 0x0f) | 0x40;
                    b[8] = (b[8] & 0x3f) | 0x80;
                }
                "v7" => {
                    b[..6].copy_from_slice(&now_ms.to_be_bytes()[2..]);
                    b[6] = (b[6] & 0x0f) | 0x70;
                    b[8] = (b[8] & 0x3f) | 0x80;
                }
                _ => b[..6].copy_from_slice(&now_ms.to_be_bytes()[2..]),
            }
            b
        })
        .collect();
    if kind != "v4" && kind != "ulid" && kind != "v7" {
        return Err(format!("unknown kind {kind}"));
    }
    if kind != "v4" {
        ids.sort(); // same millisecond: keep the batch in sort order
    }
    Ok(ids.iter().map(|b| if kind == "ulid" { ulid_encode(b) } else { hyphenated(b) }).collect())
}

#[wasm_bindgen]
pub fn inspect(input: &str) -> String {
    inspect_str(input).to_string()
}

#[wasm_bindgen]
pub fn generate(kind: &str, count: u32, random: &[u8], now_ms: f64) -> String {
    match generate_vec(kind, count as usize, random, now_ms as u64) {
        Ok(v) => json!({ "ok": true, "ids": v }).to_string(),
        Err(e) => json!({ "ok": false, "error": e }).to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const NOW: u64 = 1_700_000_000_000;

    fn rnd(n: usize) -> Vec<u8> {
        (0..n * 16).map(|i| (i * 37 + 11) as u8).collect()
    }

    #[test]
    fn v4_has_version_and_variant() {
        for id in generate_vec("v4", 20, &rnd(20), NOW).unwrap() {
            let r = inspect_str(&id);
            assert_eq!(r["version"], 4, "{id}");
            assert_eq!(r["variant"], "RFC 9562 (standard)");
        }
    }

    #[test]
    fn v7_embeds_time_and_sorts() {
        let ids = generate_vec("v7", 10, &rnd(10), NOW).unwrap();
        let mut sorted = ids.clone();
        sorted.sort();
        assert_eq!(ids, sorted);
        let r = inspect_str(&ids[0]);
        assert_eq!(r["version"], 7);
        assert_eq!(r["time"], "2023-11-14T22:13:20.000Z");
    }

    #[test]
    fn ulid_round_trip() {
        let ids = generate_vec("ulid", 5, &rnd(5), NOW).unwrap();
        let r = inspect_str(&ids[0]);
        assert_eq!(r["kind"], "ulid");
        assert_eq!(r["time"], "2023-11-14T22:13:20.000Z");
        assert_eq!(ids[0].len(), 26);
        // ULID → UUID → ULID
        assert_eq!(inspect_str(r["as_uuid"].as_str().unwrap())["as_ulid"], ids[0]);
    }

    #[test]
    fn known_examples() {
        // Example values from RFC 9562's appendix.
        let v1 = inspect_str("C232AB00-9414-11EC-B3C8-9F6BDECED846");
        assert_eq!(v1["version"], 1);
        assert_eq!(v1["time"], "2022-02-22T19:22:22.000Z");
        let v7 = inspect_str("017F22E2-79B0-7CC3-98C4-DC0C0C07398F");
        assert_eq!(v7["time"], "2022-02-22T19:22:22.000Z");
        let v6 = inspect_str("1EC9414C-232A-6B00-B3C8-9F6BDECED846");
        assert_eq!(v6["time"], "2022-02-22T19:22:22.000Z");
    }

    #[test]
    fn formats_accepted() {
        let a = inspect_str("{550e8400-e29b-41d4-a716-446655440000}");
        let b = inspect_str("urn:uuid:550e8400e29b41d4a716446655440000");
        assert_eq!(a["canonical"], b["canonical"]);
        assert_eq!(inspect_str("00000000-0000-0000-0000-000000000000")["version"], 0);
        assert_eq!(inspect_str("not-a-uuid")["ok"], false);
    }
}
