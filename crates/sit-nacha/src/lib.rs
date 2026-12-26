//! NACHA ACH file viewer and checker.
//!
//! An ACH file is a run of 94-character records. Each record's first character says what it is:
//! 1 file header, 5 batch header, 6 entry, 7 addenda, 8 batch control, 9 file control. Files are
//! padded with records of nines to a multiple of ten records (a "block"). The control records
//! repeat counts, totals and an "entry hash" (the sum of the receiving banks' 8-digit routing
//! numbers, keeping the last ten digits), so a damaged or hand-edited file can be caught.
//!
//! This engine reads a file into batches and entries, explains the codes, and recomputes every
//! count and total the control records declare. Positions are 1-based and inclusive, as in the
//! published record layouts. Descriptions of codes are our own plain-English wording.

use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

const MAX_RECORDS: usize = 500_000;
const HASH_MOD: u64 = 10_000_000_000;

/// Field at 1-based inclusive positions, trimmed. Lines are padded to 94 before slicing.
fn f(line: &str, from: usize, to: usize) -> &str {
    line.get(from - 1..to).unwrap_or("").trim()
}

/// Field without trimming (for numbers that must be all digits).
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

/// YYMMDD to YYYY-MM-DD, or None when it is not a real date.
fn date(s: &str) -> Option<String> {
    if s.len() != 6 || !digits(s) {
        return None;
    }
    let (y, m, d): (u32, u32, u32) = (s[..2].parse().ok()?, s[2..4].parse().ok()?, s[4..].parse().ok()?);
    let year = 2000 + y;
    let leap = year % 4 == 0;
    let days = [31, if leap { 29 } else { 28 }, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if !(1..=12).contains(&m) || d == 0 || d > days[(m - 1) as usize] {
        return None;
    }
    Some(format!("{year}-{m:02}-{d:02}"))
}

/// The ABA check digit for the first eight digits of a routing number.
pub fn aba_check_digit(first8: &str) -> Option<u32> {
    if first8.len() != 8 || !digits(first8) {
        return None;
    }
    let w = [3, 7, 1, 3, 7, 1, 3, 7];
    let s: u32 = first8.bytes().zip(w).map(|(b, w)| (b - b'0') as u32 * w).sum();
    Some((10 - s % 10) % 10)
}

pub struct TxCode {
    pub meaning: String,
    pub credit: bool,
    pub prenote: bool,
    pub zero: bool,
    pub ret: bool,
}

/// What a two-digit transaction code means. The first digit is the account type, the second
/// what kind of entry it is.
pub fn tx_code(code: &str) -> Option<TxCode> {
    if code.len() != 2 || !digits(code) {
        return None;
    }
    let account = match &code[..1] {
        "2" => "checking",
        "3" => "savings",
        "4" => "general ledger",
        "5" => "loan",
        _ => return None,
    };
    let (what, credit, prenote, zero, ret) = match (&code[1..], account) {
        ("1", _) => ("return or notification of change for a credit", true, false, false, true),
        ("2", _) => ("credit (deposit)", true, false, false, false),
        ("3", _) => ("prenote for a credit (zero-amount test entry)", true, true, false, false),
        ("4", _) => ("zero-amount credit carrying remittance data", true, false, true, false),
        ("5", "loan") => ("debit (loan reversal only)", false, false, false, false),
        ("6", _) => ("return or notification of change for a debit", false, false, false, true),
        ("7", a) if a != "loan" => ("debit (withdrawal)", false, false, false, false),
        ("8", a) if a != "loan" => ("prenote for a debit (zero-amount test entry)", false, true, false, false),
        ("9", a) if a != "loan" => ("zero-amount debit carrying remittance data", false, false, true, false),
        _ => return None,
    };
    Some(TxCode { meaning: format!("{account} {what}"), credit, prenote, zero, ret })
}

fn service_class(code: &str) -> Option<&'static str> {
    Some(match code {
        "200" => "credits and debits",
        "220" => "credits only",
        "225" => "debits only",
        "280" => "automated accounting advices",
        _ => return None,
    })
}

fn sec_code(code: &str) -> Option<&'static str> {
    Some(match code {
        "PPD" => "prearranged payment or deposit to a consumer account (payroll, bills)",
        "CCD" => "corporate credit or debit between businesses",
        "CTX" => "corporate trade exchange, with remittance in addenda records",
        "WEB" => "consumer debit authorised online, or a person-to-person credit",
        "TEL" => "consumer debit authorised by telephone",
        "IAT" => "international ACH transaction",
        "CIE" => "customer-initiated credit (online bill payment)",
        "ARC" => "cheque converted at a lockbox",
        "BOC" => "cheque converted at the point of sale, back office",
        "POP" => "cheque converted at the point of purchase",
        "RCK" => "re-presented returned cheque",
        "POS" => "point-of-sale card purchase",
        "MTE" => "machine transfer (ATM)",
        "SHR" => "shared network card transaction",
        "XCK" => "destroyed cheque",
        "TRC" | "TRX" => "truncated cheques",
        "COR" => "notification of change or refused notification",
        "ENR" => "automated enrolment for federal government payments",
        "ACK" | "ATX" => "acknowledgement of a corporate credit",
        "ADV" => "automated accounting advice",
        "DNE" => "death notification from a government agency",
        _ => return None,
    })
}

fn return_reason(code: &str) -> Option<&'static str> {
    Some(match code {
        "R01" => "insufficient funds",
        "R02" => "account closed",
        "R03" => "no account, or the name and number do not match",
        "R04" => "invalid account number",
        "R05" => "consumer account debited with a business entry type, without authorisation",
        "R06" => "returned at the originating bank's request",
        "R07" => "authorisation revoked by the customer",
        "R08" => "payment stopped",
        "R09" => "uncollected funds",
        "R10" => "customer says the debit was not authorised",
        "R11" => "customer says the debit did not follow the authorisation's terms",
        "R12" => "account moved to another bank",
        "R13" => "invalid routing number",
        "R14" => "representative payee has died or cannot act",
        "R15" => "account holder or beneficiary has died",
        "R16" => "account frozen",
        "R17" => "entry could not be processed, or is suspected fraud",
        "R20" => "account does not allow this kind of transaction",
        "R23" => "credit refused by the receiver",
        "R24" => "duplicate entry",
        "R29" => "business customer says the debit was not authorised",
        "R31" => "late return agreed by the originating bank",
        _ => return None,
    })
}

fn change_code(code: &str) -> Option<&'static str> {
    Some(match code {
        "C01" => "account number is wrong or formatted wrongly",
        "C02" => "routing number is wrong",
        "C03" => "routing number and account number are wrong",
        "C05" => "transaction code is wrong (for example checking instead of savings)",
        "C06" => "account number and transaction code are wrong",
        "C07" => "routing number, account number and transaction code are wrong",
        "C09" => "individual identification number is wrong",
        "C13" => "addenda record format was wrong",
        "C14" => "the name on the account is wrong (federal government payments)",
        _ => return None,
    })
}

#[derive(Default)]
struct Batch {
    line: usize,
    header: Value,
    service: String,
    sec: String,
    company_id: String,
    odfi: String,
    number: String,
    entries: Vec<Value>,
    records: u64,
    hash: u64,
    debits: u64,
    credits: u64,
    last_trace: Option<u64>,
    checks: Vec<Value>,
    control: Option<Value>,
}

struct Ctx {
    problems: Vec<Value>,
    warnings: Vec<Value>,
}

impl Ctx {
    fn bad(&mut self, line: usize, msg: String) {
        self.problems.push(json!({ "line": line, "msg": msg }));
    }
    fn warn(&mut self, line: usize, msg: String) {
        self.warnings.push(json!({ "line": line, "msg": msg }));
    }
}

fn check(name: &str, pass: bool, detail: String) -> Value {
    json!({ "name": name, "pass": pass, "detail": detail })
}

fn lines(input: &str) -> Vec<String> {
    let text = input.trim_start_matches('\u{feff}');
    let mut v: Vec<String> = text.split('\n').map(|l| l.trim_end_matches('\r').to_string()).collect();
    while v.last().is_some_and(|l| l.trim().is_empty()) {
        v.pop();
    }
    // Some systems write the records with no line breaks at all.
    if v.len() == 1 && v[0].len() > 94 && v[0].len() % 94 == 0 && v[0].is_ascii() {
        let one = v.remove(0);
        v = one.as_bytes().chunks(94).map(|c| String::from_utf8_lossy(c).into_owned()).collect();
    }
    v
}

fn entry(line: &str, n: usize, b: &mut Batch, ctx: &mut Ctx) -> Value {
    let code = f(line, 2, 3);
    let rdfi = raw(line, 4, 11);
    let check_digit = raw(line, 12, 12);
    let amount_s = raw(line, 30, 39);
    let trace = raw(line, 80, 94);
    let iat = b.sec == "IAT";
    let (id, name, account) = if iat {
        ("", "", f(line, 40, 74))
    } else if b.sec == "CTX" {
        (f(line, 40, 54), f(line, 59, 74), f(line, 13, 29))
    } else if b.sec == "CIE" {
        (f(line, 55, 76), f(line, 40, 54), f(line, 13, 29))
    } else {
        (f(line, 40, 54), f(line, 55, 76), f(line, 13, 29))
    };
    let tc = tx_code(code);
    if tc.is_none() {
        ctx.bad(n, format!("transaction code {code:?} is not a valid ACH transaction code"));
    }
    match (num(rdfi), aba_check_digit(rdfi)) {
        (Some(r), Some(expect)) => {
            b.hash += r;
            let prefix = r / 1_000_000;
            if !matches!(prefix, 0..=12 | 21..=32 | 61..=72 | 80) {
                ctx.warn(n, format!("routing number {rdfi}{check_digit} starts with {prefix:02}, which ABA routing numbers do not use"));
            }
            if check_digit != expect.to_string() {
                ctx.bad(n, format!("routing number {rdfi}{check_digit} fails its check digit: the 9th digit should be {expect}"));
            }
        }
        _ => ctx.bad(n, format!("receiving bank routing number {rdfi:?} is not 8 digits")),
    }
    let amount = num(amount_s);
    match (amount, &tc) {
        (None, _) => ctx.bad(n, format!("amount {amount_s:?} is not 10 digits")),
        (Some(a), Some(t)) => {
            if t.credit { b.credits += a } else { b.debits += a }
            if (t.prenote || t.zero) && a != 0 {
                ctx.bad(n, format!("transaction code {code} must have a zero amount, but the amount is {}", money(a)));
            }
            if t.credit && b.service == "225" {
                ctx.bad(n, "a credit in a batch whose service class 225 allows debits only".into());
            }
            if !t.credit && b.service == "220" {
                ctx.bad(n, "a debit in a batch whose service class 220 allows credits only".into());
            }
        }
        _ => {}
    }
    let indicator = raw(line, 79, 79);
    if indicator != "0" && indicator != "1" {
        ctx.bad(n, format!("addenda record indicator must be 0 or 1, not {indicator:?}"));
    }
    match num(trace) {
        Some(t) => {
            if !b.odfi.is_empty() && &trace[..8] != b.odfi {
                ctx.warn(n, format!("trace number {trace} does not start with the originating bank's routing number {}", b.odfi));
            }
            if b.last_trace.is_some_and(|l| t <= l) {
                ctx.warn(n, format!("trace number {trace} is not higher than the one before it; trace numbers should go up within a batch"));
            }
            b.last_trace = Some(t);
        }
        None => ctx.bad(n, format!("trace number {trace:?} is not 15 digits")),
    }
    b.records += 1;
    json!({
        "line": n,
        "code": code,
        "code_meaning": tc.as_ref().map(|t| t.meaning.clone()),
        "credit": tc.as_ref().map(|t| t.credit),
        "routing": format!("{rdfi}{check_digit}"),
        "account": account,
        "amount": amount.map(money),
        "cents": amount,
        "id": id,
        "name": name,
        "discretionary": if iat { "" } else { f(line, 77, 78) },
        "addenda_indicator": indicator,
        "ctx_addenda_count": if b.sec == "CTX" { num(raw(line, 55, 58)) } else { None },
        "trace": trace,
        "addenda": [],
    })
}

fn addenda(line: &str, n: usize, b: &mut Batch, ctx: &mut Ctx) {
    let kind = f(line, 2, 3).to_string();
    b.records += 1;
    let Some(e) = b.entries.last_mut() else {
        ctx.bad(n, "an addenda record with no entry before it".into());
        return;
    };
    if e["addenda_indicator"] != "1" {
        ctx.bad(n, "addenda record follows an entry whose addenda indicator is 0".into());
    }
    let trace = e["trace"].as_str().unwrap_or("").to_string();
    let count = e["addenda"].as_array().map_or(0, |a| a.len());
    let mut a = json!({ "line": n, "type": kind });
    match kind.as_str() {
        "05" => {
            a["info"] = json!(f(line, 4, 83));
            let seq = num(raw(line, 84, 87));
            if seq != Some(count as u64 + 1) {
                ctx.bad(n, format!("addenda sequence number should be {}, not {:?}", count + 1, raw(line, 84, 87)));
            }
            if trace.len() == 15 && raw(line, 88, 94) != &trace[8..] {
                ctx.bad(n, format!("addenda's entry sequence number {} should match the last 7 digits of the entry's trace number ({})", raw(line, 88, 94), &trace[8..]));
            }
        }
        "99" => {
            let r = f(line, 4, 6);
            a["return_reason"] = json!(r);
            a["return_meaning"] = json!(return_reason(r));
            a["original_trace"] = json!(f(line, 7, 21));
            a["original_routing"] = json!(f(line, 28, 35));
            a["info"] = json!(f(line, 36, 79));
        }
        "98" => {
            let c = f(line, 4, 6);
            a["change_code"] = json!(c);
            a["change_meaning"] = json!(change_code(c));
            a["original_trace"] = json!(f(line, 7, 21));
            a["original_routing"] = json!(f(line, 28, 35));
            a["corrected_data"] = json!(f(line, 36, 64));
        }
        "10" => {
            a["info"] = json!(format!("payment type {} · receiver {}", f(line, 4, 6), f(line, 47, 81)));
            if e["name"] == "" {
                e["name"] = json!(f(line, 47, 81));
            }
        }
        "11" | "12" | "13" | "14" | "15" | "16" | "17" | "18" => a["info"] = json!(f(line, 4, 87)),
        _ => ctx.bad(n, format!("addenda type {kind:?} is not one ACH uses")),
    }
    e["addenda"].as_array_mut().unwrap().push(a);
}

fn close_batch(line: &str, n: usize, mut b: Batch, ctx: &mut Ctx) -> Batch {
    let service = f(line, 2, 4);
    let count = num(raw(line, 5, 10));
    let hash = num(raw(line, 11, 20));
    let debit = num(raw(line, 21, 32));
    let credit = num(raw(line, 33, 44));
    let company = f(line, 45, 54);
    let odfi = raw(line, 80, 87);
    let number = raw(line, 88, 94);
    let h = b.hash % HASH_MOD;
    let fmt = |v: Option<u64>| v.map_or("not a number".to_string(), |x| x.to_string());
    let money_opt = |v: Option<u64>| v.map_or("not a number".to_string(), money);
    b.checks = vec![
        check("Entry and addenda count", count == Some(b.records), format!("control says {}, batch has {}", fmt(count), b.records)),
        check("Entry hash", hash == Some(h), format!("control says {}, sum of routing numbers is {h}", fmt(hash))),
        check("Total debits", debit == Some(b.debits), format!("control says {}, entries add up to {}", money_opt(debit), money(b.debits))),
        check("Total credits", credit == Some(b.credits), format!("control says {}, entries add up to {}", money_opt(credit), money(b.credits))),
        check("Service class matches the batch header", service == b.service, format!("header {}, control {service}", b.service)),
        check("Company ID matches the batch header", company == b.company_id, format!("header {:?}, control {company:?}", b.company_id)),
        check("Batch number matches the batch header", number == b.number && odfi == b.odfi, format!("header {} / {}, control {number} / {odfi}", b.number, b.odfi)),
    ];
    if b.sec == "CTX" {
        for e in &b.entries {
            if let Some(want) = e["ctx_addenda_count"].as_u64() {
                let have = e["addenda"].as_array().map_or(0, |a| a.len()) as u64;
                if want != have {
                    ctx.bad(e["line"].as_u64().unwrap_or(0) as usize, format!("CTX entry says it has {want} addenda records, but {have} follow it"));
                }
            }
        }
    }
    for e in &b.entries {
        let have = e["addenda"].as_array().is_some_and(|a| !a.is_empty());
        if e["addenda_indicator"] == "1" && !have {
            ctx.bad(e["line"].as_u64().unwrap_or(0) as usize, "entry's addenda indicator is 1, but no addenda record follows it".into());
        }
    }
    b.control = Some(json!({ "line": n, "count": count, "hash": hash, "debits": debit.map(money), "credits": credit.map(money) }));
    b
}

fn batch_header(line: &str, n: usize, ctx: &mut Ctx) -> Batch {
    let service = f(line, 2, 4).to_string();
    let sec = f(line, 51, 53).to_string();
    let iat = sec == "IAT";
    if service_class(&service).is_none() {
        ctx.bad(n, format!("service class {service:?} is not one of 200, 220, 225 or 280"));
    }
    if sec_code(&sec).is_none() {
        ctx.bad(n, format!("entry class (SEC) code {sec:?} is not a known ACH entry class"));
    }
    let eff = raw(line, 70, 75);
    let effective = date(eff);
    if effective.is_none() {
        ctx.bad(n, format!("effective entry date {eff:?} is not a valid YYMMDD date"));
    }
    let odfi = raw(line, 80, 87).to_string();
    if !digits(&odfi) {
        ctx.bad(n, format!("originating bank routing number {odfi:?} is not 8 digits"));
    }
    let header = json!({
        "line": n,
        "service_class": service,
        "service_meaning": service_class(&service),
        "company_name": if iat { "" } else { f(line, 5, 20) },
        "discretionary": if iat { "" } else { f(line, 21, 40) },
        "company_id": f(line, 41, 50),
        "sec": sec,
        "sec_meaning": sec_code(&sec),
        "description": f(line, 54, 63),
        "descriptive_date": if iat { "" } else { f(line, 64, 69) },
        "effective_date": effective,
        "originator_status": raw(line, 79, 79),
        "odfi": odfi,
        "batch_number": raw(line, 88, 94),
        "iat": iat.then(|| json!({
            "foreign_exchange": f(line, 21, 22),
            "destination_country": f(line, 39, 40),
            "originating_currency": f(line, 64, 66),
            "destination_currency": f(line, 67, 69),
        })),
    });
    Batch {
        line: n,
        company_id: f(line, 41, 50).to_string(),
        number: raw(line, 88, 94).to_string(),
        service,
        sec,
        odfi,
        header,
        ..Default::default()
    }
}

fn batch_json(b: Batch) -> Value {
    json!({
        "line": b.line,
        "header": b.header,
        "entries": b.entries,
        "entry_count": b.entries.len(),
        "debits": money(b.debits),
        "credits": money(b.credits),
        "checks": b.checks,
        "control": b.control,
    })
}

pub fn view_str(input: &str) -> Value {
    let lines = lines(input);
    if lines.is_empty() {
        return json!({ "ok": false, "error": "the file is empty" });
    }
    if lines.len() > MAX_RECORDS {
        return json!({ "ok": false, "error": format!("the file has {} records; this viewer reads up to {MAX_RECORDS}", lines.len()) });
    }
    let mut ctx = Ctx { problems: vec![], warnings: vec![] };
    let mut header = Value::Null;
    let mut control = Value::Null;
    let mut file_checks: Vec<Value> = vec![];
    let mut batches: Vec<Value> = vec![];
    let mut cur: Option<Batch> = None;
    let (mut hash, mut debits, mut credits, mut records, mut entry_count) = (0u64, 0u64, 0u64, 0u64, 0u64);
    let mut nbatches = 0u64;
    let mut padding = 0usize;
    let mut after_control = false;

    for (i, l) in lines.iter().enumerate() {
        let n = i + 1;
        let len = l.chars().count();
        if !l.is_ascii() {
            ctx.bad(n, "the record contains characters outside plain ASCII; ACH files allow only ASCII".into());
        } else if len != 94 {
            ctx.bad(n, format!("the record has {len} characters; ACH records have exactly 94"));
        }
        let line: String = format!("{:<94}", l.chars().map(|c| if c.is_ascii() { c } else { '?' }).collect::<String>());
        let line = line.as_str();
        let kind = &line[..1];
        if after_control {
            if line.bytes().all(|b| b == b'9') {
                padding += 1;
            } else {
                ctx.bad(n, "a record after the file control record that is not padding (all 9s)".into());
            }
            continue;
        }
        match kind {
            "1" => {
                if i != 0 {
                    ctx.bad(n, "a file header record that is not the first record".into());
                }
                let created = raw(line, 24, 29);
                let dest = raw(line, 4, 13);
                if f(line, 2, 3) != "01" {
                    ctx.warn(n, format!("priority code is {:?}; it is normally 01", f(line, 2, 3)));
                }
                if raw(line, 35, 37) != "094" {
                    ctx.bad(n, format!("record size field says {:?}; it must be 094", raw(line, 35, 37)));
                }
                if raw(line, 38, 39) != "10" {
                    ctx.bad(n, format!("blocking factor says {:?}; it must be 10", raw(line, 38, 39)));
                }
                if raw(line, 40, 40) != "1" {
                    ctx.bad(n, format!("format code says {:?}; it must be 1", raw(line, 40, 40)));
                }
                if date(created).is_none() {
                    ctx.bad(n, format!("file creation date {created:?} is not a valid YYMMDD date"));
                }
                let d = dest.trim();
                if d.len() == 9 && digits(d) && aba_check_digit(&d[..8]).map(|c| c.to_string()) != Some(d[8..].to_string()) {
                    ctx.warn(n, format!("immediate destination {d} fails the routing number check digit"));
                }
                let t = raw(line, 30, 33);
                header = json!({
                    "line": n,
                    "destination": d,
                    "origin": raw(line, 14, 23).trim(),
                    "created": date(created),
                    "time": if digits(t) { format!("{}:{}", &t[..2], &t[2..]) } else { String::new() },
                    "file_id_modifier": raw(line, 34, 34),
                    "destination_name": f(line, 41, 63),
                    "origin_name": f(line, 64, 86),
                    "reference": f(line, 87, 94),
                });
            }
            "5" => {
                if header.is_null() && i == 0 {
                    ctx.bad(n, "the file does not start with a file header (1) record".into());
                }
                if let Some(b) = cur.take() {
                    ctx.bad(b.line, "batch has no batch control (8) record before the next batch header".into());
                    batches.push(batch_json(b));
                }
                cur = Some(batch_header(line, n, &mut ctx));
            }
            "6" => match cur.as_mut() {
                Some(b) => {
                    let e = entry(line, n, b, &mut ctx);
                    b.entries.push(e);
                }
                None => ctx.bad(n, "an entry record outside a batch".into()),
            },
            "7" => match cur.as_mut() {
                Some(b) => addenda(line, n, b, &mut ctx),
                None => ctx.bad(n, "an addenda record outside a batch".into()),
            },
            "8" => match cur.take() {
                Some(b) => {
                    let b = close_batch(line, n, b, &mut ctx);
                    hash += b.hash;
                    debits += b.debits;
                    credits += b.credits;
                    entry_count += b.records;
                    nbatches += 1;
                    batches.push(batch_json(b));
                }
                None => ctx.bad(n, "a batch control record with no batch header before it".into()),
            },
            "9" => {
                if let Some(b) = cur.take() {
                    ctx.bad(b.line, "batch has no batch control (8) record".into());
                    batches.push(batch_json(b));
                }
                if line.bytes().all(|b| b == b'9') && control.is_null() {
                    ctx.bad(n, "padding record (all 9s) before the file control record".into());
                    padding += 1;
                    continue;
                }
                let bc = num(raw(line, 2, 7));
                let blocks = num(raw(line, 8, 13));
                let count = num(raw(line, 14, 21));
                let h = num(raw(line, 22, 31));
                let d = num(raw(line, 32, 43));
                let c = num(raw(line, 44, 55));
                let fmt = |v: Option<u64>| v.map_or("not a number".to_string(), |x| x.to_string());
                let money_opt = |v: Option<u64>| v.map_or("not a number".to_string(), money);
                let expect_blocks = (lines.len() as u64).div_ceil(10);
                file_checks = vec![
                    check("Batch count", bc == Some(nbatches), format!("control says {}, file has {nbatches}", fmt(bc))),
                    check("Entry and addenda count", count == Some(entry_count), format!("control says {}, file has {entry_count}", fmt(count))),
                    check("Entry hash", h == Some(hash % HASH_MOD), format!("control says {}, sum of routing numbers is {}", fmt(h), hash % HASH_MOD)),
                    check("Total debits", d == Some(debits), format!("control says {}, entries add up to {}", money_opt(d), money(debits))),
                    check("Total credits", c == Some(credits), format!("control says {}, entries add up to {}", money_opt(c), money(credits))),
                    check("Block count", blocks == Some(expect_blocks), format!("control says {}, {} records make {expect_blocks} blocks of 10", fmt(blocks), lines.len())),
                ];
                control = json!({ "line": n, "batches": bc, "blocks": blocks, "count": count, "hash": h, "debits": d.map(money), "credits": c.map(money) });
                after_control = true;
            }
            _ => ctx.bad(n, format!("record type {kind:?} is not an ACH record type (1, 5, 6, 7, 8 or 9)")),
        }
        records += 1;
    }
    if let Some(b) = cur.take() {
        ctx.bad(b.line, "batch has no batch control (8) record".into());
        batches.push(batch_json(b));
    }
    if header.is_null() {
        ctx.bad(1, "the file has no file header (1) record".into());
    }
    if control.is_null() {
        ctx.bad(lines.len(), "the file has no file control (9) record".into());
    }
    if lines.len() % 10 != 0 {
        ctx.warn(lines.len(), format!("the file has {} records, not a multiple of 10; most banks expect it padded with records of 9s to complete the last block", lines.len()));
    }
    let entries: usize = batches.iter().map(|b| b["entry_count"].as_u64().unwrap_or(0) as usize).sum();
    let all_pass = batches.iter().flat_map(|b| b["checks"].as_array().cloned().unwrap_or_default()).chain(file_checks.iter().cloned()).all(|c| c["pass"] == true);
    let _ = records;
    json!({
        "ok": true,
        "valid": ctx.problems.is_empty() && all_pass,
        "records": lines.len(),
        "padding": padding,
        "header": header,
        "batches": batches,
        "entries": entries,
        "debits": money(debits),
        "credits": money(credits),
        "checks": file_checks,
        "control": control,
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

    // A synthetic file: invented companies, accounts and routing numbers with correct check digits.
    fn rec(parts: &[(&str, usize)]) -> String {
        let mut s = String::new();
        for (v, w) in parts {
            s.push_str(&format!("{:<w$}", v, w = *w)[..*w]);
        }
        assert_eq!(s.len(), 94, "{s}");
        s
    }
    fn zp(n: u64, w: usize) -> String {
        format!("{n:0w$}")
    }

    fn sample() -> Vec<String> {
        let odfi = "02888888";
        let mut v = vec![rec(&[("1", 1), ("01", 2), (" 028888880", 10), ("1234567890", 10), ("261228", 6), ("0900", 4), ("A", 1), ("094", 3), ("10", 2), ("1", 1), ("SAMPLE BANK", 23), ("EXAMPLE CO", 23), ("", 8)])];
        v.push(rec(&[("5", 1), ("200", 3), ("EXAMPLE CO", 16), ("", 20), ("1234567890", 10), ("PPD", 3), ("PAYROLL", 10), ("", 6), ("261230", 6), ("", 3), ("1", 1), (odfi, 8), ("0000001", 7)]));
        // Two credits and a debit to routing 12100035-8 and 02600959-3-style invented numbers.
        let ents = [("22", "12345678", 125000u64, "JANE SAMPLE", "1"), ("32", "23456789", 50050, "JOHN EXAMPLE", "0"), ("27", "12345678", 2000, "JANE SAMPLE", "0")];
        let mut hash = 0u64;
        let (mut d, mut c) = (0u64, 0u64);
        for (i, (code, rdfi, amt, name, ind)) in ents.iter().enumerate() {
            let cd = aba_check_digit(rdfi).unwrap().to_string();
            hash += rdfi.parse::<u64>().unwrap();
            if code.ends_with('7') { d += amt } else { c += amt }
            let trace = format!("{odfi}{}", zp(i as u64 + 1, 7));
            v.push(rec(&[("6", 1), (code, 2), (rdfi, 8), (&cd, 1), ("000111222333", 17), (&zp(*amt, 10), 10), ("EMP001", 15), (name, 22), ("", 2), (ind, 1), (&trace, 15)]));
            if *ind == "1" {
                v.push(rec(&[("7", 1), ("05", 2), ("DECEMBER PAY", 80), ("0001", 4), (&zp(i as u64 + 1, 7), 7)]));
            }
        }
        v.push(rec(&[("8", 1), ("200", 3), (&zp(4, 6), 6), (&zp(hash, 10), 10), (&zp(d, 12), 12), (&zp(c, 12), 12), ("1234567890", 10), ("", 19), ("", 6), (odfi, 8), ("0000001", 7)]));
        v.push(rec(&[("9", 1), (&zp(1, 6), 6), (&zp(1, 6), 6), (&zp(4, 8), 8), (&zp(hash, 10), 10), (&zp(d, 12), 12), (&zp(c, 12), 12), ("", 39)]));
        while v.len() % 10 != 0 {
            v.push("9".repeat(94));
        }
        v
    }

    #[test]
    fn valid_file_passes_every_check() {
        let r = view_str(&sample().join("\n"));
        assert_eq!(r["valid"], true, "{}", r);
        assert_eq!(r["entries"], 3);
        assert_eq!(r["credits"], "1750.50");
        assert_eq!(r["debits"], "20.00");
        assert_eq!(r["batches"][0]["entries"][0]["code_meaning"], "checking credit (deposit)");
        assert_eq!(r["batches"][0]["entries"][0]["addenda"][0]["info"], "DECEMBER PAY");
        assert_eq!(r["header"]["created"], "2026-12-28");
        assert_eq!(r["warnings"].as_array().unwrap().len(), 0, "{}", r["warnings"]);
    }

    #[test]
    fn crlf_and_no_line_breaks() {
        assert_eq!(view_str(&sample().join("\r\n"))["valid"], true);
        assert_eq!(view_str(&sample().concat())["valid"], true);
    }

    #[test]
    fn changed_amount_breaks_both_controls() {
        let mut v = sample();
        v[2] = v[2].replacen("0000125000", "0000125001", 1);
        let r = view_str(&v.join("\n"));
        assert_eq!(r["valid"], false);
        let failed: Vec<String> = r["batches"][0]["checks"].as_array().unwrap().iter().filter(|c| c["pass"] == false).map(|c| c["name"].as_str().unwrap().to_string()).collect();
        assert_eq!(failed, ["Total credits"]);
        assert!(r["checks"].as_array().unwrap().iter().any(|c| c["name"] == "Total credits" && c["pass"] == false));
    }

    #[test]
    fn bad_routing_check_digit_and_hash() {
        let mut v = sample();
        // Change the check digit of the second entry's routing number.
        let mut l: Vec<char> = v[4].chars().collect();
        l[11] = if l[11] == '0' { '1' } else { '0' };
        v[4] = l.into_iter().collect();
        let r = view_str(&v.join("\n"));
        assert!(r["problems"].to_string().contains("fails its check digit"), "{}", r["problems"]);
    }

    #[test]
    fn short_record_and_missing_control() {
        let mut v = sample();
        v[3].truncate(90);
        v.remove(6);
        let r = view_str(&v.join("\n"));
        let p = r["problems"].to_string();
        assert!(p.contains("has 90 characters"), "{p}");
        assert!(p.contains("no batch control"), "{p}");
    }

    #[test]
    fn prenote_must_be_zero_and_service_class() {
        let mut v = sample();
        v[1] = v[1].replacen("5200", "5220", 1);
        let r = view_str(&v.join("\n"));
        let p = r["problems"].to_string();
        assert!(p.contains("allows credits only"), "{p}");
        let mut v = sample();
        v[4] = v[4].replacen("632", "633", 1);
        assert!(view_str(&v.join("\n"))["problems"].to_string().contains("must have a zero amount"));
    }

    #[test]
    fn unpadded_file_warns_only() {
        let v: Vec<String> = sample().into_iter().filter(|l| !l.starts_with("9999")).collect();
        let r = view_str(&v.join("\n"));
        assert!(r["warnings"].to_string().contains("multiple of 10"));
        assert!(r["checks"].as_array().unwrap().iter().any(|c| c["name"] == "Block count"), "{}", r["checks"]);
    }

    #[test]
    fn return_addenda() {
        let line = rec(&[("7", 1), ("99", 2), ("R03", 3), ("028888880000001", 15), ("", 6), ("12345678", 8), ("", 44), ("028888880000009", 15)]);
        let mut b = Batch { sec: "PPD".into(), ..Default::default() };
        let mut ctx = Ctx { problems: vec![], warnings: vec![] };
        b.entries.push(json!({ "trace": "028888880000009", "addenda_indicator": "1", "addenda": [], "name": "X" }));
        addenda(&line, 1, &mut b, &mut ctx);
        assert_eq!(b.entries[0]["addenda"][0]["return_reason"], "R03");
        assert_eq!(b.entries[0]["addenda"][0]["return_meaning"], "no account, or the name and number do not match");
    }

    #[test]
    fn codes() {
        assert!(tx_code("55").is_some_and(|t| !t.credit));
        assert!(tx_code("57").is_none());
        assert!(tx_code("23").is_some_and(|t| t.prenote && t.credit));
        assert!(tx_code("29").is_some_and(|t| t.zero && !t.credit));
        assert_eq!(aba_check_digit("02888888"), Some(0));
        assert_eq!(date("260230"), None);
        assert_eq!(date("280229").as_deref(), Some("2028-02-29"));
    }

    #[test]
    fn unused_routing_prefix_warns() {
        let mut v = sample();
        // 45678901 with its right check digit: correct checksum, but 45 is not an ABA prefix.
        let cd = aba_check_digit("45678901").unwrap();
        v[4] = format!("{}{}{}{}", &v[4][..3], "45678901", cd, &v[4][12..]);
        let r = view_str(&v.join("\n"));
        assert!(r["warnings"].to_string().contains("starts with 45"), "{}", r["warnings"]);
    }

    #[test]
    fn not_ach() {
        let r = view_str("hello world");
        assert_eq!(r["valid"], false);
        assert!(r["problems"].to_string().contains("not an ACH record type"));
    }
}
