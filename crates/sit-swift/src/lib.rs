//! SWIFT MT messages: statements (MT940, MT942, MT950) and customer payments (MT103).
//!
//! An MT message is a set of blocks, `{1:...}{2:...}{3:...}{4:...-}{5:...}`. Block 1 carries the
//! sender's address, block 2 the message type and the receiver, block 3 optional user headers
//! (including the UETR, field 121), and block 4 the text: one field per tag, written `:32A:`
//! followed by its value, which may run over several lines. People often paste only the text
//! block, so blocks are optional here.
//!
//! Amounts use a comma as the decimal mark (`1234,56`), dates are YYMMDD. Field names and code
//! descriptions are our own plain-English wording.

use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

const MAX_INPUT: usize = 20 * 1024 * 1024;

// ---------- Common pieces ----------

pub struct Field {
    pub tag: String,
    pub value: String,
    pub line: usize,
}

struct Msg {
    block1: Option<String>,
    block2: Option<String>,
    block3: Option<String>,
    fields: Vec<Field>,
}

/// Content of `{id:...}` blocks at the top level, with nested braces kept (block 3 and 5 nest).
fn top_blocks(s: &str) -> Vec<(String, String, usize)> {
    let b = s.as_bytes();
    let mut out = vec![];
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'{' {
            let start = i;
            let mut depth = 0;
            let mut j = i;
            while j < b.len() {
                match b[j] {
                    b'{' => depth += 1,
                    b'}' => {
                        depth -= 1;
                        if depth == 0 {
                            break;
                        }
                    }
                    _ => {}
                }
                j += 1;
            }
            let inner = &s[start + 1..j.min(s.len())];
            if let Some((id, rest)) = inner.split_once(':') {
                out.push((id.trim().to_string(), rest.to_string(), start + 1 + id.len() + 1));
            }
            i = j + 1;
        } else {
            i += 1;
        }
    }
    out
}

fn line_of(s: &str, offset: usize) -> usize {
    s.as_bytes()[..offset.min(s.len())].iter().filter(|&&c| c == b'\n').count() + 1
}

fn is_tag(t: &str) -> bool {
    let b = t.as_bytes();
    (2..=3).contains(&b.len()) && b[0].is_ascii_digit() && b[1].is_ascii_digit() && (b.len() == 2 || b[2].is_ascii_uppercase())
}

/// Fields of a text block. `first_line` is the input line the text starts on.
fn fields(text: &str, first_line: usize) -> Vec<Field> {
    let mut out: Vec<Field> = vec![];
    for (i, raw) in text.split('\n').enumerate() {
        let l = raw.trim_end_matches('\r');
        if let Some(rest) = l.strip_prefix(':') {
            if let Some((tag, value)) = rest.split_once(':') {
                if is_tag(tag) {
                    out.push(Field { tag: tag.to_string(), value: value.to_string(), line: first_line + i });
                    continue;
                }
            }
        }
        let t = l.trim();
        if t.is_empty() || t == "-" || t == "-}" || t == "$" {
            continue;
        }
        if let Some(f) = out.last_mut() {
            f.value.push('\n');
            f.value.push_str(l);
        }
    }
    out
}

/// Every message in the input: block form if any `{4:` appears, otherwise the whole text as fields.
fn messages(input: &str) -> Vec<Msg> {
    if !input.contains("{4:") {
        return vec![Msg { block1: None, block2: None, block3: None, fields: fields(input, 1) }];
    }
    let mut out = vec![];
    let mut cur = Msg { block1: None, block2: None, block3: None, fields: vec![] };
    for (id, content, at) in top_blocks(input) {
        match id.as_str() {
            "1" => {
                if !cur.fields.is_empty() || cur.block1.is_some() {
                    out.push(std::mem::replace(&mut cur, Msg { block1: None, block2: None, block3: None, fields: vec![] }));
                }
                cur.block1 = Some(content);
            }
            "2" => cur.block2 = Some(content),
            "3" => cur.block3 = Some(content),
            "4" => {
                let text = content.trim_end().trim_end_matches('-');
                cur.fields = fields(text, line_of(input, at));
                out.push(std::mem::replace(&mut cur, Msg { block1: None, block2: None, block3: None, fields: vec![] }));
            }
            _ => {}
        }
    }
    if !cur.fields.is_empty() {
        out.push(cur);
    }
    out
}

/// Amount with a decimal comma, as (value scaled by 10^5, number of decimals written).
pub fn amount(s: &str) -> Option<(i128, usize)> {
    let s = s.trim();
    let (int, frac) = s.split_once(',')?;
    if int.is_empty() || frac.len() > 5 || frac.contains(',') || !int.bytes().all(|b| b.is_ascii_digit()) || !frac.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let f = format!("{frac:0<5}");
    Some((int.parse::<i128>().ok()? * 100_000 + f.parse::<i128>().ok()?, frac.len()))
}

/// Decimal places a currency allows. Most have two; these are the common exceptions.
pub fn decimals(ccy: &str) -> usize {
    match ccy {
        "JPY" | "KRW" | "CLP" | "ISK" | "VND" | "XOF" | "XAF" | "PYG" | "UGX" | "RWF" | "KMF" | "GNF" | "DJF" | "VUV" | "XPF" | "BIF" => 0,
        "BHD" | "KWD" | "OMR" | "JOD" | "TND" | "IQD" | "LYD" => 3,
        _ => 2,
    }
}

pub fn fmt(v: i128, places: usize) -> String {
    let sign = if v < 0 { "-" } else { "" };
    let a = v.abs();
    let int = a / 100_000;
    if places == 0 {
        return format!("{sign}{int}");
    }
    let frac = format!("{:05}", a % 100_000);
    let mut frac = frac[..places.max(frac.trim_end_matches('0').len())].to_string();
    if frac.len() < places {
        frac = format!("{frac:0<places$}");
    }
    format!("{sign}{int}.{frac}")
}

fn date6(s: &str) -> Option<String> {
    if s.len() != 6 || !s.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let (y, m, d): (u32, u32, u32) = (s[..2].parse().ok()?, s[2..4].parse().ok()?, s[4..].parse().ok()?);
    let year = 2000 + y;
    let days = [31, if year % 4 == 0 { 29 } else { 28 }, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if !(1..=12).contains(&m) || d == 0 || d > days[(m - 1) as usize] {
        return None;
    }
    Some(format!("{year}-{m:02}-{d:02}"))
}

fn is_ccy(s: &str) -> bool {
    s.len() == 3 && s.bytes().all(|b| b.is_ascii_uppercase())
}

pub fn is_bic(s: &str) -> bool {
    let b = s.as_bytes();
    (b.len() == 8 || b.len() == 11)
        && b[..6].iter().all(|c| c.is_ascii_uppercase())
        && b[6..].iter().all(|c| c.is_ascii_uppercase() || c.is_ascii_digit())
}

/// Characters outside the SWIFT "X" character set, which MT text fields must keep to.
fn outside_x(s: &str) -> Vec<char> {
    let mut bad: Vec<char> = s
        .chars()
        .filter(|&c| !(c.is_ascii_alphanumeric() || "/-?:().,'+ \r\n".contains(c)))
        .collect();
    bad.sort();
    bad.dedup();
    bad
}

pub fn field_name(tag: &str) -> &'static str {
    match tag {
        "13C" => "Time indication",
        "13D" => "Date and time of the report",
        "20" => "Sender's reference",
        "21" => "Related reference",
        "23B" => "Bank operation code",
        "23E" => "Instruction code",
        "25" => "Account",
        "25P" => "Account and its owner's BIC",
        "26T" => "Transaction type code",
        "28C" => "Statement number / sequence",
        "32A" => "Value date, currency, settled amount",
        "33B" => "Currency and instructed amount",
        "34F" => "Floor limit",
        "36" => "Exchange rate",
        "50A" | "50F" | "50K" => "Ordering customer (payer)",
        "51A" => "Sending institution",
        "52A" | "52D" => "Ordering institution (payer's bank)",
        "53A" | "53B" | "53D" => "Sender's correspondent",
        "54A" | "54B" | "54D" => "Receiver's correspondent",
        "55A" | "55B" | "55D" => "Third reimbursement institution",
        "56A" | "56C" | "56D" => "Intermediary institution",
        "57A" | "57B" | "57C" | "57D" => "Account with institution (payee's bank)",
        "58A" | "58D" => "Beneficiary institution",
        "59" | "59A" | "59F" => "Beneficiary customer (payee)",
        "60F" => "Opening balance",
        "60M" => "Opening balance (continued statement)",
        "61" => "Statement line",
        "62F" => "Closing balance",
        "62M" => "Closing balance (continued on the next page)",
        "64" => "Closing available balance",
        "65" => "Forward available balance",
        "70" => "Remittance information",
        "71A" => "Details of charges",
        "71F" => "Sender's charges",
        "71G" => "Receiver's charges",
        "72" => "Sender to receiver information",
        "77B" => "Regulatory reporting",
        "77T" => "Envelope contents",
        "86" => "Information to account owner",
        "90C" => "Number and sum of credits",
        "90D" => "Number and sum of debits",
        _ => "",
    }
}

struct Ctx {
    problems: Vec<Value>,
    warnings: Vec<Value>,
}

impl Ctx {
    fn new() -> Self {
        Ctx { problems: vec![], warnings: vec![] }
    }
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

/// Sender and receiver BICs, message type and direction from blocks 1 and 2.
fn header(m: &Msg) -> Value {
    let mut h = json!({});
    if let Some(b1) = &m.block1 {
        // F01 + 12-character logical terminal (BIC8, terminal letter, branch) + session + sequence.
        if b1.len() >= 15 {
            let lt = &b1[3..15];
            h["sender"] = json!(format!("{}{}", &lt[..8], &lt[9..]));
        }
    }
    if let Some(b2) = &m.block2 {
        let b2 = b2.trim();
        if let Some(rest) = b2.strip_prefix('I') {
            h["direction"] = json!("input (sent to SWIFT)");
            h["type"] = json!(rest.get(..3));
            if let Some(lt) = rest.get(3..15) {
                h["receiver"] = json!(format!("{}{}", &lt[..8], &lt[9..]));
            }
        } else if let Some(rest) = b2.strip_prefix('O') {
            h["direction"] = json!("output (received from SWIFT)");
            h["type"] = json!(rest.get(..3));
            // O + type + input time (4) + MIR: date (6) + sender LT (12) + session + sequence.
            // In a received message, block 1 is the receiver's own address.
            if !h["sender"].is_null() {
                h["receiver"] = h["sender"].take();
            }
            if let Some(lt) = rest.get(13..25) {
                h["sender"] = json!(format!("{}{}", &lt[..8], &lt[9..]));
            }
        }
    }
    if let Some(b3) = &m.block3 {
        for (id, v, _) in top_blocks(b3) {
            match id.as_str() {
                "121" => h["uetr"] = json!(v),
                "119" => h["validation"] = json!(v),
                "111" => h["service_type"] = json!(v),
                "108" => h["mur"] = json!(v),
                _ => {}
            }
        }
    }
    h
}

fn is_uetr(s: &str) -> bool {
    let b = s.as_bytes();
    b.len() == 36
        && [8, 13, 18, 23].iter().all(|&i| b[i] == b'-')
        && b[14] == b'4'
        && matches!(b[19], b'8' | b'9' | b'a' | b'b')
        && b.iter().enumerate().all(|(i, c)| [8, 13, 18, 23].contains(&i) || c.is_ascii_digit() || (b'a'..=b'f').contains(c))
}

// ---------- Statements: MT940, MT942, MT950 ----------

struct Bal {
    mark: String,
    date: Option<String>,
    ccy: String,
    value: i128,
}

/// A balance field: D/C mark, date, currency, amount (60F, 62F, 64, 65).
fn balance(v: &str) -> Option<Bal> {
    let v = v.trim();
    let mark = v.get(..1)?;
    if mark != "C" && mark != "D" {
        return None;
    }
    let date = date6(v.get(1..7)?);
    let ccy = v.get(7..10)?;
    let (a, _) = amount(v.get(10..)?)?;
    Some(Bal { mark: mark.to_string(), date, ccy: ccy.to_string(), value: if mark == "D" { -a } else { a } })
}

/// Statement line, field 61: value date, optional entry date (MMDD), mark, optional funds code,
/// amount, transaction type, customer reference, optional //bank reference, optional details line.
fn statement_line(v: &str) -> Result<Value, String> {
    let (first, details) = v.split_once('\n').unwrap_or((v, ""));
    let s = first.trim_end();
    let b = s.as_bytes();
    let value_date = date6(s.get(..6).unwrap_or("")).ok_or("value date is not a valid YYMMDD date")?;
    let mut i = 6;
    let mut entry_date = None;
    if b.len() >= i + 4 && b[i..i + 4].iter().all(|c| c.is_ascii_digit()) {
        let (vy, vm): (i32, u32) = (value_date[..4].parse().unwrap(), value_date[5..7].parse().unwrap());
        let em: u32 = s[i..i + 2].parse().unwrap();
        let ed: u32 = s[i + 2..i + 4].parse().unwrap();
        let year = if vm == 12 && em == 1 { vy + 1 } else if vm == 1 && em == 12 { vy - 1 } else { vy };
        if !(1..=12).contains(&em) || !(1..=31).contains(&ed) {
            return Err("entry date is not a valid MMDD date".into());
        }
        entry_date = Some(format!("{year}-{em:02}-{ed:02}"));
        i += 4;
    }
    let mark = if s[i..].starts_with("RC") || s[i..].starts_with("RD") {
        &s[i..i + 2]
    } else if s[i..].starts_with('C') || s[i..].starts_with('D') {
        &s[i..i + 1]
    } else {
        return Err("debit/credit mark must be C, D, RC or RD".into());
    };
    i += mark.len();
    let mut funds = None;
    if i < b.len() && b[i].is_ascii_alphabetic() {
        funds = Some(&s[i..i + 1]);
        i += 1;
    }
    let start = i;
    while i < b.len() && (b[i].is_ascii_digit() || b[i] == b',') {
        i += 1;
    }
    let (value, places) = amount(&s[start..i]).ok_or("amount is missing or has no decimal comma")?;
    let ty = s.get(i..i + 4).ok_or("transaction type (such as NTRF) is missing")?;
    if !matches!(&ty[..1], "N" | "F" | "S") {
        return Err(format!("transaction type {ty:?} should start with N, F or S"));
    }
    i += 4;
    let rest = &s[i.min(s.len())..];
    let (cust, bank) = match rest.split_once("//") {
        Some((c, b)) => (c, b),
        None => (rest, ""),
    };
    let sign = match mark {
        "C" | "RD" => 1,
        _ => -1,
    };
    Ok(json!({
        "value_date": value_date,
        "entry_date": entry_date,
        "mark": mark,
        "reversal": mark.starts_with('R'),
        "funds_code": funds,
        "signed": (sign as i128) * value,
        "places": places,
        "type": ty,
        "customer_ref": cust,
        "bank_ref": bank,
        "details": details.trim(),
        "info": "",
    }))
}

fn count_sum(v: &str) -> Option<(u64, String, i128)> {
    let v = v.trim();
    let n_end = v.find(|c: char| !c.is_ascii_digit())?;
    let n: u64 = v[..n_end].parse().ok()?;
    let ccy = v.get(n_end..n_end + 3)?;
    let (a, _) = amount(v.get(n_end + 3..)?)?;
    Some((n, ccy.to_string(), a))
}

fn bal_json(b: &Bal) -> Value {
    json!({ "mark": b.mark, "date": b.date, "currency": b.ccy, "amount": fmt(b.value, decimals(&b.ccy)) })
}

/// A statement being read: its fields so far, entries, opening and closing balances, 90C/90D
/// totals (line, count, currency, amount, credit?) and the line it starts on.
type Open = (Value, Vec<Value>, Option<Bal>, Option<Bal>, Vec<(usize, u64, String, i128, bool)>, usize);

pub fn statement_str(input: &str) -> Value {
    if input.len() > MAX_INPUT {
        return json!({ "ok": false, "error": "the file is larger than 20 MB" });
    }
    let msgs = messages(input);
    let mut ctx = Ctx::new();
    let mut statements: Vec<Value> = vec![];
    let mut kind = String::new();
    for m in &msgs {
        let h = header(m);
        if let Some(t) = h["type"].as_str() {
            if kind.is_empty() {
                kind = format!("MT{t}");
            }
        }
        // Each :20: starts a statement (a file may hold many without block headers).
        let mut cur: Option<Open> = None;
        let finish = |c: Open, ctx: &mut Ctx, out: &mut Vec<Value>| {
            let (mut st, entries, open, close, sums, line) = c;
            let net: i128 = entries.iter().map(|e| e["signed"].as_i64().map(|x| x as i128).unwrap_or(0)).sum();
            let ccy = open.as_ref().or(close.as_ref()).map(|b| b.ccy.clone()).unwrap_or_default();
            let places = decimals(&ccy);
            let mut checks = vec![];
            match (&open, &close) {
                (Some(o), Some(c)) => {
                    if o.ccy != c.ccy {
                        ctx.bad(line, format!("opening balance is in {} but closing balance in {}", o.ccy, c.ccy));
                    } else {
                        checks.push(check(
                            "Opening balance + entries = closing balance",
                            o.value + net == c.value,
                            format!("{} + {} = {} (statement says {})", fmt(o.value, places), fmt(net, places), fmt(o.value + net, places), fmt(c.value, places)),
                        ));
                    }
                }
                _ if kind != "MT942" && !entries.is_empty() || open.is_some() || close.is_some() => {
                    ctx.warn(line, "statement lacks an opening (60F/60M) or closing (62F/62M) balance, so it cannot be reconciled".into());
                }
                _ => {}
            }
            for (_, n, c, total, credit) in &sums {
                let picked: Vec<&Value> = entries.iter().filter(|e| (e["signed"].as_i64().unwrap_or(0) >= 0) == *credit).collect();
                let s: i128 = picked.iter().map(|e| (e["signed"].as_i64().unwrap_or(0) as i128).abs()).sum();
                let name = if *credit { "Credits match field 90C" } else { "Debits match field 90D" };
                checks.push(check(name, *n == picked.len() as u64 && *total == s,
                    format!("field says {n} for {} {c}, entries are {} for {}", fmt(*total, places), picked.len(), fmt(s, places))));
            }
            let (credits, debits) = entries.iter().fold((0i128, 0i128), |(c, d), e| {
                let v = e["signed"].as_i64().unwrap_or(0) as i128;
                if v >= 0 { (c + v, d) } else { (c, d - v) }
            });
            let entries: Vec<Value> = entries
                .into_iter()
                .map(|mut e| {
                    let v = e["signed"].as_i64().unwrap_or(0) as i128;
                    e["amount"] = json!(fmt(v.abs(), places));
                    e["credit"] = json!(v >= 0);
                    e.as_object_mut().unwrap().remove("signed");
                    e
                })
                .collect();
            st["currency"] = json!(ccy);
            st["opening"] = open.as_ref().map(bal_json).unwrap_or(Value::Null);
            st["closing"] = close.as_ref().map(bal_json).unwrap_or(Value::Null);
            st["credits"] = json!(fmt(credits, places));
            st["debits"] = json!(fmt(debits, places));
            st["entry_count"] = json!(entries.len());
            st["entries"] = json!(entries);
            st["checks"] = json!(checks);
            st["opening_raw"] = json!(open.as_ref().map(|b| b.value.to_string()));
            st["closing_raw"] = json!(close.as_ref().map(|b| b.value.to_string()));
            out.push(st);
        };
        let mut last_was_61 = false;
        for f in &m.fields {
            if f.tag == "20" {
                if let Some(c) = cur.take() {
                    finish(c, &mut ctx, &mut statements);
                }
                cur = Some((json!({ "line": f.line, "reference": f.value.trim(), "sender": h["sender"], "info": "" }), vec![], None, None, vec![], f.line));
                last_was_61 = false;
                continue;
            }
            let Some(c) = cur.as_mut() else {
                ctx.bad(f.line, format!("field :{}: comes before the statement's reference field :20:", f.tag));
                continue;
            };
            let bad_chars = outside_x(&f.value);
            if !bad_chars.is_empty() {
                ctx.warn(f.line, format!("field :{}: has characters outside the SWIFT character set: {}", f.tag, bad_chars.iter().map(|c| c.to_string()).collect::<Vec<_>>().join(" ")));
            }
            match f.tag.as_str() {
                "21" => c.0["related"] = json!(f.value.trim()),
                "25" | "25P" => c.0["account"] = json!(f.value.trim().replace('\n', " ")),
                "28C" => c.0["number"] = json!(f.value.trim()),
                "13D" => c.0["created"] = json!(f.value.trim()),
                "34F" => c.0["floor_limit"] = json!(f.value.trim()),
                "60F" | "60M" => match balance(&f.value) {
                    Some(b) => c.2 = Some(b),
                    None => ctx.bad(f.line, format!("opening balance :{}: is not in the form C or D, YYMMDD date, currency, amount", f.tag)),
                },
                "62F" | "62M" => match balance(&f.value) {
                    Some(b) => c.3 = Some(b),
                    None => ctx.bad(f.line, format!("closing balance :{}: is not in the form C or D, YYMMDD date, currency, amount", f.tag)),
                },
                "64" => c.0["available"] = balance(&f.value).as_ref().map(bal_json).unwrap_or(Value::Null),
                "65" => {
                    if let Some(b) = balance(&f.value) {
                        if let Some(a) = c.0["forward"].as_array_mut() {
                            a.push(bal_json(&b));
                        } else {
                            c.0["forward"] = json!([bal_json(&b)]);
                        }
                    }
                }
                "61" => match statement_line(&f.value) {
                    Ok(mut e) => {
                        e["line"] = json!(f.line);
                        let ccy = c.2.as_ref().or(c.3.as_ref()).map(|b| b.ccy.clone()).unwrap_or_default();
                        if !ccy.is_empty() && e["places"].as_u64().unwrap_or(0) as usize > decimals(&ccy) {
                            ctx.warn(f.line, format!("amount has more decimal places than {ccy} uses"));
                        }
                        e.as_object_mut().unwrap().remove("places");
                        // Values beyond i64 are not realistic here; keep JSON simple.
                        let v = e["signed"].as_i64();
                        if v.is_none() {
                            ctx.bad(f.line, "amount is too large".into());
                        }
                        c.1.push(e);
                        last_was_61 = true;
                        continue;
                    }
                    Err(msg) => ctx.bad(f.line, format!("statement line :61: {msg}")),
                },
                "86" => {
                    let text = f.value.trim().replace('\n', " ");
                    if last_was_61 {
                        if let Some(e) = c.1.last_mut() {
                            e["info"] = json!(text);
                        }
                    } else {
                        c.0["info"] = json!(text);
                    }
                }
                "90D" | "90C" => match count_sum(&f.value) {
                    Some((n, ccy, a)) => c.4.push((f.line, n, ccy, a, f.tag == "90C")),
                    None => ctx.bad(f.line, format!(":{}: should be a count, currency and amount, such as 3EUR1250,00", f.tag)),
                },
                _ => {}
            }
            last_was_61 = false;
        }
        if let Some(c) = cur.take() {
            finish(c, &mut ctx, &mut statements);
        }
    }
    if kind.is_empty() {
        let has = |t: &str| msgs.iter().any(|m| m.fields.iter().any(|f| f.tag == t));
        kind = if has("90D") || has("90C") || has("13D") { "MT942".into() } else if has("60F") || has("60M") { "MT940".into() } else { String::new() };
    }
    if statements.is_empty() {
        return json!({ "ok": false, "error": "no statement found: a statement starts with its reference field :20:" });
    }
    // Consecutive statements of one account should chain: each opens where the last one closed.
    let mut chain = vec![];
    for w in statements.windows(2) {
        let (a, b) = (&w[0], &w[1]);
        if a["account"] == b["account"] && !a["closing_raw"].is_null() && !b["opening_raw"].is_null() {
            chain.push(check(
                &format!("Statement {} opens where {} closed", b["number"].as_str().unwrap_or("?"), a["number"].as_str().unwrap_or("?")),
                a["closing_raw"] == b["opening_raw"],
                format!("closing {} {}, next opening {} {}", a["closing"]["mark"].as_str().unwrap_or(""), a["closing"]["amount"].as_str().unwrap_or(""), b["opening"]["mark"].as_str().unwrap_or(""), b["opening"]["amount"].as_str().unwrap_or("")),
            ));
        }
    }
    for s in statements.iter_mut() {
        let o = s.as_object_mut().unwrap();
        o.remove("opening_raw");
        o.remove("closing_raw");
    }
    let all_pass = statements.iter().flat_map(|s| s["checks"].as_array().cloned().unwrap_or_default()).chain(chain.iter().cloned()).all(|c| c["pass"] == true);
    json!({
        "ok": true,
        "kind": kind,
        "valid": ctx.problems.is_empty() && all_pass,
        "statements": statements,
        "chain": chain,
        "problems": ctx.problems,
        "warnings": ctx.warnings,
    })
}

// ---------- Payments: MT103 (and any other message as a field list) ----------

/// A party or institution field, by option letter.
fn party(tag: &str, v: &str) -> Value {
    let lines: Vec<&str> = v.lines().map(|l| l.trim_end_matches('\r')).collect();
    let opt = tag.get(2..).unwrap_or("");
    let mut account = None;
    let mut rest: &[&str] = &lines;
    if let Some(first) = lines.first() {
        if first.starts_with('/') {
            account = Some(first.trim_start_matches('/').to_string());
            rest = &lines[1..];
        }
    }
    match opt {
        "A" => json!({ "account": account, "bic": rest.first().map(|s| s.trim()) }),
        "F" => {
            // Structured: numbered lines, 1/ name, 2/ address, 3/ country and town, others IDs.
            let mut name = vec![];
            let mut addr = vec![];
            let mut town = None;
            let mut other = vec![];
            let start = if account.is_none() && lines.first().is_some_and(|l| !l.starts_with(|c: char| c.is_ascii_digit())) {
                account = lines.first().map(|s| s.to_string());
                1
            } else if account.is_some() {
                1
            } else {
                0
            };
            for l in &lines[start.min(lines.len())..] {
                match l.split_once('/') {
                    Some(("1", x)) => name.push(x.to_string()),
                    Some(("2", x)) => addr.push(x.to_string()),
                    Some(("3", x)) => town = Some(x.to_string()),
                    _ => other.push(l.to_string()),
                }
            }
            json!({ "account": account, "name": name.join(" "), "address": addr, "country_town": town, "other": other })
        }
        _ => json!({
            "account": account,
            "name": rest.first().map(|s| s.trim()),
            "address": rest.iter().skip(1).map(|s| s.trim()).collect::<Vec<_>>(),
        }),
    }
}

fn party_label(p: &Value) -> String {
    let mut parts = vec![];
    for k in ["name", "bic"] {
        if let Some(s) = p[k].as_str() {
            if !s.is_empty() {
                parts.push(s.to_string());
            }
        }
    }
    if let Some(a) = p["account"].as_str() {
        parts.push(format!("account {a}"));
    }
    parts.join(" · ")
}

fn ccy_amount(v: &str) -> Option<(String, i128, usize)> {
    let v = v.trim();
    let ccy = v.get(..3)?;
    if !is_ccy(ccy) {
        return None;
    }
    let (a, p) = amount(v.get(3..)?)?;
    Some((ccy.to_string(), a, p))
}

pub fn message_str(input: &str) -> Value {
    if input.len() > MAX_INPUT {
        return json!({ "ok": false, "error": "the message is larger than 20 MB" });
    }
    let msgs = messages(input);
    let Some(m) = msgs.into_iter().find(|m| !m.fields.is_empty()) else {
        return json!({ "ok": false, "error": "no MT fields found: fields start with a tag such as :20:" });
    };
    let h = header(&m);
    let mut ctx = Ctx::new();
    let has = |t: &str| m.fields.iter().any(|f| f.tag == t);
    let get = |t: &str| m.fields.iter().find(|f| f.tag == t);
    let mut ty = h["type"].as_str().map(|t| format!("MT{t}")).unwrap_or_default();
    if ty.is_empty() && has("23B") && has("32A") {
        ty = "MT103".into();
    }
    let is103 = ty == "MT103";

    let mut list = vec![];
    for f in &m.fields {
        let bad = outside_x(&f.value);
        if !bad.is_empty() {
            ctx.bad(f.line, format!("field :{}: has characters SWIFT MT does not allow: {} (MT text allows letters, digits, space and / - ? : ( ) . , ' + only)", f.tag, bad.iter().map(|c| c.to_string()).collect::<Vec<_>>().join(" ")));
        }
        let lines: Vec<&str> = f.value.lines().collect();
        let (max_lines, width) = match f.tag.as_str() {
            "50K" | "59" | "52D" | "53D" | "54D" | "56D" | "57D" | "58D" | "50F" | "59F" => (5, 35),
            "70" => (4, 35),
            "72" | "77B" => (if f.tag == "72" { 6 } else { 3 }, 35),
            _ => (0, 0),
        };
        if max_lines > 0 {
            if lines.len() > max_lines {
                ctx.bad(f.line, format!("field :{}: has {} lines; it allows {max_lines}", f.tag, lines.len()));
            }
            for (i, l) in lines.iter().enumerate() {
                let n = l.trim_end_matches('\r').chars().count();
                if n > width {
                    ctx.bad(f.line + i, format!("line {} of field :{}: has {n} characters; lines are limited to {width}", i + 1, f.tag));
                }
            }
        }
        if f.tag.len() == 3 && f.tag.ends_with('A') && f.tag.as_str() != "32A" && f.tag.as_str() != "71A" {
            let p = party(&f.tag, &f.value);
            if let Some(b) = p["bic"].as_str() {
                if !is_bic(b) {
                    ctx.bad(f.line, format!("field :{}: should hold a BIC (8 or 11 characters), but has {b:?}", f.tag));
                }
            }
        }
        list.push(json!({ "tag": f.tag, "name": field_name(&f.tag), "value": f.value.trim_end(), "line": f.line }));
    }

    let mut summary = json!({});
    let mut checks = vec![];
    if is103 {
        let mandatory = [("20", &["20"][..]), ("23B", &["23B"]), ("32A", &["32A"]), ("50a", &["50A", "50F", "50K"]), ("59a", &["59", "59A", "59F"]), ("71A", &["71A"])];
        let missing: Vec<&str> = mandatory.iter().filter(|(_, alts)| !alts.iter().any(|t| has(t))).map(|(n, _)| *n).collect();
        checks.push(check("Mandatory fields present", missing.is_empty(), if missing.is_empty() { "20, 23B, 32A, 50a, 59a and 71A are all there".into() } else { format!("missing {}", missing.join(", ")) }));
        if let Some(f) = get("20") {
            let r = f.value.trim();
            if r.starts_with('/') || r.ends_with('/') || r.contains("//") || r.len() > 16 {
                ctx.bad(f.line, format!("sender's reference {r:?} must be at most 16 characters and must not start or end with / or contain //"));
            }
            summary["reference"] = json!(r);
        }
        if let Some(f) = get("23B") {
            let c = f.value.trim();
            if !matches!(c, "CRED" | "CRTS" | "SPAY" | "SPRI" | "SSTD") {
                ctx.bad(f.line, format!("bank operation code {c:?} should be CRED, CRTS, SPAY, SPRI or SSTD"));
            }
        }
        let mut settle_ccy = None;
        if let Some(f) = get("32A") {
            let v = f.value.trim();
            let d = date6(v.get(..6).unwrap_or(""));
            match (d, ccy_amount(v.get(6..).unwrap_or(""))) {
                (Some(d), Some((ccy, a, p))) => {
                    if p > decimals(&ccy) {
                        ctx.bad(f.line, format!("amount has {p} decimal places; {ccy} allows {}", decimals(&ccy)));
                    }
                    summary["value_date"] = json!(d);
                    summary["currency"] = json!(ccy);
                    summary["amount"] = json!(fmt(a, decimals(&ccy)));
                    settle_ccy = Some(ccy);
                }
                _ => ctx.bad(f.line, "field :32A: should be a YYMMDD date, a 3-letter currency and an amount with a decimal comma, such as 261228EUR1250,00".into()),
            }
        }
        let mut instructed_ccy = None;
        if let Some(f) = get("33B") {
            match ccy_amount(&f.value) {
                Some((ccy, a, _)) => {
                    summary["instructed"] = json!(format!("{} {ccy}", fmt(a, decimals(&ccy))));
                    instructed_ccy = Some(ccy);
                }
                None => ctx.bad(f.line, "field :33B: should be a currency and an amount, such as EUR1250,00".into()),
            }
        }
        let charges = get("71A").map(|f| f.value.trim().to_string());
        if let (Some(c), Some(f)) = (&charges, get("71A")) {
            if !matches!(c.as_str(), "BEN" | "OUR" | "SHA") {
                ctx.bad(f.line, format!("details of charges {c:?} should be BEN, OUR or SHA"));
            }
            summary["charges"] = json!(match c.as_str() {
                "OUR" => "OUR: the payer pays all charges",
                "SHA" => "SHA: payer and payee each pay their own bank's charges",
                "BEN" => "BEN: the payee pays all charges",
                _ => "",
            });
        }
        // Network rules between fields.
        let f71f = has("71F");
        let f71g = has("71G");
        if let (Some(s), Some(i)) = (&settle_ccy, &instructed_ccy) {
            checks.push(check("Exchange rate given when currencies differ", s == i || has("36"),
                if s == i { format!("both amounts are in {s}") } else if has("36") { format!("{i} to {s}, rate in field 36") } else { format!("33B is in {i} but 32A in {s}: field 36 is required") }));
        }
        if f71f || f71g {
            checks.push(check("Instructed amount given when charges are listed", has("33B"), if has("33B") { "33B is present".into() } else { "71F or 71G is present, so 33B is required".into() }));
        }
        match charges.as_deref() {
            Some("OUR") => checks.push(check("Charge fields fit OUR", !f71f, if f71f { "71F (sender's charges) is not allowed with OUR".into() } else { "no 71F, as OUR requires".into() })),
            Some("SHA") => checks.push(check("Charge fields fit SHA", !f71g, if f71g { "71G (receiver's charges) is not allowed with SHA".into() } else { "no 71G, as SHA requires".into() })),
            Some("BEN") => checks.push(check("Charge fields fit BEN", f71f && !f71g, if !f71f { "BEN needs at least one 71F (sender's charges)".into() } else if f71g { "71G is not allowed with BEN".into() } else { "71F present and no 71G, as BEN requires".into() })),
            _ => {}
        }
        if m.fields.iter().any(|f| f.tag.starts_with("56")) {
            let ok = m.fields.iter().any(|f| f.tag.starts_with("57"));
            checks.push(check("Payee's bank given when there is an intermediary", ok, if ok { "56a and 57a both present".into() } else { "56a (intermediary) is present, so 57a is required".into() }));
        }
        if m.block3.is_some() || m.block2.is_some() {
            match h["uetr"].as_str() {
                Some(u) => checks.push(check("UETR is a version 4 UUID in lower case", is_uetr(u), u.to_string())),
                None => ctx.warn(1, "no UETR (field 121 in block 3); the SWIFT network requires one on MT103".into()),
            }
        }
        for (key, tags) in [("ordering_customer", &["50A", "50F", "50K"][..]), ("beneficiary", &["59", "59A", "59F"]), ("ordering_institution", &["52A", "52D"]), ("intermediary", &["56A", "56C", "56D"]), ("account_with", &["57A", "57B", "57C", "57D"])] {
            if let Some(f) = tags.iter().find_map(|t| get(t)) {
                let p = party(&f.tag, &f.value);
                summary[key] = json!(party_label(&p));
                summary[format!("{key}_detail")] = p;
            }
        }
        if let Some(f) = get("70") {
            summary["remittance"] = json!(f.value.trim().replace('\n', " "));
        }
    }
    let all_pass = checks.iter().all(|c| c["pass"] == true);
    json!({
        "ok": true,
        "kind": if ty.is_empty() { "MT".to_string() } else { ty },
        "header": h,
        "valid": ctx.problems.is_empty() && all_pass,
        "fields": list,
        "summary": summary,
        "checks": checks,
        "problems": ctx.problems,
        "warnings": ctx.warnings,
    })
}

// ---------- MT103 to pacs.008 ----------

fn esc(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
}

fn looks_like_iban(s: &str) -> bool {
    let b = s.as_bytes();
    (15..=34).contains(&b.len()) && b[..2].iter().all(u8::is_ascii_uppercase) && b[2..4].iter().all(u8::is_ascii_digit) && b.iter().all(u8::is_ascii_alphanumeric)
}

fn acct_xml(tag: &str, account: Option<&str>, ind: &str) -> String {
    match account {
        Some(a) if !a.is_empty() => {
            let id = if looks_like_iban(a) { format!("<IBAN>{}</IBAN>", esc(a)) } else { format!("<Othr><Id>{}</Id></Othr>", esc(a)) };
            format!("{ind}<{tag}><Id>{id}</Id></{tag}>\n")
        }
        _ => String::new(),
    }
}

fn agent_xml(tag: &str, bic: Option<&str>, ind: &str) -> String {
    match bic {
        Some(b) if !b.is_empty() => format!("{ind}<{tag}><FinInstnId><BICFI>{}</BICFI></FinInstnId></{tag}>\n", esc(b)),
        _ => String::new(),
    }
}

/// A party (debtor or creditor) as pacs.008 XML, and a warning when only address lines are known.
fn party_xml(tag: &str, p: &Value, ind: &str, warnings: &mut Vec<String>, label: &str) -> String {
    if let Some(bic) = p["bic"].as_str() {
        return format!("{ind}<{tag}><Id><OrgId><AnyBIC>{}</AnyBIC></OrgId></Id></{tag}>\n", esc(bic));
    }
    let name = p["name"].as_str().unwrap_or("").trim().to_string();
    let lines: Vec<String> = p["address"].as_array().map(|a| a.iter().filter_map(|x| x.as_str()).filter(|x| !x.is_empty()).map(str::to_string).collect()).unwrap_or_default();
    let mut addr = String::new();
    if let Some(ct) = p["country_town"].as_str() {
        // 50F/59F line 3: country code, then town (and postcode).
        let (ctry, town) = ct.split_once('/').unwrap_or((ct, ""));
        for l in lines.iter().take(2) {
            addr.push_str(&format!("<AdrLine>{}</AdrLine>", esc(l)));
        }
        if !town.is_empty() {
            addr.push_str(&format!("<TwnNm>{}</TwnNm>", esc(town)));
        }
        addr.push_str(&format!("<Ctry>{}</Ctry>", esc(ctry)));
        addr = format!("<PstlAdr>{addr}</PstlAdr>");
    } else if !lines.is_empty() {
        let mut a = String::new();
        for l in lines.iter().take(3) {
            a.push_str(&format!("<AdrLine>{}</AdrLine>", esc(l)));
        }
        addr = format!("<PstlAdr>{a}</PstlAdr>");
        warnings.push(format!("{label}: the MT103 gives the address as free lines only, so it is copied as AdrLine. CBPR+ no longer accepts address lines alone since November 2026: add at least the town (TwnNm) and country (Ctry), or a fully structured address, before sending"));
    }
    if name.is_empty() {
        warnings.push(format!("{label}: no name found; pacs.008 needs one"));
    }
    format!("{ind}<{tag}><Nm>{}</Nm>{addr}</{tag}>\n", esc(&name))
}

pub fn to_pacs008_str(input: &str, created: &str) -> Value {
    let r = message_str(input);
    if r["ok"] != true {
        return r;
    }
    if r["kind"] != "MT103" {
        return json!({ "ok": false, "error": format!("this is {}, not an MT103; only MT103 converts to pacs.008 here", r["kind"].as_str().unwrap_or("not an MT message")) });
    }
    let field = |t: &str| r["fields"].as_array().unwrap().iter().find(|f| f["tag"] == t).and_then(|f| f["value"].as_str()).map(str::to_string);
    let s = &r["summary"];
    let h = &r["header"];
    let mut warnings: Vec<String> = vec![];
    let mut map: Vec<Value> = vec![];
    let mut note = |mt: &str, mx: &str| map.push(json!({ "mt": mt, "mx": mx }));
    let reference = s["reference"].as_str().unwrap_or("NOTPROVIDED").to_string();
    let ind = "      ";
    let mut x = String::new();
    x.push_str("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<Document xmlns=\"urn:iso:std:iso:20022:tech:xsd:pacs.008.001.08\">\n  <FIToFICstmrCdtTrf>\n    <GrpHdr>\n");
    x.push_str(&format!("      <MsgId>{}</MsgId>\n      <CreDtTm>{}</CreDtTm>\n      <NbOfTxs>1</NbOfTxs>\n      <SttlmInf><SttlmMtd>INDA</SttlmMtd></SttlmInf>\n    </GrpHdr>\n    <CdtTrfTxInf>\n", esc(&reference), esc(created)));
    note(":20: sender's reference", "GrpHdr/MsgId and PmtId/InstrId");
    let uetr = h["uetr"].as_str();
    // The MT103 has no separate end-to-end reference; CBPR+ guidance is NOTPROVIDED unless one was agreed.
    x.push_str(&format!("      <PmtId><InstrId>{}</InstrId><EndToEndId>NOTPROVIDED</EndToEndId>{}</PmtId>\n", esc(&reference), uetr.map(|u| format!("<UETR>{}</UETR>", esc(u))).unwrap_or_default()));
    note("(none)", "PmtId/EndToEndId = NOTPROVIDED");
    match uetr {
        Some(_) => note("block 3 {121:} UETR", "PmtId/UETR"),
        None => warnings.push("no UETR in block 3: pacs.008 on the SWIFT network requires one; generate a version 4 UUID".into()),
    }
    if let Some(c) = field("23B") {
        if c.trim() != "CRED" {
            warnings.push(format!("23B is {}; only CRED maps without manual review", c.trim()));
        }
    }
    match (s["amount"].as_str(), s["currency"].as_str(), s["value_date"].as_str()) {
        (Some(a), Some(c), Some(d)) => {
            x.push_str(&format!("      <IntrBkSttlmAmt Ccy=\"{}\">{}</IntrBkSttlmAmt>\n      <IntrBkSttlmDt>{}</IntrBkSttlmDt>\n", esc(c), esc(a), esc(d)));
            note(":32A: value date, currency, amount", "IntrBkSttlmDt, IntrBkSttlmAmt");
        }
        _ => warnings.push("field 32A is missing or invalid, so the settlement amount and date are missing".into()),
    }
    if let Some(i) = field("33B").and_then(|v| ccy_amount(&v)) {
        x.push_str(&format!("      <InstdAmt Ccy=\"{}\">{}</InstdAmt>\n", i.0, fmt(i.1, decimals(&i.0))));
        note(":33B: instructed amount", "InstdAmt");
    }
    if let Some(rate) = field("36") {
        x.push_str(&format!("      <XchgRate>{}</XchgRate>\n", esc(&rate.trim().replace(',', "."))));
        note(":36: exchange rate", "XchgRate");
    }
    let charges = match field("71A").as_deref().map(str::trim) {
        Some("OUR") => "DEBT",
        Some("BEN") => "CRED",
        _ => "SHAR",
    };
    x.push_str(&format!("      <ChrgBr>{charges}</ChrgBr>\n"));
    note(":71A: OUR / SHA / BEN", "ChrgBr DEBT / SHAR / CRED");
    for (tag, who) in [("71F", h["sender"].as_str()), ("71G", h["receiver"].as_str())] {
        for f in r["fields"].as_array().unwrap().iter().filter(|f| f["tag"] == tag) {
            if let Some((c, a, _)) = f["value"].as_str().and_then(ccy_amount) {
                x.push_str(&format!("      <ChrgsInf><Amt Ccy=\"{c}\">{}</Amt>{}</ChrgsInf>\n", fmt(a, decimals(&c)), who.map(|b| format!("<Agt><FinInstnId><BICFI>{}</BICFI></FinInstnId></Agt>", esc(b))).unwrap_or_default()));
            }
        }
    }
    if r["fields"].as_array().unwrap().iter().any(|f| f["tag"] == "71F" || f["tag"] == "71G") {
        note(":71F: / :71G: charges", "ChrgsInf");
    }
    x.push_str(&agent_xml("InstgAgt", h["sender"].as_str(), ind));
    x.push_str(&agent_xml("InstdAgt", h["receiver"].as_str(), ind));
    if h["sender"].is_null() || h["receiver"].is_null() {
        warnings.push("without blocks 1 and 2 the sending and receiving banks are unknown: add InstgAgt and InstdAgt".into());
    } else {
        note("blocks 1 and 2: sender, receiver", "InstgAgt, InstdAgt");
    }
    let empty = json!({});
    let dbtr = s.get("ordering_customer_detail").unwrap_or(&empty);
    x.push_str(&party_xml("Dbtr", dbtr, ind, &mut warnings, "debtor (50a)"));
    x.push_str(&acct_xml("DbtrAcct", dbtr["account"].as_str(), ind));
    note(":50a: ordering customer", "Dbtr, DbtrAcct");
    let dagent = s.get("ordering_institution_detail").and_then(|p| p["bic"].as_str()).or(h["sender"].as_str());
    x.push_str(&agent_xml("DbtrAgt", dagent, ind));
    note(":52A: ordering institution (or the sender)", "DbtrAgt");
    if let Some(b) = s.get("intermediary_detail").and_then(|p| p["bic"].as_str()) {
        x.push_str(&agent_xml("IntrmyAgt1", Some(b), ind));
        note(":56A: intermediary", "IntrmyAgt1");
    }
    let cagent = s.get("account_with_detail").and_then(|p| p["bic"].as_str()).or(h["receiver"].as_str());
    x.push_str(&agent_xml("CdtrAgt", cagent, ind));
    note(":57A: account with institution (or the receiver)", "CdtrAgt");
    for (k, t) in [("ordering_institution_detail", "52D"), ("intermediary_detail", "56C/56D"), ("account_with_detail", "57B/57C/57D")] {
        if s.get(k).is_some_and(|p| p["bic"].is_null()) {
            warnings.push(format!("{t} is given by name or code, not BIC; map it by hand"));
        }
    }
    let cdtr = s.get("beneficiary_detail").unwrap_or(&empty);
    x.push_str(&party_xml("Cdtr", cdtr, ind, &mut warnings, "creditor (59a)"));
    x.push_str(&acct_xml("CdtrAcct", cdtr["account"].as_str(), ind));
    note(":59a: beneficiary customer", "Cdtr, CdtrAcct");
    if let Some(i) = field("72") {
        warnings.push(format!("field 72 ({}) has no single pacs.008 home; review it and use InstrForNxtAgt or InstrForCdtrAgt as appropriate", i.replace('\n', " ")));
    }
    if let Some(rem) = field("70") {
        let text: String = rem.lines().map(str::trim).collect::<Vec<_>>().join(" ");
        x.push_str(&format!("      <RmtInf><Ustrd>{}</Ustrd></RmtInf>\n", esc(&text.chars().take(140).collect::<String>())));
        note(":70: remittance information", "RmtInf/Ustrd");
    }
    if field("77B").is_some() {
        warnings.push("field 77B (regulatory reporting) needs mapping to RgltryRptg by hand".into());
    }
    x.push_str("    </CdtTrfTxInf>\n  </FIToFICstmrCdtTrf>\n</Document>\n");
    json!({
        "ok": true,
        "xml": x,
        "mapping": map,
        "warnings": warnings,
        "source_problems": r["problems"],
        "source_valid": r["valid"],
        "reference": reference,
    })
}

#[wasm_bindgen]
pub fn to_pacs008(input: &str, created: &str) -> String {
    to_pacs008_str(input, created).to_string()
}

#[wasm_bindgen]
pub fn statement(input: &str) -> String {
    statement_str(input).to_string()
}

#[wasm_bindgen]
pub fn message(input: &str) -> String {
    message_str(input).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    // Synthetic messages written for these tests: BICs, accounts and names are invented.
    const MT940: &str = "{1:F01TESTGB2LAXXX0000000000}{2:O9401200261228DEMOBE22AXXX00000000002612281200N}{4:
:20:STMT-2026-12-28
:25:GB00TEST12345612345678
:28C:362/1
:60F:C261227EUR10000,00
:61:2612281228C1250,00NTRFINV-2026-042//BREF-1
:86:Payment from Example Debtor Ltd, invoice 42
:61:261228D274,50NMSCNONREF
:86:Card fees December
:61:261228RC100,00NTRFREVERSAL
:62F:C261228EUR10875,50
:64:C261228EUR10875,50
-}";

    #[test]
    fn mt940_reconciles() {
        let r = statement_str(MT940);
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(r["kind"], "MT940");
        let s = &r["statements"][0];
        assert_eq!(s["entry_count"], 3);
        assert_eq!(s["checks"][0]["pass"], true, "{}", s["checks"]);
        assert_eq!(s["entries"][0]["info"], "Payment from Example Debtor Ltd, invoice 42");
        assert_eq!(s["entries"][0]["entry_date"], "2026-12-28");
        assert_eq!(s["entries"][0]["bank_ref"], "BREF-1");
        assert_eq!(s["entries"][2]["credit"], false); // reversal of a credit is a debit
        assert_eq!(s["credits"], "1250.00");
        assert_eq!(s["debits"], "374.50");
        assert_eq!(r["valid"], true, "{r}");
        assert_eq!(r["statements"][0]["sender"], "DEMOBE22XXX");
    }

    #[test]
    fn mt940_mismatch_and_text_only() {
        let text_only = MT940.split_once("{4:").unwrap().1.replace("-}", "");
        let r = statement_str(&text_only.replace("10875,50\n:64", "10875,51\n:64"));
        assert_eq!(r["statements"][0]["checks"][0]["pass"], false);
        assert_eq!(r["kind"], "MT940");
    }

    #[test]
    fn statements_chain() {
        let second = MT940.replace("362/1", "363/1").replace(":60F:C261227EUR10000,00", ":60F:C261228EUR10875,50").replace("C261228EUR10875,50\n:64", "C261229EUR11751,00\n:64");
        let r = statement_str(&format!("{MT940}\n{second}"));
        assert_eq!(r["statements"].as_array().unwrap().len(), 2);
        assert_eq!(r["chain"][0]["pass"], true, "{}", r["chain"]);
        let broken = second.replace(":60F:C261228EUR10875,50", ":60F:C261228EUR10875,00").replace("11751,00", "11750,50");
        let r = statement_str(&format!("{MT940}\n{broken}"));
        assert_eq!(r["chain"][0]["pass"], false);
    }

    #[test]
    fn mt942_totals() {
        let t = ":20:INTRA-1\n:25:ACC1\n:28C:5/1\n:34F:EUR0,\n:13D:2612281015+0100\n:61:261228C100,00NTRFA\n:61:261228C50,00NTRFB\n:61:261228D20,00NTRFC\n:90D:1EUR20,00\n:90C:2EUR150,00\n";
        let r = statement_str(t);
        assert_eq!(r["kind"], "MT942");
        assert!(r["statements"][0]["checks"].as_array().unwrap().iter().all(|c| c["pass"] == true), "{r}");
        let r = statement_str(&t.replace("2EUR150,00", "2EUR151,00"));
        assert!(r["statements"][0]["checks"].as_array().unwrap().iter().any(|c| c["pass"] == false));
    }

    #[test]
    fn statement_line_errors() {
        assert!(statement_line("261228X100,00NTRF").is_err());
        assert!(statement_line("261228C100NTRF").is_err());
        let e = statement_line("2612280102CR1000,NCHKREF").unwrap();
        assert_eq!(e["funds_code"], "R");
        assert_eq!(e["entry_date"], "2027-01-02");
    }

    const MT103: &str = "{1:F01TESTGB2LAXXX0000000000}{2:I103DEMOBE22XXXXN}{3:{121:8a562c67-ca16-48ba-b074-65581be6f001}}{4:
:20:REF-2026-042
:23B:CRED
:32A:261228EUR1250,00
:33B:EUR1250,00
:50K:/GB00TEST12345612345678
EXAMPLE DEBTOR LTD
1 TEST STREET
LONDON
:52A:TESTGB2L
:57A:DEMOBE22
:59:/BE00DEMO000000000000
EXAMPLE CREDITOR SA
RUE DE L'EXEMPLE 2
BRUXELLES
:70:INVOICE 42
:71A:SHA
-}{5:{CHK:000000000000}}";

    #[test]
    fn mt103_reads_and_passes() {
        let r = message_str(MT103);
        assert_eq!(r["kind"], "MT103", "{r}");
        assert_eq!(r["valid"], true, "{r}");
        assert_eq!(r["header"]["sender"], "TESTGB2LXXX");
        assert_eq!(r["header"]["receiver"], "DEMOBE22XXX");
        assert_eq!(r["summary"]["amount"], "1250.00");
        assert_eq!(r["summary"]["beneficiary"], "EXAMPLE CREDITOR SA · account BE00DEMO000000000000");
        assert_eq!(r["summary"]["account_with"], "DEMOBE22");
    }

    #[test]
    fn mt103_rules() {
        let r = message_str(&MT103.replace(":71A:SHA", ":71A:SHA\n:71G:EUR5,00"));
        assert!(r["checks"].to_string().contains("71G (receiver's charges) is not allowed with SHA"), "{}", r["checks"]);
        let r = message_str(&MT103.replace(":33B:EUR1250,00", ":33B:USD1400,00"));
        assert!(r["checks"].to_string().contains("field 36 is required"));
        let r = message_str(&MT103.replace(":71A:SHA", ":71A:BEN"));
        assert!(r["checks"].to_string().contains("BEN needs at least one 71F"));
        let r = message_str(&MT103.replace(":23B:CRED\n", ""));
        assert!(r["checks"].to_string().contains("missing 23B"));
        let r = message_str(&MT103.replace(":52A:TESTGB2L\n", ":52A:TESTGB2L\n:56A:MIDLGB22\n").replace(":57A:DEMOBE22\n", ""));
        assert!(r["checks"].to_string().contains("57a is required"));
    }

    #[test]
    fn mt103_text_problems() {
        let r = message_str(&MT103.replace("EXAMPLE CREDITOR SA", "EXAMPLE CRÉDITOR & CO"));
        assert!(r["problems"].to_string().contains("& É"), "{}", r["problems"]);
        let r = message_str(&MT103.replace(":70:INVOICE 42", ":70:INVOICE 42 FOR SERVICES RENDERED IN DECEMBER 2026"));
        assert!(r["problems"].to_string().contains("limited to 35"));
        let r = message_str(&MT103.replace("261228EUR1250,00", "261228JPY1250,50").replace("EUR1250,00", "JPY1250,"));
        assert!(r["problems"].to_string().contains("JPY allows 0"), "{}", r["problems"]);
        let r = message_str(&MT103.replace("ca16-48ba", "CA16-48BA"));
        assert!(r["checks"].as_array().unwrap().iter().any(|c| c["name"].as_str().unwrap().starts_with("UETR") && c["pass"] == false));
        let r = message_str(&MT103.replace(":57A:DEMOBE22", ":57A:DEMOBE2"));
        assert!(r["problems"].to_string().contains("should hold a BIC"));
    }

    #[test]
    fn structured_party() {
        let p = party("59F", "/BE00DEMO000000000000\n1/EXAMPLE CREDITOR SA\n2/RUE DE L'EXEMPLE 2\n3/BE/BRUXELLES");
        assert_eq!(p["name"], "EXAMPLE CREDITOR SA");
        assert_eq!(p["country_town"], "BE/BRUXELLES");
        assert_eq!(p["account"], "BE00DEMO000000000000");
    }

    #[test]
    fn amounts() {
        assert_eq!(amount("1250,"), Some((125_000_000, 0)));
        assert_eq!(amount("1250.00"), None);
        assert_eq!(fmt(-27_450_000, 2), "-274.50");
        assert_eq!(fmt(125_000_000, 0), "1250");
        assert_eq!(fmt(123_456, 2), "1.23456");
    }

    #[test]
    fn nothing_found() {
        assert_eq!(statement_str("hello")["ok"], false);
        assert_eq!(message_str("hello")["ok"], false);
    }

    #[test]
    fn mt103_to_pacs008() {
        let r = to_pacs008_str(MT103, "2026-12-28T10:00:00Z");
        assert_eq!(r["ok"], true, "{r}");
        let x = r["xml"].as_str().unwrap();
        for want in [
            "<MsgId>REF-2026-042</MsgId>",
            "<UETR>8a562c67-ca16-48ba-b074-65581be6f001</UETR>",
            "<IntrBkSttlmAmt Ccy=\"EUR\">1250.00</IntrBkSttlmAmt>",
            "<IntrBkSttlmDt>2026-12-28</IntrBkSttlmDt>",
            "<ChrgBr>SHAR</ChrgBr>",
            "<InstgAgt><FinInstnId><BICFI>TESTGB2LXXX</BICFI>",
            "<Dbtr><Nm>EXAMPLE DEBTOR LTD</Nm><PstlAdr><AdrLine>1 TEST STREET</AdrLine><AdrLine>LONDON</AdrLine></PstlAdr></Dbtr>",
            "<DbtrAcct><Id><IBAN>GB00TEST12345612345678</IBAN></Id></DbtrAcct>",
            "<CdtrAgt><FinInstnId><BICFI>DEMOBE22</BICFI>",
            "<Nm>EXAMPLE CREDITOR SA</Nm>",
            "<RmtInf><Ustrd>INVOICE 42</Ustrd></RmtInf>",
        ] {
            assert!(x.contains(want), "missing {want} in\n{x}");
        }
        assert!(r["warnings"].to_string().contains("CBPR+ no longer accepts address lines alone"));
    }

    #[test]
    fn pacs008_structured_and_charges() {
        let mt = MT103.replace(":59:/BE00DEMO000000000000\nEXAMPLE CREDITOR SA\nRUE DE L'EXEMPLE 2\nBRUXELLES", ":59F:/BE00DEMO000000000000\n1/EXAMPLE CREDITOR SA\n2/RUE DE L'EXEMPLE 2\n3/BE/BRUXELLES")
            .replace(":71A:SHA", ":71A:BEN\n:71F:EUR10,00");
        let r = to_pacs008_str(&mt, "2026-12-28T10:00:00Z");
        let x = r["xml"].as_str().unwrap();
        assert!(x.contains("<Cdtr><Nm>EXAMPLE CREDITOR SA</Nm><PstlAdr><AdrLine>RUE DE L'EXEMPLE 2</AdrLine><TwnNm>BRUXELLES</TwnNm><Ctry>BE</Ctry></PstlAdr></Cdtr>"), "{x}");
        assert!(x.contains("<ChrgBr>CRED</ChrgBr>"));
        assert!(x.contains("<ChrgsInf><Amt Ccy=\"EUR\">10.00</Amt><Agt><FinInstnId><BICFI>TESTGB2LXXX</BICFI>"), "{x}");
        assert!(to_pacs008_str(":20:X\n:25:Y\n:28C:1/1\n:60F:C261228EUR1,00\n:62F:C261228EUR1,00", "t")["ok"] == false);
    }

}
