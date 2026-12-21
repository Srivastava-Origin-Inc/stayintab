//! Luhn (mod 10) check, check-digit calculation and synthetic test numbers.
//!
//! Luhn is used by payment cards, Canadian Social Insurance Numbers, IMEIs and more.
//! The generator deliberately refuses prefixes that start with 2–6 (payment card ranges):
//! for card testing, use the test numbers your payment processor publishes.

use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

fn digits(input: &str) -> Option<Vec<u32>> {
    let d: Vec<u32> = input
        .chars()
        .filter(|c| !c.is_whitespace() && *c != '-')
        .map(|c| c.to_digit(10))
        .collect::<Option<_>>()?;
    if d.is_empty() { None } else { Some(d) }
}

fn sum(ds: &[u32], doubled_first: bool) -> u32 {
    // Walk from the right; `doubled_first` says whether the rightmost digit is doubled.
    ds.iter().rev().enumerate().map(|(i, &d)| {
        if (i % 2 == 0) == doubled_first {
            let x = d * 2;
            if x > 9 { x - 9 } else { x }
        } else {
            d
        }
    }).sum()
}

pub fn is_valid(input: &str) -> Option<bool> {
    let d = digits(input)?;
    Some(d.len() > 1 && sum(&d, false) % 10 == 0)
}

pub fn check_digit(payload: &str) -> Option<u32> {
    let d = digits(payload)?;
    Some((10 - sum(&d, true) % 10) % 10)
}

/// ISO/IEC 7812 major industry identifier of the first digit.
fn industry(first: u32) -> &'static str {
    match first {
        0 => "ISO/TC 68 and other industry assignments",
        1 | 2 => "airlines and other",
        3 => "travel and entertainment",
        4 | 5 => "banking and financial",
        6 => "merchandising and banking",
        7 => "petroleum and other",
        8 => "healthcare, telecom and other",
        _ => "national assignment",
    }
}

pub fn check_str(input: &str) -> Value {
    let Some(d) = digits(input) else {
        return json!({ "ok": false, "error": "enter digits only (spaces and dashes are ignored)" });
    };
    let valid = d.len() > 1 && sum(&d, false) % 10 == 0;
    let payload: String = d[..d.len() - 1].iter().map(|x| char::from_digit(*x, 10).unwrap()).collect();
    let expected = check_digit(&payload).unwrap_or(0);
    let mut hint = None;
    if d.len() == 9 {
        hint = Some("9 digits: same length as a Canadian SIN, which also uses Luhn");
    } else if d.len() == 15 {
        hint = Some("15 digits: same length as an IMEI, which also uses Luhn");
    }
    json!({
        "ok": true,
        "valid": valid,
        "length": d.len(),
        "check_digit": d[d.len() - 1],
        "expected_check_digit": expected,
        "industry": industry(d[0]),
        "hint": hint,
    })
}

struct Rng(u64);
impl Rng {
    fn next(&mut self) -> u64 {
        let mut x = self.0;
        x ^= x >> 12;
        x ^= x << 25;
        x ^= x >> 27;
        self.0 = x;
        x.wrapping_mul(0x2545_F491_4F6C_DD1D)
    }
}

pub fn generate_with(prefix: &str, length: usize, count: usize, seed: u64) -> Value {
    let prefix: String = prefix.chars().filter(|c| c.is_ascii_digit()).collect();
    if matches!(prefix.chars().next(), Some('2'..='6')) {
        return json!({ "ok": false, "error": "prefixes starting 2–6 are payment card ranges; use your processor's published test card numbers instead" });
    }
    if !(2..=32).contains(&length) || prefix.len() >= length {
        return json!({ "ok": false, "error": "length must be 2–32 and longer than the prefix" });
    }
    let mut rng = Rng(seed | 1);
    let mut out = Vec::new();
    for _ in 0..count.clamp(1, 100) {
        let mut body = prefix.clone();
        while body.len() < length - 1 {
            body.push(char::from_digit((rng.next() % 10) as u32, 10).unwrap());
        }
        let cd = check_digit(&body).unwrap();
        out.push(format!("{body}{cd}"));
    }
    json!({ "ok": true, "numbers": out, "note": "Synthetic test numbers with a valid Luhn digit." })
}

#[wasm_bindgen]
pub fn check(input: &str) -> String {
    check_str(input).to_string()
}

#[wasm_bindgen]
pub fn generate(prefix: &str, length: u32, count: u32, seed: f64) -> String {
    generate_with(prefix, length as usize, count as usize, seed.to_bits()).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classic_example() {
        // The textbook example from the algorithm's description.
        assert_eq!(is_valid("79927398713"), Some(true));
        assert_eq!(is_valid("79927398710"), Some(false));
        assert_eq!(check_digit("7992739871"), Some(3));
    }

    #[test]
    fn spaces_and_dashes_ignored() {
        assert_eq!(is_valid("7992-7398 713"), Some(true));
        assert_eq!(is_valid("12a"), None);
    }

    #[test]
    fn reports_expected_digit() {
        let r = check_str("79927398710");
        assert_eq!(r["valid"], false);
        assert_eq!(r["expected_check_digit"], 3);
    }

    #[test]
    fn generator_refuses_card_ranges() {
        assert_eq!(generate_with("4", 16, 1, 1)["ok"], false);
        assert_eq!(generate_with("51", 16, 1, 1)["ok"], false);
    }

    #[test]
    fn generated_numbers_validate() {
        let g = generate_with("99", 16, 20, 9);
        for n in g["numbers"].as_array().unwrap() {
            let s = n.as_str().unwrap();
            assert!(s.starts_with("99") && s.len() == 16);
            assert_eq!(is_valid(s), Some(true));
        }
    }
}
