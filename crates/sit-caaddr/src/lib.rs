//! Canadian postal address → ISO 20022 structured postal address.
//!
//! Parses the usual Canadian ways of writing an address ("5-123 Main St", "123 Main St Unit 5",
//! "PO Box 42 Stn A") into the structured fields used by ISO 20022 messages:
//! BldgNb, StrtNm, Room, PstBx, TwnNm, CtrySubDvsn, PstCd, Ctry.
//! Only format rules are applied; no address database is used, so it cannot tell whether
//! an address exists.

use serde::Serialize;
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

const PROVINCES: &[(&str, &[&str])] = &[
    ("AB", &["ALBERTA", "ALTA"]),
    ("BC", &["BRITISH COLUMBIA", "B.C."]),
    ("MB", &["MANITOBA", "MAN"]),
    ("NB", &["NEW BRUNSWICK"]),
    ("NL", &["NEWFOUNDLAND AND LABRADOR", "NEWFOUNDLAND", "NFLD"]),
    ("NS", &["NOVA SCOTIA"]),
    ("NT", &["NORTHWEST TERRITORIES", "NWT"]),
    ("NU", &["NUNAVUT"]),
    ("ON", &["ONTARIO", "ONT"]),
    ("PE", &["PRINCE EDWARD ISLAND", "PEI"]),
    ("QC", &["QUEBEC", "QUÉBEC", "PQ", "QUE"]),
    ("SK", &["SASKATCHEWAN", "SASK"]),
    ("YT", &["YUKON"]),
];

/// First letter of the postal code for each province or territory (public format rule).
fn postal_letters(prov: &str) -> &'static str {
    match prov {
        "NL" => "A", "NS" => "B", "PE" => "C", "NB" => "E", "QC" => "GHJ", "ON" => "KLMNP",
        "MB" => "R", "SK" => "S", "AB" => "T", "BC" => "V", "NT" | "NU" => "X", "YT" => "Y",
        _ => "",
    }
}

const UNIT_WORDS: &[&str] = &["UNIT", "SUITE", "STE", "APT", "APARTMENT", "BUREAU", "APP.", "APP", "#"];

/// True when a whole line is just a unit, e.g. "Suite 1400", "app. 4", "#5".
fn is_unit_line(line: &str) -> bool {
    let u = line.trim().to_uppercase();
    UNIT_WORDS.iter().any(|w| {
        u.strip_prefix(w).is_some_and(|rest| {
            let rest = rest.trim_start();
            !rest.is_empty() && rest.split_whitespace().count() == 1 && (*w == "#" || u.as_bytes()[w.len()] == b' ')
        })
    })
}

/// Field limits from the structured postal address type.
const LIMITS: &[(&str, usize)] = &[
    ("BldgNb", 16), ("StrtNm", 70), ("Room", 70), ("PstBx", 16), ("TwnNm", 35), ("CtrySubDvsn", 35), ("PstCd", 16),
];

#[derive(Serialize, Default, Debug, PartialEq)]
pub struct Address {
    #[serde(rename = "StrtNm", skip_serializing_if = "Option::is_none")]
    pub street: Option<String>,
    #[serde(rename = "BldgNb", skip_serializing_if = "Option::is_none")]
    pub building: Option<String>,
    #[serde(rename = "Room", skip_serializing_if = "Option::is_none")]
    pub room: Option<String>,
    #[serde(rename = "PstBx", skip_serializing_if = "Option::is_none")]
    pub po_box: Option<String>,
    #[serde(rename = "PstCd", skip_serializing_if = "Option::is_none")]
    pub postcode: Option<String>,
    #[serde(rename = "TwnNm", skip_serializing_if = "Option::is_none")]
    pub town: Option<String>,
    #[serde(rename = "CtrySubDvsn", skip_serializing_if = "Option::is_none")]
    pub province: Option<String>,
    #[serde(rename = "Ctry")]
    pub country: String,
}

fn is_postal_letter(c: char, first: bool) -> bool {
    // D, F, I, O, Q, U never appear; W and Z never appear as the first letter.
    c.is_ascii_uppercase() && !"DFIOQU".contains(c) && !(first && "WZ".contains(c))
}

/// Normalise a postal code to "A1A 1A1" if it has a valid shape.
pub fn postal_code(s: &str) -> Option<String> {
    let c: Vec<char> = s.chars().filter(|c| !c.is_whitespace() && *c != '-').map(|c| c.to_ascii_uppercase()).collect();
    if c.len() != 6 {
        return None;
    }
    let ok = is_postal_letter(c[0], true) && c[1].is_ascii_digit() && is_postal_letter(c[2], false)
        && c[3].is_ascii_digit() && is_postal_letter(c[4], false) && c[5].is_ascii_digit();
    ok.then(|| format!("{}{}{} {}{}{}", c[0], c[1], c[2], c[3], c[4], c[5]))
}

fn province(s: &str) -> Option<&'static str> {
    let u = s.trim().trim_matches(|c| c == '(' || c == ')').trim_end_matches('.').to_uppercase();
    PROVINCES.iter().find(|(code, names)| *code == u || names.iter().any(|n| n.trim_end_matches('.') == u)).map(|(c, _)| *c)
}

fn title(s: &str) -> String {
    s.split_whitespace().map(|w| w.to_string()).collect::<Vec<_>>().join(" ")
}

/// Split "5-123 Main St", "123 Main St Unit 5", "Unit 5, 123 Main St" etc.
fn street_line(line: &str, a: &mut Address, notes: &mut Vec<String>) {
    let mut s = line.trim().to_string();
    let upper = s.to_uppercase();
    // Trailing or leading unit words.
    for w in UNIT_WORDS {
        let pat = if *w == "#" { "#".to_string() } else { format!("{w} ") };
        if let Some(i) = upper.find(&pat) {
            let at_word = i == 0 || upper.as_bytes()[i - 1] == b' ' || upper.as_bytes()[i - 1] == b',';
            if !at_word {
                continue;
            }
            let rest = &s[i + pat.len()..];
            let unit: String = rest.trim_start().split(|c: char| c == ',' || c.is_whitespace()).next().unwrap_or("").to_string();
            if !unit.is_empty() {
                a.room = Some(format!("{} {}", if *w == "#" { "Unit" } else { &s[i..i + w.len()] }, unit).trim().to_string());
                let end = i + pat.len() + rest.find(&unit).unwrap_or(0) + unit.len();
                s = format!("{} {}", &s[..i], &s[end..]).replace(',', " ");
                s = title(&s);
                break;
            }
        }
    }
    // "5-123 Main St" → unit 5, number 123.
    let first = s.split_whitespace().next().unwrap_or("").to_string();
    if let Some((u, n)) = first.split_once('-') {
        if !u.is_empty() && n.chars().next().is_some_and(|c| c.is_ascii_digit()) && a.room.is_none() {
            a.room = Some(format!("Unit {u}"));
            s = s.replacen(&first, n, 1);
            notes.push(format!("read \"{first}\" as unit {u}, building number {n}"));
        }
    }
    let mut parts = s.splitn(2, ' ');
    let num = parts.next().unwrap_or("");
    let rest = parts.next().unwrap_or("").trim();
    if num.chars().next().is_some_and(|c| c.is_ascii_digit()) && !rest.is_empty() {
        a.building = Some(num.to_string());
        a.street = Some(rest.to_string());
    } else {
        a.street = Some(s.trim().to_string());
        notes.push("no building number found at the start of the street line".into());
    }
}

pub fn parse(input: &str) -> Value {
    let mut a = Address { country: "CA".into(), ..Default::default() };
    let mut notes: Vec<String> = Vec::new();
    let mut problems: Vec<String> = Vec::new();

    // Accept multi-line or comma-separated input.
    let mut parts: Vec<String> = input
        .split(['\n', ','])
        .map(|p| p.trim().to_string())
        .filter(|p| !p.is_empty())
        .collect();
    if parts.last().is_some_and(|p| p.eq_ignore_ascii_case("canada") || p.eq_ignore_ascii_case("ca")) {
        parts.pop();
    }
    if parts.is_empty() {
        return json!({ "ok": false, "problems": ["enter an address"] });
    }

    // Postal code: last 6–7 characters of the last part, or a part of its own.
    if let Some(last) = parts.last_mut() {
        let toks: Vec<&str> = last.split_whitespace().collect();
        let n = toks.len();
        let candidates = [
            (n >= 2).then(|| (toks[n - 2..].join(""), n - 2)),
            (n >= 1).then(|| (toks[n - 1].to_string(), n - 1)),
        ];
        for (cand, keep) in candidates.into_iter().flatten() {
            if let Some(pc) = postal_code(&cand) {
                a.postcode = Some(pc);
                *last = toks[..keep].join(" ");
                break;
            }
        }
        if last.is_empty() {
            parts.pop();
        }
    }
    if a.postcode.is_none() {
        problems.push("no valid Canadian postal code (A1A 1A1) found".into());
    }

    // Province: last token(s) of the remaining last part, or a part of its own.
    if let Some(last) = parts.last_mut() {
        if let Some(p) = province(last) {
            a.province = Some(p.into());
            parts.pop();
        } else {
            let toks: Vec<&str> = last.split_whitespace().collect();
            for k in (1..=toks.len().min(4)).rev() {
                if let Some(p) = province(&toks[toks.len() - k..].join(" ")) {
                    a.province = Some(p.into());
                    *last = toks[..toks.len() - k].join(" ");
                    break;
                }
            }
            if last.is_empty() {
                parts.pop();
            }
        }
    }
    if a.province.is_none() {
        problems.push("no province or territory found".into());
    }

    // Town is now the last part; street is the first.
    if parts.len() >= 2 {
        a.town = parts.pop();
    } else if let Some(only) = parts.pop() {
        a.town = Some(only);
        problems.push("no street line found".into());
    }

    // PO Box lines.
    let mut street_lines = Vec::new();
    for p in parts {
        let u = p.to_uppercase().replace('.', "");
        if let Some(rest) = u.strip_prefix("PO BOX").or_else(|| u.strip_prefix("CP")).or_else(|| u.strip_prefix("BOX")) {
            let rest = rest.trim();
            let num: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
            if !num.is_empty() {
                a.po_box = Some(num);
                let tail = rest[a.po_box.as_ref().unwrap().len()..].trim();
                if !tail.is_empty() {
                    notes.push(format!("station or delivery detail \"{tail}\" has no structured field; it is dropped from the structured form"));
                }
                continue;
            }
        }
        street_lines.push(p);
    }
    match street_lines.len() {
        0 => {}
        1 => street_line(&street_lines[0], &mut a, &mut notes),
        _ => {
            // A unit may sit on its own line or comma part, before or after the street.
            let (units, others): (Vec<String>, Vec<String>) = street_lines.into_iter().partition(|l| is_unit_line(l));
            let mut others = others;
            if let Some(street) = others.pop() {
                street_line(&street, &mut a, &mut notes);
            }
            if !units.is_empty() {
                let u = units.join(" ");
                match &a.room {
                    None => a.room = Some(u.replace('#', "Unit ").split_whitespace().collect::<Vec<_>>().join(" ")),
                    Some(_) => notes.push(format!("extra unit \"{u}\" was not placed")),
                }
            }
            if !others.is_empty() {
                notes.push(format!("extra line \"{}\" was not placed; check it", others.join(" ")));
            }
        }
    }

    if let (Some(pc), Some(pr)) = (&a.postcode, &a.province) {
        let first = pc.chars().next().unwrap();
        if !postal_letters(pr).contains(first) {
            problems.push(format!("postal codes starting with {first} are not used in {pr}"));
        }
    }

    let v = serde_json::to_value(&a).unwrap();
    for (k, max) in LIMITS {
        if let Some(s) = v.get(*k).and_then(Value::as_str) {
            if s.chars().count() > *max {
                problems.push(format!("{k} is longer than {max} characters"));
            }
        }
    }
    json!({
        "ok": problems.is_empty(),
        "address": v,
        "xml": to_xml(&a),
        "notes": notes,
        "problems": problems,
    })
}

fn esc(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
}

/// Elements in schema order.
pub fn to_xml(a: &Address) -> String {
    let fields = [
        ("StrtNm", &a.street), ("BldgNb", &a.building), ("Room", &a.room), ("PstBx", &a.po_box),
        ("PstCd", &a.postcode), ("TwnNm", &a.town), ("CtrySubDvsn", &a.province),
    ];
    let mut s = String::from("<PstlAdr>\n");
    for (k, v) in fields {
        if let Some(v) = v {
            s.push_str(&format!("  <{k}>{}</{k}>\n", esc(v)));
        }
    }
    s.push_str(&format!("  <Ctry>{}</Ctry>\n</PstlAdr>", a.country));
    s
}

#[wasm_bindgen]
pub fn structure(input: &str) -> String {
    parse(input).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    // Invented addresses written for testing.
    #[test]
    fn unit_dash_number() {
        let r = parse("5-123 Example St\nToronto ON  M5V 1A1");
        assert_eq!(r["ok"], true, "{r}");
        let a = &r["address"];
        assert_eq!(a["Room"], "Unit 5");
        assert_eq!(r["notes"].as_array().unwrap().len(), 1);
        assert_eq!(a["BldgNb"], "123");
        assert_eq!(a["StrtNm"], "Example St");
        assert_eq!(a["TwnNm"], "Toronto");
        assert_eq!(a["CtrySubDvsn"], "ON");
        assert_eq!(a["PstCd"], "M5V 1A1");
        assert_eq!(a["Ctry"], "CA");
    }

    #[test]
    fn comma_separated_with_suite_and_full_province() {
        let r = parse("200 Sample Avenue Suite 1400, Calgary, Alberta, t2p0a1, Canada");
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(r["address"]["BldgNb"], "200");
        assert_eq!(r["address"]["Room"], "Suite 1400");
        assert_eq!(r["address"]["StrtNm"], "Sample Avenue");
        assert_eq!(r["address"]["PstCd"], "T2P 0A1");
        assert_eq!(r["address"]["CtrySubDvsn"], "AB");
    }

    #[test]
    fn quebec_french() {
        let r = parse("1000 rue Exemple, bureau 300\nMontréal (Québec) H3B 0A1");
        // "(Québec)" in parentheses is the usual French form.
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(r["address"]["CtrySubDvsn"], "QC");
        let r2 = parse("1000 rue Exemple, bureau 300\nMontréal QC H3B 0A1");
        assert_eq!(r2["ok"], true, "{r2}");
        assert_eq!(r2["address"]["Room"], "bureau 300");
        assert_eq!(r2["address"]["StrtNm"], "rue Exemple");
        assert_eq!(r2["address"]["BldgNb"], "1000");
        assert_eq!(r["address"]["StrtNm"], "rue Exemple");
    }

    #[test]
    fn unit_part_before_or_after_street() {
        for s in ["12 rue Exemple, app. 4\nLaval QC H7N 0A1", "app. 4, 12 rue Exemple, Laval QC H7N 0A1", "Suite 4\n12 rue Exemple\nLaval QC H7N 0A1"] {
            let r = parse(s);
            assert_eq!(r["address"]["BldgNb"], "12", "{s}: {r}");
            assert_eq!(r["address"]["StrtNm"], "rue Exemple", "{s}: {r}");
            assert!(r["address"]["Room"].as_str().unwrap().ends_with('4'), "{s}: {r}");
        }
    }

    #[test]
    fn inline_app_dot() {
        let r = parse("12 rue Exemple app. 4\nLaval QC H7N 0A1");
        assert_eq!(r["address"]["Room"], "app. 4", "{r}");
        assert_eq!(r["address"]["StrtNm"], "rue Exemple");
    }

    #[test]
    fn po_box() {
        let r = parse("PO Box 42 Stn A\nWhitehorse YT Y1A 0A1");
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(r["address"]["PstBx"], "42");
        assert!(r["notes"].to_string().contains("STN A"));
    }

    #[test]
    fn province_postcode_mismatch() {
        let r = parse("1 Test Rd\nVancouver BC M5V 1A1");
        assert_eq!(r["ok"], false);
        assert!(r["problems"].to_string().contains("not used in BC"));
    }

    #[test]
    fn postal_code_rules() {
        assert_eq!(postal_code("k1a0b1"), Some("K1A 0B1".into()));
        assert_eq!(postal_code("D1A 0B1"), None); // D never used
        assert_eq!(postal_code("W1A 0B1"), None); // W never first
        assert_eq!(postal_code("K1A 0B"), None);
    }

    #[test]
    fn xml_order_and_escaping() {
        let r = parse("12 Smith & Sons Lane\nHalifax NS B3H 0A1");
        let x = r["xml"].as_str().unwrap();
        assert!(x.contains("<StrtNm>Smith &amp; Sons Lane</StrtNm>"));
        assert!(x.find("<StrtNm>").unwrap() < x.find("<TwnNm>").unwrap());
    }
}
