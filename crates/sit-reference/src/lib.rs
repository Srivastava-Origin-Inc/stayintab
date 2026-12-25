//! Payment references checked with ISO 7064 mod 97-10, the same arithmetic as the IBAN.
//!
//! RF creditor reference (ISO 11649): "RF", two check digits, then up to 21 letters and digits
//! chosen by the creditor (25 characters at most). Valid when the reference with its first four
//! characters moved to the end, letters as numbers (A = 10 … Z = 35), leaves 1 when divided by 97.
//!
//! SEPA creditor identifier (EPC262-08): a country code, two check digits, a 3-character creditor
//! business code that the check ignores (often ZZZ), then the national identifier (35 characters
//! at most). Valid when national identifier + country + check digits, as numbers, leave 1 mod 97.

use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

/// Remainder mod 97 of a string of letters and digits, letters counted as 10–35.
fn mod97(s: &str) -> u32 {
    let mut r: u32 = 0;
    for c in s.chars() {
        let v = c.to_digit(36).expect("letters and digits only");
        r = if v >= 10 { (r * 100 + v) % 97 } else { (r * 10 + v) % 97 };
    }
    r
}

fn clean(input: &str) -> String {
    input.chars().filter(|c| !c.is_whitespace()).collect::<String>().to_ascii_uppercase()
}

fn bad_char(s: &str) -> Option<char> {
    s.chars().find(|c| !c.is_ascii_alphanumeric())
}

/// Groups of four, as references are printed: RF18 5390 0754 7034.
fn grouped(s: &str) -> String {
    s.as_bytes().chunks(4).map(|c| std::str::from_utf8(c).unwrap()).collect::<Vec<_>>().join(" ")
}

fn fail(problem: String) -> Value {
    json!({ "ok": false, "problems": [problem] })
}

pub fn rf_check_str(input: &str) -> Value {
    let s = clean(input);
    if s.is_empty() {
        return fail("enter a reference starting with RF, such as RF18 5390 0754 7034".into());
    }
    if let Some(c) = bad_char(&s) {
        return fail(format!("“{c}” is not allowed: an RF reference holds only letters A–Z and digits"));
    }
    if !s.starts_with("RF") {
        return fail("an RF creditor reference starts with the letters RF; to make one from your own reference, use Create".into());
    }
    if s.len() < 5 {
        return fail("too short: RF, two check digits, then the reference itself".into());
    }
    if s.len() > 25 {
        return fail(format!("an RF reference has at most 25 characters (21 after RF and the check digits); this has {}", s.len()));
    }
    let digits = &s[2..4];
    if !digits.chars().all(|c| c.is_ascii_digit()) {
        return fail("characters 3 and 4 must be the two check digits".into());
    }
    let body = &s[4..];
    let expected = 98 - mod97(&format!("{body}RF00"));
    let ok = mod97(&format!("{body}RF{digits}")) == 1;
    let mut problems = vec![];
    if !ok {
        problems.push(format!("the check digits should be {expected:02}, not {digits}: a character was probably mistyped or two were swapped"));
    }
    json!({
        "ok": ok,
        "reference": s,
        "formatted": grouped(&s),
        "body": body,
        "check_digits": digits,
        "expected_check_digits": format!("{expected:02}"),
        "problems": problems,
    })
}

pub fn rf_create_str(input: &str) -> Value {
    let mut body = clean(input);
    // Already a complete, valid RF reference: keep it rather than wrap it in another.
    if body.starts_with("RF") && rf_check_str(&body)["ok"] == true {
        body = body[4..].to_string();
    }
    if body.is_empty() {
        return fail("enter your own reference, such as an invoice or customer number".into());
    }
    if let Some(c) = bad_char(&body) {
        return fail(format!("“{c}” cannot go in an RF reference: use letters A–Z and digits only"));
    }
    if body.len() > 21 {
        return fail(format!("the reference can have at most 21 characters; this has {}", body.len()));
    }
    let cd = 98 - mod97(&format!("{body}RF00"));
    let rf = format!("RF{cd:02}{body}");
    json!({ "ok": true, "reference": rf, "formatted": grouped(&rf), "body": body, "check_digits": format!("{cd:02}") })
}

/// ISO 3166-1 alpha-2 codes (the same list as the BIC check).
const COUNTRIES: &str = "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ \
BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ \
CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ \
DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR \
GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY \
HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP \
KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY \
MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ \
NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA \
RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ \
TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ \
VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW XK";

pub fn sepa_ci_str(input: &str) -> Value {
    let s = clean(input);
    if s.is_empty() {
        return fail("enter a creditor identifier, such as DE98ZZZ09999999999".into());
    }
    if let Some(c) = bad_char(&s) {
        return fail(format!("“{c}” is not allowed: a creditor identifier holds only letters A–Z and digits"));
    }
    if s.len() < 8 {
        return fail("too short: country (2 letters), check digits (2), business code (3), then the national identifier".into());
    }
    if s.len() > 35 {
        return fail(format!("a creditor identifier has at most 35 characters; this has {}", s.len()));
    }
    let (country, digits, business, national) = (&s[..2], &s[2..4], &s[4..7], &s[7..]);
    let mut problems: Vec<String> = vec![];
    let mut notes: Vec<String> = vec![];
    if !country.chars().all(|c| c.is_ascii_uppercase()) {
        return fail("it must start with a two-letter country code, such as DE or FR".into());
    }
    if !COUNTRIES.split(' ').any(|c| c == country) {
        problems.push(format!("{country} is not an ISO 3166 country code"));
    }
    if !digits.chars().all(|c| c.is_ascii_digit()) {
        return fail("characters 3 and 4 must be the two check digits".into());
    }
    let expected = 98 - mod97(&format!("{national}{country}00"));
    let ok_digits = mod97(&format!("{national}{country}{digits}")) == 1;
    if !ok_digits {
        problems.push(format!("the check digits should be {expected:02}, not {digits}: a character of the national identifier was probably mistyped"));
    }
    if business == "ZZZ" {
        notes.push("business code ZZZ is the usual default when the creditor has no separate business lines".into());
    } else {
        notes.push(format!("business code {business} is set by the creditor and is not part of the check, so it cannot be verified here"));
    }
    json!({
        "ok": problems.is_empty(),
        "identifier": s,
        "country": country,
        "check_digits": digits,
        "expected_check_digits": format!("{expected:02}"),
        "business_code": business,
        "national_id": national,
        "problems": problems,
        "notes": notes,
    })
}

#[wasm_bindgen]
pub fn rf_check(input: &str) -> String {
    rf_check_str(input).to_string()
}

#[wasm_bindgen]
pub fn rf_create(input: &str) -> String {
    rf_create_str(input).to_string()
}

#[wasm_bindgen]
pub fn sepa_ci(input: &str) -> String {
    sepa_ci_str(input).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    // The example in ISO 11649 and in most bank documentation.
    #[test]
    fn rf_standard_example() {
        let r = rf_check_str("RF18 5390 0754 7034");
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(r["body"], "539007547034");
        let r = rf_check_str("rf18000000000539007547034");
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(r["formatted"], "RF18 0000 0000 0539 0075 4703 4");
    }

    #[test]
    fn rf_create_round_trips() {
        let r = rf_create_str("5390 0754 7034");
        assert_eq!(r["reference"], "RF18539007547034");
        assert_eq!(r["formatted"], "RF18 5390 0754 7034");
        for body in ["INV2026001", "A", "12", "ZZZZZZZZZZZZZZZZZZZZZ", "000000000000000000001"] {
            let made = rf_create_str(body);
            assert_eq!(rf_check_str(made["reference"].as_str().unwrap())["ok"], true, "{body}: {made}");
        }
        // A complete RF reference given to Create is kept as it is.
        assert_eq!(rf_create_str("RF18 5390 0754 7034")["reference"], "RF18539007547034");
    }

    // The page says leading zeros do not change the check digits.
    #[test]
    fn rf_leading_zeros_keep_the_check_digits() {
        assert_eq!(rf_create_str("42")["check_digits"], rf_create_str("0042")["check_digits"]);
        assert_ne!(rf_create_str("42")["reference"], rf_create_str("0042")["reference"]);
    }

    #[test]
    fn rf_mistakes_are_caught() {
        let r = rf_check_str("RF18 5390 0754 7043"); // last two swapped
        assert_eq!(r["ok"], false);
        assert!(r["problems"].to_string().contains("should be"), "{r}");
        assert!(rf_check_str("RX18 5390")["problems"].to_string().contains("starts with the letters RF"));
        assert!(rf_check_str("RF1A5390")["problems"].to_string().contains("check digits"));
        assert!(rf_check_str("RF18-5390")["problems"].to_string().contains("“-”"));
        assert!(rf_check_str("RF18 1234 5678 9012 3456 789012")["problems"].to_string().contains("at most 25"));
        assert!(rf_create_str("1234567890123456789012")["problems"].to_string().contains("at most 21"));
        assert!(rf_create_str("INV-1")["problems"].to_string().contains("“-”"));
    }

    #[test]
    fn rf_every_single_character_change_is_caught() {
        let good = "RF18539007547034";
        for i in 4..good.len() {
            for d in '0'..='9' {
                let mut s: Vec<char> = good.chars().collect();
                if s[i] == d { continue; }
                s[i] = d;
                let s: String = s.into_iter().collect();
                assert_eq!(rf_check_str(&s)["ok"], false, "{s}");
            }
        }
    }

    // DE98ZZZ09999999999 is the Deutsche Bundesbank's published test identifier.
    #[test]
    fn sepa_ci_test_identifier() {
        let r = sepa_ci_str("DE98 ZZZ 09999999999");
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(r["country"], "DE");
        assert_eq!(r["business_code"], "ZZZ");
        assert_eq!(r["national_id"], "09999999999");
        // The business code is outside the check: changing it keeps the identifier valid.
        assert_eq!(sepa_ci_str("DE98ABC09999999999")["ok"], true);
    }

    #[test]
    fn sepa_ci_mistakes_are_caught() {
        let r = sepa_ci_str("DE98ZZZ09999999998");
        assert_eq!(r["ok"], false);
        assert!(r["problems"].to_string().contains("should be"));
        assert!(sepa_ci_str("QQ98ZZZ09999999999")["problems"].to_string().contains("not an ISO 3166"));
        assert!(sepa_ci_str("DE9XZZZ0999")["problems"].to_string().contains("check digits"));
        assert!(sepa_ci_str("DE98ZZ")["problems"].to_string().contains("too short"));
        assert!(sepa_ci_str("12345678")["problems"].to_string().contains("country code"));
    }
}
