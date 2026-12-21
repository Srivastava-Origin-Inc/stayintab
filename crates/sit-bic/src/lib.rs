//! BIC (Business Identifier Code, often called a SWIFT code) format check, ISO 9362.
//!
//! Format rules only: 4-character party prefix, 2-letter ISO 3166 country code, 2-character
//! location code, optional 3-character branch code. No BIC directory is used, so the tool cannot
//! say whether a code is assigned or which institution holds it.

use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

/// ISO 3166-1 alpha-2 codes, plus XK (Kosovo), which is used in BICs.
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

fn country_ok(c: &str) -> bool {
    COUNTRIES.split(' ').any(|x| x == c)
}

pub fn validate_str(input: &str) -> Value {
    let bic: String = input.chars().filter(|c| !c.is_whitespace()).collect::<String>().to_ascii_uppercase();
    let mut problems: Vec<String> = vec![];
    let mut notes: Vec<String> = vec![];
    if !bic.chars().all(|c| c.is_ascii_alphanumeric()) {
        return json!({ "ok": false, "bic": bic, "problems": ["only letters A–Z and digits are allowed"] });
    }
    if bic.len() != 8 && bic.len() != 11 {
        return json!({ "ok": false, "bic": bic, "problems": [format!("a BIC has 8 or 11 characters; this has {}", bic.len())] });
    }
    let (party, country, location) = (&bic[0..4], &bic[4..6], &bic[6..8]);
    let branch = bic.get(8..11);
    if !party.chars().all(|c| c.is_ascii_uppercase()) {
        notes.push("the party prefix contains digits; codes issued before 2014 use letters only, so check it was copied correctly".into());
    }
    if !country.chars().all(|c| c.is_ascii_uppercase()) {
        problems.push("characters 5–6 must be a two-letter country code".into());
    } else if !country_ok(country) {
        problems.push(format!("{country} is not an ISO 3166 country code"));
    }
    match location.as_bytes()[1] {
        b'0' => notes.push("location code ends in 0: this is a test and training BIC, not used for live payments".into()),
        b'1' => notes.push("location code ends in 1: a passive participant, not directly connected to the network".into()),
        b'2' => notes.push("location code ends in 2: the receiver pays for incoming messages (reverse billing)".into()),
        _ => {}
    }
    match branch {
        Some("XXX") => notes.push("branch XXX means the primary office; the same institution as the 8-character form".into()),
        Some(b) if b.starts_with('X') => problems.push("branch codes starting with X are reserved, except XXX".into()),
        _ => {}
    }
    json!({
        "ok": problems.is_empty(),
        "bic": bic,
        "party_prefix": party,
        "country": country,
        "location": location,
        "branch": branch,
        "bic8": &bic[..8],
        "bic11": format!("{}{}", &bic[..8], branch.unwrap_or("XXX")),
        "problems": problems,
        "notes": notes,
    })
}

#[wasm_bindgen]
pub fn validate(input: &str) -> String {
    validate_str(input).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn country_list_size() {
        assert_eq!(COUNTRIES.split(' ').count(), 250); // 249 ISO codes + XK
    }

    // Invented codes in valid format.
    #[test]
    fn eight_and_eleven() {
        let r = validate_str("testca2t");
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(r["bic11"], "TESTCA2TXXX");
        let r = validate_str("TEST CA2T 123");
        assert_eq!(r["branch"], "123");
        assert_eq!(r["bic8"], "TESTCA2T");
    }

    #[test]
    fn bad_country_and_length() {
        assert!(validate_str("TESTQQ2T")["problems"].to_string().contains("not an ISO 3166"));
        assert!(validate_str("TESTCA2")["problems"].to_string().contains("8 or 11"));
        assert_eq!(validate_str("TEST-CA2T")["ok"], false);
    }

    #[test]
    fn location_flags() {
        assert!(validate_str("DEMOGB20")["notes"].to_string().contains("test and training"));
        assert!(validate_str("DEMOGB21")["notes"].to_string().contains("passive"));
    }

    #[test]
    fn reserved_branch() {
        assert_eq!(validate_str("DEMOGB2LXAB")["ok"], false);
        assert_eq!(validate_str("DEMOGB2LXXX")["ok"], true);
    }
}
