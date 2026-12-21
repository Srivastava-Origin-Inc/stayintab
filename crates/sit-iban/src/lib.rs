//! IBAN validation (ISO 13616 mod-97 check digits and per-country length) and synthetic test IBANs.
//!
//! A passing check means the IBAN is well formed. It never means the account exists.
//! Generated IBANs use random digits and are for test data only.

use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

/// Total IBAN length per country (public registry facts).
const LENGTHS: &[(&str, usize)] = &[
    ("AD", 24), ("AE", 23), ("AL", 28), ("AT", 20), ("AZ", 28), ("BA", 20), ("BE", 16), ("BG", 22),
    ("BH", 22), ("BR", 29), ("BY", 28), ("CH", 21), ("CR", 22), ("CY", 28), ("CZ", 24), ("DE", 22),
    ("DK", 18), ("DO", 28), ("EE", 20), ("EG", 29), ("ES", 24), ("FI", 18), ("FO", 18), ("FR", 27),
    ("GB", 22), ("GE", 22), ("GI", 23), ("GL", 18), ("GR", 27), ("GT", 28), ("HR", 21), ("HU", 28),
    ("IE", 22), ("IL", 23), ("IQ", 23), ("IS", 26), ("IT", 27), ("JO", 30), ("KW", 30), ("KZ", 20),
    ("LB", 28), ("LC", 32), ("LI", 21), ("LT", 20), ("LU", 20), ("LV", 21), ("MC", 27), ("MD", 24),
    ("ME", 22), ("MK", 19), ("MR", 27), ("MT", 31), ("MU", 30), ("NL", 18), ("NO", 15), ("PK", 24),
    ("PL", 28), ("PS", 29), ("PT", 25), ("QA", 29), ("RO", 24), ("RS", 22), ("SA", 24), ("SC", 31),
    ("SE", 24), ("SI", 19), ("SK", 24), ("SM", 27), ("ST", 25), ("SV", 28), ("TL", 23), ("TN", 24),
    ("TR", 26), ("UA", 29), ("VA", 22), ("VG", 24), ("XK", 20),
];

/// BBAN shapes for the test generator: n = digit, a = upper-case letter.
const TEST_SHAPES: &[(&str, &str)] = &[
    ("DE", "nnnnnnnnnnnnnnnnnn"),
    ("NL", "aaaannnnnnnnnn"),
    ("GB", "aaaannnnnnnnnnnnnn"),
    ("ES", "nnnnnnnnnnnnnnnnnnnn"),
    ("BE", "nnnnnnnnnnnn"),
    ("AT", "nnnnnnnnnnnnnnnn"),
    ("FI", "nnnnnnnnnnnnnn"),
    ("PL", "nnnnnnnnnnnnnnnnnnnnnnnn"),
];

pub fn expected_len(country: &str) -> Option<usize> {
    LENGTHS.iter().find(|(c, _)| *c == country).map(|(_, l)| *l)
}

/// Remainder of the rearranged IBAN (letters A=10..Z=35) modulo 97.
fn mod97(rearranged: &str) -> Option<u32> {
    let mut r: u32 = 0;
    for ch in rearranged.chars() {
        let v = ch.to_digit(36)?;
        r = if v < 10 { (r * 10 + v) % 97 } else { (r * 100 + v) % 97 };
    }
    Some(r)
}

fn clean(input: &str) -> String {
    input.chars().filter(|c| !c.is_whitespace() && *c != '-').collect::<String>().to_ascii_uppercase()
}

fn grouped(iban: &str) -> String {
    iban.as_bytes().chunks(4).map(|c| std::str::from_utf8(c).unwrap()).collect::<Vec<_>>().join(" ")
}

/// Check digits for a country + BBAN.
pub fn check_digits(country: &str, bban: &str) -> Option<String> {
    let r = mod97(&format!("{bban}{country}00"))?;
    Some(format!("{:02}", 98 - r))
}

pub fn validate_str(input: &str) -> Value {
    let iban = clean(input);
    let mut problems: Vec<String> = Vec::new();
    if iban.len() < 5 {
        return json!({ "ok": false, "iban": iban, "problems": ["too short to be an IBAN"] });
    }
    if !iban.chars().all(|c| c.is_ascii_alphanumeric()) {
        return json!({ "ok": false, "iban": iban, "problems": ["only letters A–Z and digits are allowed"] });
    }
    let country = &iban[..2];
    let digits = &iban[2..4];
    if !country.chars().all(|c| c.is_ascii_uppercase()) {
        problems.push("must start with a two-letter country code".into());
    }
    if !digits.chars().all(|c| c.is_ascii_digit()) {
        problems.push("characters 3–4 must be the check digits".into());
    }
    match expected_len(country) {
        Some(n) if n != iban.len() => {
            problems.push(format!("{country} IBANs have {n} characters; this has {}", iban.len()))
        }
        None => problems.push(format!("{country} is not in the IBAN country list")),
        _ => {}
    }
    let rearranged = format!("{}{}", &iban[4..], &iban[..4]);
    let remainder = mod97(&rearranged);
    let checksum_ok = remainder == Some(1);
    if remainder.is_some() && !checksum_ok {
        let expected = check_digits(country, &iban[4..]).unwrap_or_default();
        problems.push(format!("check digits do not match (expected {expected} for this account part)"));
    }
    json!({
        "ok": problems.is_empty(),
        "iban": iban,
        "grouped": grouped(&iban),
        "country": country,
        "check_digits": digits,
        "bban": &iban[4..],
        "checksum_ok": checksum_ok,
        "problems": problems,
    })
}

/// xorshift64* so results are reproducible from a seed supplied by the page.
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

pub fn test_ibans(country: &str, count: usize, seed: u64) -> Value {
    let Some((_, shape)) = TEST_SHAPES.iter().find(|(c, _)| *c == country) else {
        let list: Vec<&str> = TEST_SHAPES.iter().map(|(c, _)| *c).collect();
        return json!({ "ok": false, "error": format!("test IBANs are available for: {}", list.join(", ")) });
    };
    let mut rng = Rng(seed | 1);
    let mut out = Vec::new();
    for _ in 0..count.clamp(1, 50) {
        let bban: String = shape
            .chars()
            .map(|k| match k {
                'a' => (b'A' + (rng.next() % 26) as u8) as char,
                _ => (b'0' + (rng.next() % 10) as u8) as char,
            })
            .collect();
        let iban = format!("{country}{}{bban}", check_digits(country, &bban).unwrap());
        out.push(json!({ "iban": iban, "grouped": grouped(&iban) }));
    }
    json!({ "ok": true, "country": country, "ibans": out,
            "note": "Synthetic. Valid check digits, random account part. Not real accounts." })
}

#[wasm_bindgen]
pub fn validate(input: &str) -> String {
    validate_str(input).to_string()
}

#[wasm_bindgen]
pub fn generate(country: &str, count: u32, seed: f64) -> String {
    test_ibans(&country.to_ascii_uppercase(), count as usize, seed.to_bits()).to_string()
}

#[wasm_bindgen]
pub fn test_countries() -> String {
    serde_json::to_string(&TEST_SHAPES.iter().map(|(c, _)| *c).collect::<Vec<_>>()).unwrap()
}

#[cfg(test)]
mod tests {
    use super::*;

    // Example IBANs widely published in the IBAN standard's documentation.
    #[test]
    fn valid_examples() {
        for s in ["GB82 WEST 1234 5698 7654 32", "DE89 3704 0044 0532 0130 00", "NL91ABNA0417164300", "be71 0961 2345 6769"] {
            let r = validate_str(s);
            assert_eq!(r["ok"], true, "{s}: {r}");
        }
    }

    #[test]
    fn bad_check_digits() {
        let r = validate_str("GB83WEST12345698765432");
        assert_eq!(r["ok"], false);
        assert_eq!(r["checksum_ok"], false);
        assert!(r["problems"][0].as_str().unwrap().contains("expected 82"));
    }

    #[test]
    fn wrong_length() {
        let r = validate_str("DE8937040044053201300");
        assert_eq!(r["ok"], false);
        assert!(r["problems"].to_string().contains("22 characters"));
    }

    #[test]
    fn generated_ibans_validate() {
        for (c, _) in TEST_SHAPES {
            let g = test_ibans(c, 10, 42);
            for i in g["ibans"].as_array().unwrap() {
                assert_eq!(validate_str(i["iban"].as_str().unwrap())["ok"], true, "{i}");
            }
        }
    }

    #[test]
    fn same_seed_same_output() {
        assert_eq!(test_ibans("DE", 3, 7), test_ibans("DE", 3, 7));
    }
}
