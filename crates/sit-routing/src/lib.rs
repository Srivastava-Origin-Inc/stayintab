//! Bank routing numbers.
//!
//! Canada: a 5-digit branch transit number and a 3-digit institution number. Cheques print them
//! as transit then institution (12345-003, the MICR form); electronic payments (EFT, Payments
//! Canada's AFT/ACSS formats) use nine digits: a leading 0, the institution, then the transit
//! (000312345). Canadian routing numbers have no check digit, so only the format can be checked.
//!
//! United States: an ABA routing transit number, nine digits whose weighted sum (3, 7, 1
//! repeating) is a multiple of 10. The first two digits say what kind of number it is.
//!
//! No bank directory is used. The few Canadian institution names below are major institutions
//! whose numbers are long established; any other number is shown without a name.

use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

/// Well-known Canadian institution numbers. Deliberately short: a wrong name is worse than none.
const INSTITUTIONS: &[(&str, &str)] = &[
    ("001", "Bank of Montreal (BMO)"),
    ("002", "Bank of Nova Scotia (Scotiabank)"),
    ("003", "Royal Bank of Canada (RBC)"),
    ("004", "Toronto-Dominion Bank (TD)"),
    ("006", "National Bank of Canada"),
    ("010", "Canadian Imperial Bank of Commerce (CIBC)"),
    ("016", "HSBC Bank Canada (its clients moved to RBC in 2024)"),
    ("039", "Laurentian Bank of Canada"),
    ("177", "Bank of Canada"),
    ("219", "ATB Financial"),
    ("540", "Manulife Bank of Canada"),
    ("614", "Tangerine Bank"),
    ("815", "Desjardins (Fédération des caisses Desjardins du Québec)"),
];

pub fn institution_name(n: &str) -> Option<&'static str> {
    INSTITUTIONS.iter().find(|(k, _)| *k == n).map(|(_, v)| *v)
}

/// The groups of digits in the input, and whether anything but digits, spaces, dashes and dots
/// (or the MICR transit symbols people paste from cheque fonts) appeared.
fn groups(input: &str) -> Result<Vec<String>, String> {
    let mut out: Vec<String> = vec![];
    let mut cur = String::new();
    for c in input.chars() {
        if c.is_ascii_digit() {
            cur.push(c);
        } else if c.is_whitespace() || matches!(c, '-' | '–' | '.' | '/' | '⑆' | '⑇' | '⑈' | '⑉') {
            if !cur.is_empty() {
                out.push(std::mem::take(&mut cur));
            }
        } else {
            return Err(format!("“{c}” is not part of a routing number: use digits only"));
        }
    }
    if !cur.is_empty() {
        out.push(cur);
    }
    Ok(out)
}

fn ca_result(transit: &str, institution: &str, read_as: &str, notes: Vec<String>) -> Value {
    let name = institution_name(institution);
    let mut notes = notes;
    if name.is_none() {
        notes.push(format!("institution {institution} is not in this tool’s short list of major institutions, so no name is shown; that does not mean it is wrong"));
    }
    json!({
        "ok": true,
        "transit": transit,
        "institution": institution,
        "institution_name": name,
        "micr": format!("{transit}-{institution}"),
        "eft": format!("0{institution}{transit}"),
        "read_as": read_as,
        "problems": [],
        "notes": notes,
    })
}

fn ca_bad(problem: String) -> Value {
    json!({ "ok": false, "problems": [problem], "notes": [] })
}

/// Read a Canadian routing number in any of the forms people write it.
pub fn canada_str(input: &str) -> Value {
    let g = match groups(input) {
        Ok(g) => g,
        Err(e) => return ca_bad(e),
    };
    let digits: String = g.concat();
    if digits.is_empty() {
        return ca_bad("enter a transit and institution number, such as 12345-003, or the 9-digit electronic form 000312345".into());
    }
    let mut notes = vec![];
    // Two groups: the order tells which is which (transit has 5 digits, institution 3).
    if g.len() == 2 {
        let (a, b) = (&g[0], &g[1]);
        return match (a.len(), b.len()) {
            (5, 3) => ca_result(a, b, "transit, then institution (as printed on cheques)", notes),
            (3, 5) => ca_result(b, a, "institution, then transit", notes),
            (4, 5) if a.starts_with('0') => ca_result(b, &a[1..], "electronic form, 0 + institution + transit", notes),
            _ => ca_bad(format!("expected a 5-digit transit and a 3-digit institution number; got {} and {} digits", a.len(), b.len())),
        };
    }
    if g.len() > 2 {
        return ca_bad("too many groups of digits: enter one routing number".into());
    }
    match digits.len() {
        8 => {
            notes.push("8 digits read as transit (5) then institution (3), the order printed on cheques".into());
            ca_result(&digits[..5], &digits[5..], "transit, then institution (as printed on cheques)", notes)
        }
        9 if digits.starts_with('0') => {
            if aba_sum_ok(&digits) {
                notes.push("these nine digits also pass the US ABA routing number check; if it came from a US bank, use the ABA routing number checker".into());
            }
            ca_result(&digits[4..], &digits[1..4], "electronic form, 0 + institution + transit", notes)
        }
        9 => ca_bad(format!(
            "the 9-digit electronic form starts with 0 (0 + institution + transit); this starts with {}. A 9-digit number that does not start with 0 may be a US ABA routing number",
            &digits[..1]
        )),
        5 => ca_bad("that is a transit number on its own; add the 3-digit institution number".into()),
        3 => ca_bad("that is an institution number on its own; add the 5-digit transit (branch) number".into()),
        n => ca_bad(format!("a Canadian routing number has 8 digits (transit 5 + institution 3), or 9 in the electronic form; this has {n}")),
    }
}

const ABA_WEIGHTS: [u32; 9] = [3, 7, 1, 3, 7, 1, 3, 7, 1];

fn aba_sum_ok(d: &str) -> bool {
    d.len() == 9 && d.bytes().zip(ABA_WEIGHTS).map(|(b, w)| (b - b'0') as u32 * w).sum::<u32>() % 10 == 0
}

const FED_DISTRICTS: [&str; 12] = [
    "Boston", "New York", "Philadelphia", "Cleveland", "Richmond", "Atlanta",
    "Chicago", "St. Louis", "Minneapolis", "Kansas City", "Dallas", "San Francisco",
];

/// What the first two digits of an ABA routing number say.
fn aba_prefix(p: u32) -> Result<String, String> {
    let district = |n: u32| format!("Federal Reserve district {n} ({})", FED_DISTRICTS[(n - 1) as usize]);
    match p {
        0 => Ok("00: United States Government".into()),
        1..=12 => Ok(format!("{p:02}: a bank, {}", district(p))),
        21..=32 => Ok(format!("{p:02}: a thrift institution (savings bank, credit union), {}", district(p - 20))),
        61..=72 => Ok(format!("{p:02}: electronic transactions only, {}", district(p - 60))),
        80 => Ok("80: traveller’s cheques".into()),
        _ => Err(format!("the first two digits, {p:02}, are not used by ABA routing numbers (valid: 00–12, 21–32, 61–72, 80)")),
    }
}

pub fn aba_str(input: &str) -> Value {
    let g = match groups(input) {
        Ok(g) => g,
        Err(e) => return json!({ "ok": false, "problems": [e], "notes": [] }),
    };
    let d: String = g.concat();
    if d.len() != 9 {
        return json!({ "ok": false, "digits": d, "problems": [format!("an ABA routing number has 9 digits; this has {}", d.len())], "notes": [] });
    }
    let n: Vec<u32> = d.bytes().map(|b| (b - b'0') as u32).collect();
    let partial: u32 = n[..8].iter().zip(ABA_WEIGHTS).map(|(x, w)| x * w).sum();
    let expected = (10 - partial % 10) % 10;
    let mut problems: Vec<String> = vec![];
    let mut notes: Vec<String> = vec![];
    let checksum_ok = expected == n[8];
    if !checksum_ok {
        problems.push(format!("the check digit (the last digit) should be {expected}, not {}: a digit was probably mistyped", n[8]));
    }
    let prefix = aba_prefix(n[0] * 10 + n[1]);
    let meaning = match &prefix {
        Ok(m) => Some(m.clone()),
        Err(e) => {
            problems.push(e.clone());
            None
        }
    };
    if checksum_ok && d.starts_with('0') && d.len() == 9 {
        notes.push("Canadian electronic routing numbers also have 9 digits starting with 0; if this came from a Canadian bank, use the Canadian routing number checker".into());
    }
    json!({
        "ok": problems.is_empty(),
        "digits": d,
        "routing_symbol": &d[..4],
        "institution_id": &d[4..8],
        "check_digit": n[8],
        "expected_check_digit": expected,
        "checksum_ok": checksum_ok,
        "prefix": meaning,
        "formatted": format!("{} {} {}", &d[..4], &d[4..8], &d[8..]),
        "problems": problems,
        "notes": notes,
    })
}

#[wasm_bindgen]
pub fn canada(input: &str) -> String {
    canada_str(input).to_string()
}

#[wasm_bindgen]
pub fn aba(input: &str) -> String {
    aba_str(input).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    // Invented numbers in valid formats.
    #[test]
    fn canada_forms_agree() {
        for input in ["12345-003", "12345 003", "12345003", "003-12345", "000312345", "0003 12345", "⑈12345⑉003⑈"] {
            let r = canada_str(input);
            assert_eq!(r["ok"], true, "{input}: {r}");
            assert_eq!(r["transit"], "12345", "{input}");
            assert_eq!(r["institution"], "003", "{input}");
            assert_eq!(r["micr"], "12345-003");
            assert_eq!(r["eft"], "000312345");
            assert_eq!(r["institution_name"], "Royal Bank of Canada (RBC)");
        }
    }

    #[test]
    fn canada_unknown_institution_is_fine_but_unnamed() {
        let r = canada_str("54321-999");
        assert_eq!(r["ok"], true);
        assert!(r["institution_name"].is_null());
        assert!(r["notes"].to_string().contains("short list"));
    }

    #[test]
    fn canada_mistakes_are_named() {
        assert!(canada_str("123456789")["problems"].to_string().contains("starts with 0"));
        assert!(canada_str("12345")["problems"].to_string().contains("add the 3-digit institution"));
        assert!(canada_str("1234-003")["problems"].to_string().contains("5-digit transit"));
        assert!(canada_str("12345-00A")["problems"].to_string().contains("“A”"));
        assert!(canada_str("1234567")["problems"].to_string().contains("this has 7"));
        assert_eq!(canada_str("")["ok"], false);
    }

    #[test]
    fn canada_notes_a_possible_aba_number() {
        // 011000015 passes the ABA check (a Federal Reserve number); read as Canadian it is
        // institution 110, transit 00015.
        let r = canada_str("011000015");
        assert_eq!(r["ok"], true);
        assert_eq!(r["institution"], "110");
        assert!(r["notes"].to_string().contains("ABA"));
    }

    #[test]
    fn aba_checksum_and_prefix() {
        let r = aba_str("123456780");
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(r["prefix"], "12: a bank, Federal Reserve district 12 (San Francisco)");
        assert_eq!(r["formatted"], "1234 5678 0");
        let r = aba_str("123456789");
        assert_eq!(r["ok"], false);
        assert_eq!(r["expected_check_digit"], 0);
        assert!(r["problems"].to_string().contains("should be 0, not 9"));
    }

    #[test]
    fn aba_prefix_kinds() {
        // Build valid numbers for each prefix and read them back.
        let make = |p: &str| {
            let body = format!("{p}100000");
            let partial: u32 = body.bytes().zip(ABA_WEIGHTS).map(|(b, w)| (b - b'0') as u32 * w).sum();
            format!("{body}{}", (10 - partial % 10) % 10)
        };
        assert!(aba_str(&make("02"))["prefix"].to_string().contains("New York"));
        assert!(aba_str(&make("26"))["prefix"].to_string().contains("thrift institution") && aba_str(&make("26"))["prefix"].to_string().contains("Atlanta"));
        assert!(aba_str(&make("71"))["prefix"].to_string().contains("electronic"));
        assert!(aba_str(&make("80"))["prefix"].to_string().contains("traveller"));
        let r = aba_str(&make("45"));
        assert_eq!(r["ok"], false);
        assert!(r["problems"].to_string().contains("not used"));
    }

    #[test]
    fn aba_length_and_characters() {
        assert!(aba_str("12345678")["problems"].to_string().contains("this has 8"));
        assert!(aba_str("1234 5678 0")["ok"].as_bool().unwrap());
        assert!(aba_str("12345678O")["problems"].to_string().contains("“O”"));
    }
}
