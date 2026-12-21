//! Barcodes for the barcode generator: EAN-13, EAN-8, UPC-A, Code 128 and Code 39.
//!
//! The bar patterns come from the barcoders crate. This module checks the input, works out or
//! verifies check digits, picks the most compact Code 128 character set, and says where the
//! longer guard bars and the human-readable digits go, so the page can draw SVG and PNG alike.

use barcoders::sym::{code128::Code128, code39::Code39, ean13::EAN13, ean8::EAN8};
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

/// GS1 check digit (EAN, UPC): weights 3 and 1 from the right.
pub fn gs1_check(digits: &[u8]) -> u8 {
    let s: u32 = digits.iter().rev().enumerate().map(|(i, &d)| d as u32 * if i % 2 == 0 { 3 } else { 1 }).sum();
    ((10 - s % 10) % 10) as u8
}

fn digits(s: &str) -> Option<Vec<u8>> {
    s.chars().filter(|c| !c.is_whitespace() && *c != '-').map(|c| c.to_digit(10).map(|d| d as u8)).collect()
}

/// Bars as "1"/"0" modules, the full text, and where guard bars run (module ranges).
pub fn encode_json(kind: &str, data: &str) -> Value {
    let fail = |e: String| json!({ "ok": false, "error": e });
    let s = |v: &[u8]| v.iter().map(|d| char::from(b'0' + d)).collect::<String>();
    let bars = |v: Vec<u8>| v.iter().map(|b| if *b == 1 { '1' } else { '0' }).collect::<String>();
    match kind {
        "ean13" | "upca" => {
            let (want, name) = if kind == "ean13" { (12, "EAN-13") } else { (11, "UPC-A") };
            let Some(d) = digits(data) else { return fail(format!("{} uses digits only.", name)) };
            if d.len() != want && d.len() != want + 1 {
                return fail(format!("{} needs {} digits (the check digit is added for you) or {} with the check digit; you typed {}.", name, want, want + 1, d.len()));
            }
            let check = gs1_check(&d[..want]);
            let mut given_note = Value::Null;
            if d.len() == want + 1 && d[want] != check {
                return fail(format!("The check digit should be {}, not {}. Type the first {} digits and it is worked out for you.", check, d[want], want));
            }
            if d.len() == want {
                given_note = json!(format!("Check digit {} added.", check));
            }
            let mut full = d[..want].to_vec();
            full.push(check);
            let ean: Vec<u8> = if kind == "upca" { std::iter::once(0).chain(full.iter().copied()).collect() } else { full.clone() };
            match EAN13::new(s(&ean)) {
                Ok(b) => {
                    let guards = if kind == "upca" { vec![[0, 10], [45, 50], [85, 95]] } else { vec![[0, 3], [45, 50], [92, 95]] };
                    json!({ "ok": true, "kind": kind, "modules": bars(b.encode()), "text": s(&full), "layout": kind, "guards": guards, "quiet": [11, 7], "note": given_note })
                }
                Err(e) => fail(format!("Could not encode: {:?}", e)),
            }
        }
        "ean8" => {
            let Some(d) = digits(data) else { return fail("EAN-8 uses digits only.".into()) };
            if d.len() != 7 && d.len() != 8 {
                return fail(format!("EAN-8 needs 7 digits (the check digit is added for you) or 8 with it; you typed {}.", d.len()));
            }
            let check = gs1_check(&d[..7]);
            if d.len() == 8 && d[7] != check {
                return fail(format!("The check digit should be {}, not {}.", check, d[7]));
            }
            let mut full = d[..7].to_vec();
            full.push(check);
            match EAN8::new(s(&full)) {
                Ok(b) => json!({ "ok": true, "kind": kind, "modules": bars(b.encode()), "text": s(&full), "layout": "ean8", "guards": [[0, 3], [31, 36], [64, 67]], "quiet": [7, 7],
                    "note": if d.len() == 7 { json!(format!("Check digit {} added.", check)) } else { Value::Null } }),
                Err(e) => fail(format!("Could not encode: {:?}", e)),
            }
        }
        "code128" => {
            if data.is_empty() {
                return fail("Type the text to encode.".into());
            }
            if let Some(c) = data.chars().find(|c| !(' '..='~').contains(c)) {
                return fail(format!("Code 128 here takes plain ASCII letters, digits and symbols; “{}” is not one of them.", c));
            }
            if data.chars().count() > 80 {
                return fail("Keep Code 128 to 80 characters so scanners can read it.".into());
            }
            // Set C packs two digits per symbol: use it for long, even runs of digits.
            let all_digits = data.chars().all(|c| c.is_ascii_digit());
            let input = if all_digits && data.len() % 2 == 0 && data.len() >= 4 { format!("Ć{}", data) } else { format!("Ɓ{}", data) };
            match Code128::new(&input) {
                Ok(b) => json!({ "ok": true, "kind": kind, "modules": bars(b.encode()), "text": data, "layout": "linear", "guards": [], "quiet": [10, 10] }),
                Err(e) => fail(format!("Could not encode: {:?}", e)),
            }
        }
        "code39" => {
            let up = data.to_uppercase();
            if up.is_empty() {
                return fail("Type the text to encode.".into());
            }
            if let Some(c) = up.chars().find(|c| !(c.is_ascii_digit() || c.is_ascii_uppercase() || " -.$/+%".contains(*c))) {
                return fail(format!("Code 39 takes A–Z, 0–9, space and - . $ / + %; “{}” is not one of them.", c));
            }
            match Code39::new(&up) {
                Ok(b) => json!({ "ok": true, "kind": kind, "modules": bars(b.encode()), "text": format!("*{}*", up), "layout": "linear", "guards": [], "quiet": [10, 10] }),
                Err(e) => fail(format!("Could not encode: {:?}", e)),
            }
        }
        k => fail(format!("Unknown barcode type: {}", k)),
    }
}

#[wasm_bindgen]
pub fn encode(kind: &str, data: &str) -> String {
    encode_json(kind, data).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn check_digits() {
        // Well-known examples: EAN-13 400638133393(1), UPC-A 03600029145(2), EAN-8 9638507(4).
        assert_eq!(gs1_check(&[4, 0, 0, 6, 3, 8, 1, 3, 3, 3, 9, 3]), 1);
        assert_eq!(gs1_check(&[0, 3, 6, 0, 0, 0, 2, 9, 1, 4, 5]), 2);
        assert_eq!(gs1_check(&[9, 6, 3, 8, 5, 0, 7]), 4);
    }

    #[test]
    fn ean_and_upc() {
        let v = encode_json("ean13", "400638133393");
        assert_eq!(v["ok"], true, "{}", v);
        assert_eq!(v["text"], "4006381333931");
        assert_eq!(v["modules"].as_str().unwrap().len(), 95);
        assert!(v["modules"].as_str().unwrap().starts_with("101"));
        assert_eq!(encode_json("ean13", "4006381333931")["ok"], true);
        let bad = encode_json("ean13", "4006381333930");
        assert!(bad["error"].as_str().unwrap().contains("should be 1"), "{}", bad);
        assert_eq!(encode_json("ean13", "12345")["ok"], false);
        let u = encode_json("upca", "03600029145");
        assert_eq!(u["text"], "036000291452");
        assert_eq!(u["modules"].as_str().unwrap().len(), 95);
        let e8 = encode_json("ean8", "9638507");
        assert_eq!(e8["text"], "96385074");
        assert_eq!(e8["modules"].as_str().unwrap().len(), 67);
    }

    #[test]
    fn code128_and_code39() {
        let v = encode_json("code128", "SIT-2026/A1");
        assert_eq!(v["ok"], true, "{}", v);
        let m = v["modules"].as_str().unwrap();
        assert!(m.starts_with("11010010000"), "start B");
        assert!(m.ends_with("1100011101011"), "stop");
        let digits_c = encode_json("code128", "12345678")["modules"].as_str().unwrap().len();
        let digits_b = encode_json("code128", "1234567")["modules"].as_str().unwrap().len();
        assert!(digits_c < digits_b, "set C is more compact for even digit runs");
        assert_eq!(encode_json("code128", "café")["ok"], false);
        let c39 = encode_json("code39", "abc-12");
        assert_eq!(c39["text"], "*ABC-12*");
        assert_eq!(encode_json("code39", "a_b")["ok"], false);
    }
}
