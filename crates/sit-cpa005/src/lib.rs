//! Payments Canada Standard 005 (CPA 005) files: the 1464-byte AFT format Canadian banks accept
//! for direct deposits (payroll, supplier payments) and pre-authorised debits.
//!
//! A file is a header record (A), detail records (C credits, D debits, and in returned-item
//! files I and J), and a trailer (Z). Every record starts with its type, a running record count,
//! the originator's ID and the file creation number. A detail record holds up to six 240-byte
//! segments, one payment each: transaction type, amount, due date (0YYDDD), the payee's
//! institution and transit (0IIITTTTT), account, names and references. The trailer repeats the
//! total value and number of debits and credits.
//!
//! Banks publish their own guides to this standard and some add their own fields; this engine
//! reads the common layout and says so when a file does not fit it. Positions are 1-based.

use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

const REC: usize = 1464;
const SEG: usize = 240;
const MAX_RECORDS: usize = 100_000;

fn f(line: &str, from: usize, to: usize) -> &str {
    line.get(from - 1..to).unwrap_or("").trim()
}

fn raw(line: &str, from: usize, to: usize) -> &str {
    line.get(from - 1..to).unwrap_or("")
}

fn digits(s: &str) -> bool {
    !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit())
}

fn num(s: &str) -> Option<u64> {
    if digits(s) { s.parse().ok() } else { None }
}

pub fn money(cents: u64) -> String {
    format!("{}.{:02}", cents / 100, cents % 100)
}

/// 0YYDDD (day of the year) to YYYY-MM-DD.
pub fn julian(s: &str) -> Option<String> {
    if s.len() != 6 || !digits(s) || !s.starts_with('0') {
        return None;
    }
    let year = 2000 + s[1..3].parse::<u32>().ok()?;
    let mut day: u32 = s[3..].parse().ok()?;
    let leap = year % 4 == 0;
    let months = [31, if leap { 29 } else { 28 }, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if day == 0 || day > if leap { 366 } else { 365 } {
        return None;
    }
    for (i, m) in months.iter().enumerate() {
        if day <= *m {
            return Some(format!("{year}-{:02}-{day:02}", i + 1));
        }
        day -= m;
    }
    None
}

/// Well-known Canadian institution numbers. Deliberately short: a wrong name is worse than none.
const INSTITUTIONS: &[(&str, &str)] = &[
    ("001", "BMO"),
    ("002", "Scotiabank"),
    ("003", "RBC"),
    ("004", "TD"),
    ("006", "National Bank"),
    ("010", "CIBC"),
    ("016", "HSBC Bank Canada"),
    ("039", "Laurentian Bank"),
    ("177", "Bank of Canada"),
    ("219", "ATB Financial"),
    ("540", "Manulife Bank"),
    ("614", "Tangerine"),
    ("815", "Desjardins"),
];

fn institution_name(n: &str) -> Option<&'static str> {
    INSTITUTIONS.iter().find(|(k, _)| *k == n).map(|(_, v)| *v)
}

struct Ctx {
    problems: Vec<Value>,
    warnings: Vec<Value>,
}

impl Ctx {
    fn bad(&mut self, rec: usize, msg: String) {
        self.problems.push(json!({ "record": rec, "msg": msg }));
    }
    fn warn(&mut self, rec: usize, msg: String) {
        self.warnings.push(json!({ "record": rec, "msg": msg }));
    }
}

fn check(name: &str, pass: bool, detail: String) -> Value {
    json!({ "name": name, "pass": pass, "detail": detail })
}

fn records(input: &str) -> Vec<String> {
    let text = input.trim_start_matches('\u{feff}');
    let mut v: Vec<String> = text.split('\n').map(|l| l.trim_end_matches('\r').to_string()).collect();
    while v.last().is_some_and(|l| l.trim().is_empty()) {
        v.pop();
    }
    if v.len() == 1 && v[0].len() > REC && v[0].len() % REC == 0 && v[0].is_ascii() {
        let one = v.remove(0);
        v = one.as_bytes().chunks(REC).map(|c| String::from_utf8_lossy(c).into_owned()).collect();
    }
    v
}

/// The 9-digit 0IIITTTTT form as (institution, transit), or None.
fn routing(s: &str) -> Option<(&str, &str)> {
    if s.len() == 9 && digits(s) && s.starts_with('0') {
        Some((&s[1..4], &s[4..]))
    } else {
        None
    }
}

fn segment(line: &str, rec: usize, i: usize, kind: &str, creation: Option<&str>, ctx: &mut Ctx) -> Option<Value> {
    let s = line.get(24 + i * SEG..24 + (i + 1) * SEG).unwrap_or("");
    let s = format!("{s:<SEG$}");
    let s = s.as_str();
    // An unused segment is blank, or zero-filled in its numeric fields.
    let ty = raw(s, 1, 3);
    let amount_s = raw(s, 4, 13);
    if s.trim().is_empty() || (ty.trim_matches(|c| c == '0' || c == ' ').is_empty() && amount_s.trim_matches(|c| c == '0' || c == ' ').is_empty() && f(s, 81, 110).is_empty()) {
        return None;
    }
    let at = format!("segment {}", i + 1);
    if !digits(ty) {
        ctx.bad(rec, format!("{at}: transaction type {ty:?} is not 3 digits"));
    }
    let amount = num(amount_s);
    match amount {
        None => ctx.bad(rec, format!("{at}: amount {amount_s:?} is not 10 digits")),
        Some(0) => ctx.bad(rec, format!("{at}: the amount is zero")),
        _ => {}
    }
    let due_s = raw(s, 14, 19);
    let due = julian(due_s);
    match (&due, creation) {
        (None, _) => ctx.bad(rec, format!("{at}: due date {due_s:?} is not a valid 0YYDDD date")),
        (Some(d), Some(c)) if d.as_str() < c => ctx.warn(rec, format!("{at}: due date {d} is before the file's creation date {c}")),
        _ => {}
    }
    let inst_s = raw(s, 20, 28);
    let (inst, transit) = match routing(inst_s) {
        Some((i, t)) => (i.to_string(), t.to_string()),
        None => {
            ctx.bad(rec, format!("{at}: institution and transit {inst_s:?} should be 9 digits: 0, the 3-digit institution, the 5-digit transit"));
            (String::new(), String::new())
        }
    };
    let account = f(s, 29, 40);
    if account.is_empty() {
        ctx.bad(rec, format!("{at}: no account number"));
    } else if !account.bytes().all(|b| b.is_ascii_digit() || b == b' ' || b == b'-') {
        ctx.warn(rec, format!("{at}: account number {account:?} contains characters other than digits"));
    }
    let name = f(s, 81, 110);
    if name.is_empty() {
        ctx.bad(rec, format!("{at}: no payee or payor name"));
    }
    let ret = raw(s, 170, 178);
    let ret_ok = ret.trim().is_empty() || ret.bytes().all(|b| b == b'0') || routing(ret).is_some();
    if !ret_ok {
        ctx.bad(rec, format!("{at}: institution for returns {ret:?} should be 9 digits in the form 0IIITTTTT"));
    }
    Some(json!({
        "record": rec,
        "segment": i + 1,
        "kind": kind,
        "credit": kind == "C" || kind == "I",
        "type": ty,
        "amount": amount.map(money),
        "cents": amount,
        "due_date": due,
        "institution": inst,
        "transit": transit,
        "institution_name": institution_name(&inst),
        "account": account,
        "trace": f(s, 41, 62),
        "short_name": f(s, 66, 80),
        "name": name,
        "long_name": f(s, 111, 140),
        "user_id": f(s, 141, 150),
        "cross_reference": f(s, 151, 169),
        "return_institution": f(s, 170, 178),
        "return_account": f(s, 179, 190),
        "sundry": f(s, 191, 205),
        "settlement_code": f(s, 228, 229),
    }))
}

pub fn view_str(input: &str) -> Value {
    let recs = records(input);
    if recs.is_empty() {
        return json!({ "ok": false, "error": "the file is empty" });
    }
    if recs.len() > MAX_RECORDS {
        return json!({ "ok": false, "error": format!("the file has {} records; this viewer reads up to {MAX_RECORDS}", recs.len()) });
    }
    if recs.iter().all(|r| r.len() <= 120) && recs.len() > 2 {
        return json!({ "ok": false, "error": format!("records are {} characters long, not 1464: this looks like a bank's own short-record variant (such as an 80-byte format), which this viewer does not read", recs[0].len()) });
    }
    let mut ctx = Ctx { problems: vec![], warnings: vec![] };
    let mut header = Value::Null;
    let mut trailer_checks: Vec<Value> = vec![];
    let mut txs: Vec<Value> = vec![];
    let (mut orig, mut fcn): (Option<String>, Option<String>) = (None, None);
    let mut creation: Option<String> = None;
    let (mut credits, mut debits, mut ncred, mut ndeb) = (0u64, 0u64, 0u64, 0u64);
    let mut seen_trailer = false;

    for (i, r) in recs.iter().enumerate() {
        let n = i + 1;
        if !r.is_ascii() {
            ctx.bad(n, "the record contains characters outside plain ASCII".into());
        } else if r.len() != REC {
            ctx.bad(n, format!("the record has {} characters; CPA 005 records have exactly 1464", r.len()));
        }
        let line: String = format!("{:<REC$}", r.chars().map(|c| if c.is_ascii() { c } else { '?' }).collect::<String>());
        let line = line.as_str();
        let kind = &line[..1];
        if seen_trailer {
            ctx.bad(n, "a record after the trailer (Z) record".into());
            continue;
        }
        let count = raw(line, 2, 10);
        if num(count) != Some(n as u64) {
            ctx.bad(n, format!("logical record count is {count:?}; this is record {n}, so it should be {n:09}"));
        }
        let o = raw(line, 11, 20).to_string();
        let c = raw(line, 21, 24).to_string();
        match (&orig, &fcn) {
            (None, _) => {
                orig = Some(o.clone());
                fcn = Some(c.clone());
            }
            (Some(po), Some(pc)) => {
                if *po != o {
                    ctx.bad(n, format!("originator ID {:?} differs from the header's {:?}", o.trim(), po.trim()));
                }
                if *pc != c {
                    ctx.bad(n, format!("file creation number {c:?} differs from the header's {pc:?}"));
                }
            }
            _ => {}
        }
        match kind {
            "A" => {
                if i != 0 {
                    ctx.bad(n, "a header (A) record that is not the first record".into());
                }
                if !digits(&c) {
                    ctx.bad(n, format!("file creation number {c:?} is not 4 digits"));
                }
                let cd = raw(line, 25, 30);
                creation = julian(cd);
                if creation.is_none() {
                    ctx.bad(n, format!("creation date {cd:?} is not a valid 0YYDDD date"));
                }
                let ccy = f(line, 56, 58);
                if !ccy.is_empty() && ccy != "CAD" && ccy != "USD" {
                    ctx.warn(n, format!("currency field reads {ccy:?}; it is normally CAD or USD"));
                }
                header = json!({
                    "originator": o.trim(),
                    "file_number": c,
                    "created": creation,
                    "data_centre": f(line, 31, 35),
                    "currency": if ccy.is_empty() { None } else { Some(ccy) },
                });
            }
            "C" | "D" | "I" | "J" | "E" | "F" => {
                if header.is_null() {
                    ctx.bad(n, "a detail record before the header (A) record".into());
                }
                let mut any = false;
                for s in 0..6 {
                    if let Some(t) = segment(line, n, s, kind, creation.as_deref(), &mut ctx) {
                        any = true;
                        let cents = t["cents"].as_u64().unwrap_or(0);
                        match kind {
                            "C" => {
                                credits += cents;
                                ncred += 1;
                            }
                            "D" => {
                                debits += cents;
                                ndeb += 1;
                            }
                            _ => {}
                        }
                        txs.push(t);
                    }
                }
                if !any {
                    ctx.bad(n, format!("{kind} record has no payments in any of its six segments"));
                }
            }
            "Z" => {
                seen_trailer = true;
                let dv = num(raw(line, 25, 38));
                let dn = num(raw(line, 39, 46));
                let cv = num(raw(line, 47, 60));
                let cn = num(raw(line, 61, 68));
                let fmt = |v: Option<u64>| v.map_or("not a number".to_string(), |x| x.to_string());
                let fm = |v: Option<u64>| v.map_or("not a number".to_string(), money);
                trailer_checks = vec![
                    check("Total value of credits", cv == Some(credits), format!("trailer says {}, payments add up to {}", fm(cv), money(credits))),
                    check("Number of credits", cn == Some(ncred), format!("trailer says {}, file has {ncred}", fmt(cn))),
                    check("Total value of debits", dv == Some(debits), format!("trailer says {}, payments add up to {}", fm(dv), money(debits))),
                    check("Number of debits", dn == Some(ndeb), format!("trailer says {}, file has {ndeb}", fmt(dn))),
                ];
            }
            _ => ctx.bad(n, format!("record type {kind:?} is not a CPA 005 record type (A, C, D or Z; I and J in returns)")),
        }
    }
    if header.is_null() {
        ctx.bad(1, "the file has no header (A) record".into());
    }
    if !seen_trailer {
        ctx.bad(recs.len(), "the file has no trailer (Z) record".into());
    }
    let all_pass = trailer_checks.iter().all(|c| c["pass"] == true);
    json!({
        "ok": true,
        "valid": ctx.problems.is_empty() && all_pass && seen_trailer,
        "records": recs.len(),
        "header": header,
        "transactions": txs,
        "credits": money(credits),
        "debits": money(debits),
        "credit_count": ncred,
        "debit_count": ndeb,
        "checks": trailer_checks,
        "problems": ctx.problems,
        "warnings": ctx.warnings,
    })
}

#[wasm_bindgen]
pub fn view(input: &str) -> String {
    view_str(input).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn pad(s: &str, w: usize) -> String {
        format!("{s:<w$}")[..w].to_string()
    }
    fn zp(n: u64, w: usize) -> String {
        format!("{n:0w$}")
    }
    fn prefix(kind: &str, n: u64) -> String {
        format!("{kind}{}{}{}", zp(n, 9), pad("EXAMPLECO1", 10), "0042")
    }
    fn seg(ty: &str, cents: u64, due: &str, routing: &str, acct: &str, name: &str, xref: &str) -> String {
        let s = format!(
            "{}{}{}{}{}{}{}{}{}{}{}{}{}{}{}{}{}{}",
            ty, zp(cents, 10), due, routing, pad(acct, 12), zp(0, 22), "000", pad("EXAMPLE CO", 15), pad(name, 30),
            pad("EXAMPLE PAYROLL COMPANY LTD", 30), pad("EXAMPLECO1", 10), pad(xref, 19), "000312345", pad("1234567", 12),
            pad("", 15), pad("", 22), pad("", 2), pad("", 11)
        );
        assert_eq!(s.len(), SEG);
        s
    }
    pub fn sample() -> Vec<String> {
        let a = pad(&format!("{}{}{}{}{}", prefix("A", 1), "026362", "00310", pad("", 20), "CAD"), REC);
        let c = pad(&format!("{}{}{}{}", prefix("C", 2),
            seg("200", 185025, "026365", "000412345", "1234567", "JANE SAMPLE", "PAY-2026-12-1"),
            seg("200", 142060, "026365", "000367890", "7654321", "ALEX EXAMPLE", "PAY-2026-12-2"),
            seg("200", 98000, "026365", "081500001", "55501234", "SAM PLACEHOLDER", "PAY-2026-12-3")), REC);
        let z = pad(&format!("{}{}{}{}{}{}", prefix("Z", 3), zp(0, 14), zp(0, 8), zp(425085, 14), zp(3, 8), zp(0, 44)), REC);
        vec![a, c, z]
    }

    #[test]
    fn valid_file() {
        let r = view_str(&sample().join("\r\n"));
        assert_eq!(r["valid"], true, "{r}");
        assert_eq!(r["transactions"].as_array().unwrap().len(), 3);
        assert_eq!(r["credits"], "4250.85");
        assert_eq!(r["header"]["created"], "2026-12-28");
        assert_eq!(r["transactions"][0]["due_date"], "2026-12-31");
        assert_eq!(r["transactions"][0]["institution_name"], "TD");
        assert_eq!(r["transactions"][2]["institution_name"], "Desjardins");
        assert_eq!(view_str(&sample().concat())["valid"], true);
    }

    #[test]
    fn total_and_count_mismatch() {
        let mut v = sample();
        v[1] = v[1].replacen("0000185025", "0000185026", 1);
        let r = view_str(&v.join("\n"));
        assert!(r["checks"].as_array().unwrap().iter().any(|c| c["name"] == "Total value of credits" && c["pass"] == false));
        let mut v = sample();
        v[2] = v[2].replacen("Z000000003", "Z000000004", 1);
        assert!(view_str(&v.join("\n"))["problems"].to_string().contains("should be 000000003"));
    }

    #[test]
    fn bad_fields() {
        let mut v = sample();
        v[1] = v[1].replacen("026365000412345", "026366100412345", 1); // day 366 in 2026, institution not starting 0
        let p = view_str(&v.join("\n"))["problems"].to_string();
        assert!(p.contains("not a valid 0YYDDD date"), "{p}");
        assert!(p.contains("should be 9 digits"), "{p}");
        let mut v = sample();
        v[1].truncate(1000);
        assert!(view_str(&v.join("\n"))["problems"].to_string().contains("has 1000 characters"));
    }

    #[test]
    fn julian_dates() {
        assert_eq!(julian("026001").as_deref(), Some("2026-01-01"));
        assert_eq!(julian("028366").as_deref(), Some("2028-12-31"));
        assert_eq!(julian("026366"), None);
        assert_eq!(julian("126001"), None);
    }

    #[test]
    fn short_records_are_named() {
        let r = view_str(&["A".repeat(80), "C".repeat(80), "Z".repeat(80)].join("\n"));
        assert!(r["error"].as_str().unwrap().contains("80-byte"));
    }

    #[test]
    fn originator_must_match() {
        let mut v = sample();
        v[2] = v[2].replacen("EXAMPLECO1", "OTHERCO001", 1);
        assert!(view_str(&v.join("\n"))["problems"].to_string().contains("differs from the header"));
    }
}
