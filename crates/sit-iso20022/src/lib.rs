//! Offline ISO 20022 message viewer.
//!
//! Parses any ISO 20022 XML into a small tree, recognises the message from the `Document`
//! namespace, and for pacs.008, pacs.009 and camt.053 pulls out the fields people look for
//! plus a few arithmetic checks (counts, totals, opening + movements = closing balance).
//! Labels are our own plain-English descriptions; no standard text is reproduced.

use quick_xml::events::{BytesStart, Event};
use quick_xml::Reader;
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

const MAX_NODES: usize = 200_000;

#[derive(Debug, Default)]
pub struct Node {
    pub name: String,
    pub attrs: Vec<(String, String)>,
    pub text: String,
    pub children: Vec<Node>,
}

impl Node {
    pub fn child(&self, name: &str) -> Option<&Node> {
        self.children.iter().find(|c| c.name == name)
    }
    pub fn all<'a>(&'a self, name: &'a str) -> impl Iterator<Item = &'a Node> + 'a {
        self.children.iter().filter(move |c| c.name == name)
    }
    /// Follow a slash-separated path of local names.
    pub fn at(&self, path: &str) -> Option<&Node> {
        path.split('/').try_fold(self, |n, p| n.child(p))
    }
    pub fn text_at(&self, path: &str) -> Option<String> {
        self.at(path).map(|n| n.text.trim().to_string()).filter(|s| !s.is_empty())
    }
    pub fn attr(&self, name: &str) -> Option<&str> {
        self.attrs.iter().find(|(k, _)| k == name).map(|(_, v)| v.as_str())
    }
    fn to_json(&self) -> Value {
        let mut v = json!({ "n": self.name });
        if !self.attrs.is_empty() {
            v["a"] = Value::Object(self.attrs.iter().map(|(k, x)| (k.clone(), Value::String(x.clone()))).collect());
        }
        let t = self.text.trim();
        if !t.is_empty() {
            v["t"] = Value::String(t.to_string());
        }
        if !self.children.is_empty() {
            v["c"] = Value::Array(self.children.iter().map(Node::to_json).collect());
        }
        v
    }
}

fn local(name: &[u8]) -> String {
    let s = String::from_utf8_lossy(name);
    s.rsplit(':').next().unwrap_or(&s).to_string()
}

fn start_node(e: &BytesStart) -> Node {
    let attrs = e
        .attributes()
        .flatten()
        .map(|a| {
            let key = String::from_utf8_lossy(a.key.as_ref()).into_owned();
            let val = a.unescape_value().map(|c| c.into_owned()).unwrap_or_default();
            (key, val)
        })
        .collect();
    Node { name: local(e.name().as_ref()), attrs, ..Default::default() }
}

pub fn parse(input: &str) -> Result<Node, Value> {
    let mut reader = Reader::from_str(input);
    reader.config_mut().check_end_names = true;
    let mut stack: Vec<Node> = vec![Node::default()];
    let mut count = 0usize;
    let err = |pos: u64, msg: String| {
        let before = &input.as_bytes()[..(pos as usize).min(input.len())];
        let line = before.iter().filter(|&&b| b == b'\n').count() + 1;
        json!({ "ok": false, "error": msg, "line": line })
    };
    loop {
        match reader.read_event() {
            Ok(Event::Start(e)) => {
                count += 1;
                if count > MAX_NODES {
                    return Err(json!({ "ok": false, "error": "message too large for the viewer" }));
                }
                stack.push(start_node(&e));
            }
            Ok(Event::Empty(e)) => {
                count += 1;
                let n = start_node(&e);
                stack.last_mut().unwrap().children.push(n);
            }
            Ok(Event::Text(t)) => {
                let s = t.unescape().map_err(|e| err(reader.buffer_position(), e.to_string()))?;
                stack.last_mut().unwrap().text.push_str(&s);
            }
            Ok(Event::CData(t)) => {
                stack.last_mut().unwrap().text.push_str(&String::from_utf8_lossy(&t));
            }
            Ok(Event::End(_)) => {
                let n = stack.pop().unwrap();
                stack.last_mut().ok_or_else(|| err(reader.buffer_position(), "unexpected end tag".into()))?.children.push(n);
            }
            Ok(Event::Eof) => break,
            Ok(_) => {}
            Err(e) => return Err(err(reader.error_position(), e.to_string())),
        }
    }
    if stack.len() != 1 {
        return Err(json!({ "ok": false, "error": "document ended before all elements were closed" }));
    }
    let mut doc = stack.pop().unwrap();
    match doc.children.len() {
        1 => Ok(doc.children.remove(0)),
        0 => Err(json!({ "ok": false, "error": "no root element" })),
        _ => Err(json!({ "ok": false, "error": "more than one root element" })),
    }
}

/// Fixed-point amount with 5 decimal places, enough for ISO 20022 amounts.
fn amount(s: &str) -> Option<i128> {
    let s = s.trim();
    let (int, frac) = s.split_once('.').unwrap_or((s, ""));
    if int.is_empty() || frac.len() > 5 || !int.chars().all(|c| c.is_ascii_digit()) || !frac.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    let f = format!("{frac:0<5}");
    Some(int.parse::<i128>().ok()? * 100_000 + f.parse::<i128>().ok()?)
}

fn fmt_amount(v: i128) -> String {
    let sign = if v < 0 { "-" } else { "" };
    let v = v.abs();
    let int = v / 100_000;
    let frac = format!("{:05}", v % 100_000);
    let frac = frac.trim_end_matches('0');
    let frac = if frac.len() < 2 { format!("{frac:0<2}") } else { frac.to_string() };
    format!("{sign}{int}.{frac}")
}

fn amt_json(n: Option<&Node>) -> Value {
    match n {
        Some(n) => json!({ "value": n.text.trim(), "ccy": n.attr("Ccy") }),
        None => Value::Null,
    }
}

fn account(n: Option<&Node>) -> Option<String> {
    let n = n?;
    n.text_at("Id/IBAN").or_else(|| n.text_at("Id/Othr/Id"))
}

fn agent(n: Option<&Node>) -> Option<String> {
    let n = n?;
    n.text_at("FinInstnId/BICFI")
        .or_else(|| n.text_at("FinInstnId/BIC"))
        .or_else(|| n.text_at("FinInstnId/ClrSysMmbId/MmbId"))
        .or_else(|| n.text_at("FinInstnId/Nm"))
}

fn party(n: Option<&Node>, warnings: &mut Vec<String>, role: &str) -> Value {
    let Some(n) = n else { return Value::Null };
    // pacs.009 parties are agents; pacs.008 parties have a name and address.
    if let Some(bic) = n.text_at("FinInstnId/BICFI") {
        return json!({ "bic": bic });
    }
    let addr = n.child("PstlAdr");
    if let Some(a) = addr {
        let structured = a.children.iter().any(|c| c.name != "AdrLine");
        let lines = a.all("AdrLine").count();
        if !structured && lines > 0 {
            warnings.push(format!("{role} address is unstructured (address lines only); many schemes now expect a structured or hybrid address with at least town and country"));
        }
    }
    json!({
        "name": n.text_at("Nm"),
        "town": addr.and_then(|a| a.text_at("TwnNm")),
        "country": addr.and_then(|a| a.text_at("Ctry")),
    })
}

fn is_uetr(s: &str) -> bool {
    let b = s.as_bytes();
    b.len() == 36
        && [8, 13, 18, 23].iter().all(|&i| b[i] == b'-')
        && b[14] == b'4'
        && matches!(b[19], b'8' | b'9' | b'a' | b'b')
        && b.iter().enumerate().all(|(i, c)| [8, 13, 18, 23].contains(&i) || matches!(c, b'0'..=b'9' | b'a'..=b'f'))
}

fn credit_transfer(body: &Node, kind: &str) -> Value {
    let mut warnings = Vec::new();
    let gh = body.child("GrpHdr");
    let txs: Vec<&Node> = body.all("CdtTrfTxInf").collect();
    let mut total: Option<i128> = Some(0);
    let mut ccys: Vec<String> = Vec::new();
    let rows: Vec<Value> = txs
        .iter()
        .enumerate()
        .map(|(i, t)| {
            let amt = t.child("IntrBkSttlmAmt");
            match amt.and_then(|a| amount(&a.text)) {
                Some(v) => total = total.map(|x| x + v),
                None => {
                    total = None;
                    warnings.push(format!("transaction {}: settlement amount missing or not a valid amount", i + 1));
                }
            }
            if let Some(c) = amt.and_then(|a| a.attr("Ccy")) {
                if !ccys.iter().any(|x| x == c) {
                    ccys.push(c.to_string());
                }
            }
            let uetr = t.text_at("PmtId/UETR");
            if let Some(u) = &uetr {
                if !is_uetr(u) {
                    warnings.push(format!("transaction {}: UETR is not a lower-case version 4 UUID", i + 1));
                }
            }
            json!({
                "end_to_end_id": t.text_at("PmtId/EndToEndId"),
                "tx_id": t.text_at("PmtId/TxId"),
                "uetr": uetr,
                "amount": amt_json(amt),
                "settlement_date": t.text_at("IntrBkSttlmDt").or_else(|| gh.and_then(|g| g.text_at("IntrBkSttlmDt"))),
                "charges": t.text_at("ChrgBr"),
                "debtor": party(t.child("Dbtr"), &mut warnings, &format!("transaction {} debtor", i + 1)),
                "debtor_account": account(t.child("DbtrAcct")),
                "debtor_agent": agent(t.child("DbtrAgt")),
                "creditor_agent": agent(t.child("CdtrAgt")),
                "creditor": party(t.child("Cdtr"), &mut warnings, &format!("transaction {} creditor", i + 1)),
                "creditor_account": account(t.child("CdtrAcct")),
                "remittance": t.text_at("RmtInf/Ustrd"),
            })
        })
        .collect();
    let declared = gh.and_then(|g| g.text_at("NbOfTxs"));
    let mut checks = vec![];
    if let Some(d) = &declared {
        let pass = d.parse::<usize>().ok() == Some(txs.len());
        checks.push(json!({ "name": "Number of transactions matches header", "pass": pass,
                            "detail": format!("header says {d}, message has {}", txs.len()) }));
    }
    if let (Some(tot), Some(hdr)) = (total, gh.and_then(|g| g.child("TtlIntrBkSttlmAmt"))) {
        if let Some(h) = amount(&hdr.text) {
            checks.push(json!({ "name": "Header total equals sum of transactions", "pass": h == tot,
                                "detail": format!("header {}, sum {}", fmt_amount(h), fmt_amount(tot)) }));
        }
    }
    if ccys.len() > 1 {
        warnings.push(format!("transactions use more than one settlement currency: {}", ccys.join(", ")));
    }
    json!({
        "ok": true,
        "kind": kind,
        "header": {
            "message_id": gh.and_then(|g| g.text_at("MsgId")),
            "created": gh.and_then(|g| g.text_at("CreDtTm")),
            "transactions": declared,
            "settlement_method": gh.and_then(|g| g.text_at("SttlmInf/SttlmMtd")),
            "total": amt_json(gh.and_then(|g| g.child("TtlIntrBkSttlmAmt"))),
        },
        "transactions": rows,
        "checks": checks,
        "warnings": warnings,
    })
}

fn signed(n: &Node, path_amt: &str) -> Option<i128> {
    let v = amount(&n.at(path_amt)?.text)?;
    match n.text_at("CdtDbtInd").as_deref() {
        Some("DBIT") => Some(-v),
        _ => Some(v),
    }
}

fn statement(body: &Node, container: &str, kind: &str) -> Value {
    let gh = body.child("GrpHdr");
    let mut warnings: Vec<String> = Vec::new();
    let stmts: Vec<Value> = body
        .all(container)
        .map(|s| {
            let bals: Vec<Value> = s
                .all("Bal")
                .map(|b| {
                    json!({
                        "type": b.text_at("Tp/CdOrPrtry/Cd").or_else(|| b.text_at("Tp/CdOrPrtry/Prtry")),
                        "amount": amt_json(b.child("Amt")),
                        "sign": b.text_at("CdtDbtInd"),
                        "date": b.text_at("Dt/Dt").or_else(|| b.text_at("Dt/DtTm")),
                    })
                })
                .collect();
            let mut net: Option<i128> = Some(0);
            let (mut credits, mut debits) = (0usize, 0usize);
            let entries: Vec<Value> = s
                .all("Ntry")
                .map(|e| {
                    let status = e.text_at("Sts/Cd").or_else(|| e.text_at("Sts"));
                    let booked = status.as_deref().map_or(true, |x| x == "BOOK");
                    match (signed(e, "Amt"), booked) {
                        (Some(v), true) => net = net.map(|x| x + v),
                        (None, _) => net = None,
                        _ => {}
                    }
                    match e.text_at("CdtDbtInd").as_deref() {
                        Some("CRDT") => credits += 1,
                        Some("DBIT") => debits += 1,
                        _ => {}
                    }
                    json!({
                        "ref": e.text_at("NtryRef"),
                        "amount": amt_json(e.child("Amt")),
                        "sign": e.text_at("CdtDbtInd"),
                        "status": status,
                        "booking_date": e.text_at("BookgDt/Dt").or_else(|| e.text_at("BookgDt/DtTm")),
                        "value_date": e.text_at("ValDt/Dt").or_else(|| e.text_at("ValDt/DtTm")),
                        "servicer_ref": e.text_at("AcctSvcrRef"),
                        "end_to_end_id": e.text_at("NtryDtls/TxDtls/Refs/EndToEndId"),
                        "remittance": e.text_at("NtryDtls/TxDtls/RmtInf/Ustrd"),
                    })
                })
                .collect();
            let find = |code: &str| s.all("Bal").find(|b| b.text_at("Tp/CdOrPrtry/Cd").as_deref() == Some(code));
            let mut checks = vec![];
            match (find("OPBD").or_else(|| find("PRCD")), find("CLBD"), net) {
                (Some(o), Some(c), Some(n)) => {
                    if let (Some(ov), Some(cv)) = (signed(o, "Amt"), signed(c, "Amt")) {
                        checks.push(json!({
                            "name": "Opening balance + booked entries = closing balance",
                            "pass": ov + n == cv,
                            "detail": format!("{} + {} = {} (statement says {})", fmt_amount(ov), fmt_amount(n), fmt_amount(ov + n), fmt_amount(cv)),
                        }));
                    }
                }
                // Notifications (camt.054) carry no balances, and intraday reports (camt.052) often lack them.
                (None, _, _) | (_, None, _) if container != "Stmt" => {}
                (None, _, _) | (_, None, _) => warnings.push("statement lacks an opening (OPBD/PRCD) or closing (CLBD) booked balance, so it cannot be reconciled".into()),
                _ => warnings.push("an entry amount is missing or invalid, so the balance check was skipped".into()),
            }
            if let Some(n) = s.at("TxsSummry/TtlNtries/NbOfNtries") {
                let pass = n.text.trim().parse::<usize>().ok() == Some(entries.len());
                checks.push(json!({ "name": "Entry count matches summary", "pass": pass,
                                    "detail": format!("summary says {}, statement has {}", n.text.trim(), entries.len()) }));
            }
            json!({
                "id": s.text_at("Id"),
                "sequence": s.text_at("ElctrncSeqNb"),
                "created": s.text_at("CreDtTm"),
                "from": s.text_at("FrToDt/FrDtTm"),
                "to": s.text_at("FrToDt/ToDtTm"),
                "account": account(s.child("Acct")),
                "currency": s.text_at("Acct/Ccy"),
                "balances": bals,
                "entries": entries,
                "credits": credits,
                "debits": debits,
                "checks": checks,
            })
        })
        .collect();
    json!({
        "ok": true,
        "kind": kind,
        "container": container,
        "header": { "message_id": gh.and_then(|g| g.text_at("MsgId")), "created": gh.and_then(|g| g.text_at("CreDtTm")) },
        "statements": stmts,
        "warnings": warnings,
    })
}

/// Decimal places a currency allows. Most have two; these are the common exceptions.
fn ccy_decimals(ccy: &str) -> usize {
    match ccy {
        "JPY" | "KRW" | "CLP" | "ISK" | "VND" | "XOF" | "XAF" | "PYG" | "UGX" | "RWF" | "KMF" | "GNF" | "DJF" | "VUV" | "XPF" | "BIF" => 0,
        "BHD" | "KWD" | "OMR" | "JOD" | "TND" | "IQD" | "LYD" => 3,
        _ => 2,
    }
}

/// IBAN shape and mod-97 check digits (ISO 13616). Country lengths are left to the IBAN validator.
pub fn iban_ok(s: &str) -> bool {
    let s: String = s.chars().filter(|c| !c.is_whitespace()).collect::<String>().to_ascii_uppercase();
    let b = s.as_bytes();
    if !(15..=34).contains(&b.len()) || !b[..2].iter().all(u8::is_ascii_uppercase) || !b[2..4].iter().all(u8::is_ascii_digit) || !b.iter().all(u8::is_ascii_alphanumeric) {
        return false;
    }
    let mut rem: u32 = 0;
    for c in s[4..].chars().chain(s[..4].chars()) {
        let v = c.to_digit(36).unwrap();
        rem = if v >= 10 { (rem * 100 + v) % 97 } else { (rem * 10 + v) % 97 };
    }
    rem == 1
}

fn bic_ok(s: &str) -> bool {
    let b = s.as_bytes();
    (b.len() == 8 || b.len() == 11) && b[..6].iter().all(u8::is_ascii_uppercase) && b[6..].iter().all(|c| c.is_ascii_uppercase() || c.is_ascii_digit())
}

fn check(name: &str, pass: bool, detail: String) -> Value {
    json!({ "name": name, "pass": pass, "detail": detail })
}

/// Account checks shared by debtor and creditor accounts.
fn account_problems(n: Option<&Node>, who: &str, problems: &mut Vec<String>) {
    if let Some(i) = n.and_then(|a| a.text_at("Id/IBAN")) {
        if !iban_ok(&i) {
            problems.push(format!("{who} IBAN {i} fails its check digits or format"));
        }
    }
}

fn agent_problems(n: Option<&Node>, who: &str, problems: &mut Vec<String>) {
    if let Some(b) = n.and_then(|a| a.text_at("FinInstnId/BICFI").or_else(|| a.text_at("FinInstnId/BIC"))) {
        if !bic_ok(&b) {
            problems.push(format!("{who} BIC {b} is not 8 or 11 characters in BIC format"));
        }
    }
}

/// pain.001: a customer's credit transfer initiation, sent to its bank. One or more payment
/// information blocks (PmtInf), each with a debtor account, an execution date and transactions.
fn initiation(body: &Node) -> Value {
    let gh = body.child("GrpHdr");
    let mut warnings: Vec<String> = Vec::new();
    let mut problems: Vec<String> = Vec::new();
    let mut flat: Vec<Value> = Vec::new();
    let mut total: Option<i128> = Some(0);
    let mut count = 0usize;
    let mut seen: Vec<String> = Vec::new();
    let payments: Vec<Value> = body
        .all("PmtInf")
        .enumerate()
        .map(|(pi, p)| {
            let pid = p.text_at("PmtInfId").unwrap_or_else(|| format!("#{}", pi + 1));
            let exec = p.text_at("ReqdExctnDt/Dt").or_else(|| p.text_at("ReqdExctnDt/DtTm")).or_else(|| p.text_at("ReqdExctnDt"));
            match &exec {
                None => problems.push(format!("payment {pid}: no requested execution date (ReqdExctnDt)")),
                Some(d) if d.len() < 10 || !d.as_bytes()[..10].iter().enumerate().all(|(i, c)| if i == 4 || i == 7 { *c == b'-' } else { c.is_ascii_digit() }) => {
                    problems.push(format!("payment {pid}: execution date {d} is not in YYYY-MM-DD form"));
                }
                _ => {}
            }
            let debtor = p.text_at("Dbtr/Nm");
            if debtor.is_none() {
                problems.push(format!("payment {pid}: the debtor has no name"));
            }
            account_problems(p.child("DbtrAcct"), &format!("payment {pid}: debtor"), &mut problems);
            agent_problems(p.child("DbtrAgt"), &format!("payment {pid}: debtor agent"), &mut problems);
            let mut sub: Option<i128> = Some(0);
            let txs: Vec<Value> = p
                .all("CdtTrfTxInf")
                .enumerate()
                .map(|(ti, t)| {
                    count += 1;
                    let who = format!("payment {pid}, transaction {}", ti + 1);
                    let amt = t.at("Amt/InstdAmt").or_else(|| t.at("Amt/EqvtAmt/Amt"));
                    let ccy = amt.and_then(|a| a.attr("Ccy")).unwrap_or("").to_string();
                    match amt.and_then(|a| amount(&a.text)) {
                        Some(0) => problems.push(format!("{who}: the amount is zero")),
                        Some(v) => {
                            sub = sub.map(|x| x + v);
                            total = total.map(|x| x + v);
                            let places = amt.unwrap().text.trim().split_once('.').map_or(0, |(_, f)| f.len());
                            if !ccy.is_empty() && places > ccy_decimals(&ccy) {
                                problems.push(format!("{who}: amount {} has {places} decimal places; {ccy} allows {}", amt.unwrap().text.trim(), ccy_decimals(&ccy)));
                            }
                        }
                        None => {
                            sub = None;
                            total = None;
                            problems.push(format!("{who}: amount missing or not a valid amount"));
                        }
                    }
                    if amt.is_some() && ccy.is_empty() {
                        problems.push(format!("{who}: the amount has no currency (Ccy)"));
                    }
                    let e2e = t.text_at("PmtId/EndToEndId");
                    match &e2e {
                        None => problems.push(format!("{who}: no EndToEndId (use NOTPROVIDED if there is none)")),
                        Some(e) if e.chars().count() > 35 => problems.push(format!("{who}: EndToEndId is longer than 35 characters")),
                        Some(e) if e != "NOTPROVIDED" && seen.contains(e) => warnings.push(format!("{who}: EndToEndId {e} is used more than once")),
                        Some(e) => seen.push(e.clone()),
                    }
                    if t.text_at("Cdtr/Nm").is_none() {
                        problems.push(format!("{who}: the creditor has no name"));
                    }
                    if t.child("CdtrAcct").is_none() {
                        problems.push(format!("{who}: no creditor account (CdtrAcct)"));
                    }
                    account_problems(t.child("CdtrAcct"), &format!("{who}: creditor"), &mut problems);
                    agent_problems(t.child("CdtrAgt"), &format!("{who}: creditor agent"), &mut problems);
                    let cred = party(t.child("Cdtr"), &mut warnings, &format!("{who} creditor"));
                    let row = json!({
                        "payment": pid,
                        "end_to_end_id": e2e,
                        "instruction_id": t.text_at("PmtId/InstrId"),
                        "amount": amt_json(amt),
                        "execution_date": exec,
                        "debtor": debtor,
                        "debtor_account": account(p.child("DbtrAcct")),
                        "creditor": cred,
                        "creditor_account": account(t.child("CdtrAcct")),
                        "creditor_agent": agent(t.child("CdtrAgt")),
                        "charges": t.text_at("ChrgBr").or_else(|| p.text_at("ChrgBr")),
                        "remittance": t.text_at("RmtInf/Ustrd").or_else(|| t.text_at("RmtInf/Strd/CdtrRefInf/Ref")),
                    });
                    flat.push(row.clone());
                    row
                })
                .collect();
            if txs.is_empty() {
                problems.push(format!("payment {pid}: no transactions (CdtTrfTxInf)"));
            }
            let mut checks = vec![];
            if let Some(n) = p.text_at("NbOfTxs") {
                checks.push(check("Transactions match the payment's count", n.parse::<usize>().ok() == Some(txs.len()), format!("NbOfTxs says {n}, payment has {}", txs.len())));
            }
            if let (Some(c), Some(sum)) = (p.text_at("CtrlSum"), sub) {
                checks.push(check("Amounts match the payment's control sum", amount(&c) == Some(sum), format!("CtrlSum says {c}, amounts add up to {}", fmt_amount(sum))));
            }
            json!({
                "id": pid,
                "method": p.text_at("PmtMtd"),
                "execution_date": exec,
                "debtor": debtor,
                "debtor_account": account(p.child("DbtrAcct")),
                "debtor_agent": agent(p.child("DbtrAgt")),
                "service_level": p.text_at("PmtTpInf/SvcLvl/Cd"),
                "batch_booking": p.text_at("BtchBookg"),
                "transactions": txs,
                "checks": checks,
            })
        })
        .collect();
    let mut checks = vec![];
    match gh.and_then(|g| g.text_at("NbOfTxs")) {
        Some(n) => checks.push(check("Number of transactions matches header", n.parse::<usize>().ok() == Some(count), format!("header says {n}, message has {count}"))),
        None => problems.push("the group header has no NbOfTxs".into()),
    }
    if let (Some(c), Some(sum)) = (gh.and_then(|g| g.text_at("CtrlSum")), total) {
        checks.push(check("Header control sum equals sum of amounts", amount(&c) == Some(sum), format!("header {c}, sum {}", fmt_amount(sum))));
    }
    match gh.and_then(|g| g.text_at("MsgId")) {
        None => problems.push("the group header has no MsgId".into()),
        Some(m) if m.chars().count() > 35 => problems.push("MsgId is longer than 35 characters".into()),
        _ => {}
    }
    if payments.is_empty() {
        problems.push("the message has no payment information block (PmtInf)".into());
    }
    let all_pass = checks.iter().chain(payments.iter().flat_map(|p| p["checks"].as_array().unwrap().iter())).all(|c| c["pass"] == true);
    json!({
        "ok": true,
        "kind": "pain.001",
        "valid": problems.is_empty() && all_pass,
        "header": {
            "message_id": gh.and_then(|g| g.text_at("MsgId")),
            "created": gh.and_then(|g| g.text_at("CreDtTm")),
            "transactions": gh.and_then(|g| g.text_at("NbOfTxs")),
            "control_sum": gh.and_then(|g| g.text_at("CtrlSum")),
            "initiating_party": gh.and_then(|g| g.text_at("InitgPty/Nm")),
        },
        "payments": payments,
        "transactions": flat,
        "checks": checks,
        "problems": problems,
        "warnings": warnings,
    })
}

pub fn status_meaning(code: &str) -> Option<&'static str> {
    Some(match code {
        "RCVD" => "received",
        "ACTC" => "accepted after technical checks (syntax and format)",
        "ACCP" => "accepted after customer profile checks",
        "ACFC" => "accepted, funds checked",
        "ACWC" => "accepted with changes",
        "ACWP" => "accepted, not yet posted",
        "ACSP" => "accepted, settlement in process",
        "ACSC" => "accepted, settlement completed on the debtor side",
        "ACCC" => "accepted, settlement completed: credited to the creditor",
        "PART" => "partly accepted: some transactions were rejected",
        "PDNG" => "pending: further checks under way",
        "RJCT" => "rejected",
        "BLCK" => "blocked",
        "CANC" => "cancelled",
        _ => return None,
    })
}

pub fn reason_meaning(code: &str) -> Option<&'static str> {
    Some(match code {
        "AC01" => "account number is wrong",
        "AC03" => "creditor account number is not valid",
        "AC04" => "account is closed",
        "AC06" => "account is blocked",
        "AC13" => "debtor account type is not allowed",
        "AG01" => "this kind of transaction is not allowed on the account",
        "AG02" => "operation or bank code is not valid",
        "AM02" => "amount is above the allowed maximum",
        "AM04" => "insufficient funds",
        "AM05" => "duplicate payment",
        "AM09" => "amount is not the one agreed",
        "BE04" => "creditor address is missing or wrong",
        "BE05" => "the initiating party is not recognised",
        "CH03" => "requested execution date is too far in the future or the past",
        "CUST" => "cancelled at the customer's request",
        "DT01" => "a date is not valid",
        "DUPL" => "duplicate payment",
        "FF01" => "file or message format is not valid",
        "FOCR" => "returned after a cancellation request",
        "MD07" => "the account holder has died",
        "MS02" => "reason not given by the customer",
        "MS03" => "reason not given by the bank",
        "NARR" => "see the additional information",
        "RC01" => "BIC is not valid",
        "RR01" => "debtor account or identification missing for regulatory reasons",
        "RR02" => "debtor name or address missing for regulatory reasons",
        "RR03" => "creditor name or address missing for regulatory reasons",
        "RR04" => "regulatory reason",
        "TECH" => "technical problem",
        _ => return None,
    })
}

fn reasons(n: &Node) -> Vec<Value> {
    n.all("StsRsnInf")
        .map(|r| {
            let code = r.text_at("Rsn/Cd").or_else(|| r.text_at("Rsn/Prtry"));
            let info: Vec<String> = r.all("AddtlInf").map(|a| a.text.trim().to_string()).filter(|s| !s.is_empty()).collect();
            json!({ "code": code, "meaning": code.as_deref().and_then(reason_meaning), "info": info.join(" ") })
        })
        .collect()
}

/// pain.002 (bank to customer) and pacs.002 (bank to bank): the status of an earlier message.
fn status_report(body: &Node, kind: &str) -> Value {
    let gh = body.child("GrpHdr");
    let og = body.child("OrgnlGrpInfAndSts").or_else(|| body.child("OrgnlGrpInf"));
    let mut rows: Vec<Value> = vec![];
    let tx = |t: &Node, payment: Option<String>| {
        let st = t.text_at("TxSts");
        json!({
            "payment": payment,
            "end_to_end_id": t.text_at("OrgnlEndToEndId"),
            "instruction_id": t.text_at("OrgnlInstrId"),
            "tx_id": t.text_at("OrgnlTxId"),
            "uetr": t.text_at("OrgnlUETR"),
            "status": st,
            "status_meaning": st.as_deref().and_then(status_meaning),
            "reasons": reasons(t),
            "amount": amt_json(t.at("OrgnlTxRef/Amt/InstdAmt").or_else(|| t.at("OrgnlTxRef/IntrBkSttlmAmt"))),
            "creditor": t.text_at("OrgnlTxRef/Cdtr/Nm").or_else(|| t.text_at("OrgnlTxRef/Cdtr/Pty/Nm")),
        })
    };
    let mut payments = vec![];
    for p in body.all("OrgnlPmtInfAndSts") {
        let pid = p.text_at("OrgnlPmtInfId");
        let st = p.text_at("PmtInfSts");
        payments.push(json!({ "id": pid, "status": st, "status_meaning": st.as_deref().and_then(status_meaning), "reasons": reasons(p) }));
        for t in p.all("TxInfAndSts") {
            rows.push(tx(t, pid.clone()));
        }
    }
    for t in body.all("TxInfAndSts") {
        rows.push(tx(t, None));
    }
    let mut by_status: Vec<(String, usize)> = vec![];
    for r in &rows {
        let s = r["status"].as_str().unwrap_or("(none)").to_string();
        match by_status.iter_mut().find(|(k, _)| *k == s) {
            Some((_, n)) => *n += 1,
            None => by_status.push((s, 1)),
        }
    }
    let mut checks = vec![];
    if let Some(g) = og {
        for d in g.all("NbOfTxsPerSts") {
            if let (Some(n), Some(s)) = (d.text_at("DtldNbOfTxs"), d.text_at("DtldSts")) {
                let have = by_status.iter().find(|(k, _)| *k == s).map_or(0, |(_, n)| *n);
                checks.push(check(&format!("Count of {s} transactions matches the summary"), n.parse::<usize>().ok() == Some(have), format!("summary says {n}, report lists {have}")));
            }
        }
    }
    let gs = og.and_then(|g| g.text_at("GrpSts"));
    json!({
        "ok": true,
        "kind": kind,
        "header": { "message_id": gh.and_then(|g| g.text_at("MsgId")), "created": gh.and_then(|g| g.text_at("CreDtTm")) },
        "original": {
            "message_id": og.and_then(|g| g.text_at("OrgnlMsgId")),
            "message_type": og.and_then(|g| g.text_at("OrgnlMsgNmId")),
            "group_status": gs,
            "group_status_meaning": gs.as_deref().and_then(status_meaning),
            "reasons": og.map(reasons).unwrap_or_default(),
        },
        "payments": payments,
        "transactions": rows,
        "by_status": by_status.iter().map(|(k, n)| json!({ "status": k, "count": n, "meaning": status_meaning(k) })).collect::<Vec<_>>(),
        "checks": checks,
        "warnings": [],
    })
}

pub fn view_str(input: &str) -> Value {
    let root = match parse(input) {
        Ok(r) => r,
        Err(e) => return e,
    };
    // Messages may be wrapped in a business application header envelope; find the Document.
    fn find_doc(n: &Node) -> Option<&Node> {
        if n.name == "Document" {
            return Some(n);
        }
        n.children.iter().find_map(find_doc)
    }
    let doc = find_doc(&root).unwrap_or(&root);
    let ns = doc.attrs.iter().find(|(k, _)| k == "xmlns" || k.starts_with("xmlns:")).map(|(_, v)| v.clone()).unwrap_or_default();
    let id = ns.rsplit(':').next().unwrap_or("").to_string(); // e.g. pacs.008.001.08
    let body = doc.children.first();
    let mut out = match (id.get(..8), body) {
        (Some("pacs.008"), Some(b)) => credit_transfer(b, "pacs.008"),
        (Some("pacs.009"), Some(b)) => credit_transfer(b, "pacs.009"),
        (Some("camt.053"), Some(b)) => statement(b, "Stmt", "camt.053"),
        (Some("camt.054"), Some(b)) => statement(b, "Ntfctn", "camt.054"),
        (Some("camt.052"), Some(b)) => statement(b, "Rpt", "camt.052"),
        (Some("pain.001"), Some(b)) => initiation(b),
        (Some("pain.002"), Some(b)) => status_report(b, "pain.002"),
        (Some("pacs.002"), Some(b)) => status_report(b, "pacs.002"),
        _ => json!({ "ok": true, "kind": "other", "warnings": ["message type not summarised yet; showing the tree only"] }),
    };
    out["message_definition"] = Value::String(id);
    out["namespace"] = Value::String(ns);
    out["tree"] = doc.to_json();
    out
}

#[wasm_bindgen]
pub fn view(input: &str) -> String {
    view_str(input).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    // Synthetic messages written for these tests. Names, BICs and accounts are invented.
    const PACS008: &str = r#"<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pacs.008.001.08">
 <FIToFICstmrCdtTrf>
  <GrpHdr><MsgId>TEST-MSG-1</MsgId><CreDtTm>2026-12-01T10:00:00Z</CreDtTm><NbOfTxs>2</NbOfTxs>
   <TtlIntrBkSttlmAmt Ccy="CAD">150.25</TtlIntrBkSttlmAmt><IntrBkSttlmDt>2026-12-01</IntrBkSttlmDt>
   <SttlmInf><SttlmMtd>CLRG</SttlmMtd></SttlmInf></GrpHdr>
  <CdtTrfTxInf><PmtId><EndToEndId>E2E-1</EndToEndId><UETR>8a562c67-ca16-48ba-b074-65581be6f001</UETR></PmtId>
   <IntrBkSttlmAmt Ccy="CAD">100.00</IntrBkSttlmAmt><ChrgBr>SLEV</ChrgBr>
   <Dbtr><Nm>Example Debtor Ltd</Nm><PstlAdr><AdrLine>1 Test Street</AdrLine><AdrLine>Toronto</AdrLine></PstlAdr></Dbtr>
   <DbtrAcct><Id><Othr><Id>000123456789</Id></Othr></Id></DbtrAcct>
   <DbtrAgt><FinInstnId><BICFI>TESTCATTXXX</BICFI></FinInstnId></DbtrAgt>
   <CdtrAgt><FinInstnId><BICFI>DEMOCAT2XXX</BICFI></FinInstnId></CdtrAgt>
   <Cdtr><Nm>Example Creditor Inc</Nm><PstlAdr><TwnNm>Ottawa</TwnNm><Ctry>CA</Ctry></PstlAdr></Cdtr>
   <RmtInf><Ustrd>Invoice 42</Ustrd></RmtInf></CdtTrfTxInf>
  <CdtTrfTxInf><PmtId><EndToEndId>E2E-2</EndToEndId><UETR>NOT-A-UUID</UETR></PmtId>
   <IntrBkSttlmAmt Ccy="CAD">50.25</IntrBkSttlmAmt></CdtTrfTxInf>
 </FIToFICstmrCdtTrf>
</Document>"#;

    const CAMT053: &str = r#"<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.08"><BkToCstmrStmt>
 <GrpHdr><MsgId>STMT-1</MsgId><CreDtTm>2026-12-02T06:00:00Z</CreDtTm></GrpHdr>
 <Stmt><Id>S1</Id><Acct><Id><Othr><Id>ACC-1</Id></Othr></Id><Ccy>CAD</Ccy></Acct>
  <Bal><Tp><CdOrPrtry><Cd>OPBD</Cd></CdOrPrtry></Tp><Amt Ccy="CAD">1000.00</Amt><CdtDbtInd>CRDT</CdtDbtInd><Dt><Dt>2026-12-01</Dt></Dt></Bal>
  <Bal><Tp><CdOrPrtry><Cd>CLBD</Cd></CdOrPrtry></Tp><Amt Ccy="CAD">1075.50</Amt><CdtDbtInd>CRDT</CdtDbtInd><Dt><Dt>2026-12-01</Dt></Dt></Bal>
  <TxsSummry><TtlNtries><NbOfNtries>3</NbOfNtries></TtlNtries></TxsSummry>
  <Ntry><Amt Ccy="CAD">100.00</Amt><CdtDbtInd>CRDT</CdtDbtInd><Sts><Cd>BOOK</Cd></Sts></Ntry>
  <Ntry><Amt Ccy="CAD">24.50</Amt><CdtDbtInd>DBIT</CdtDbtInd><Sts><Cd>BOOK</Cd></Sts></Ntry>
  <Ntry><Amt Ccy="CAD">999.00</Amt><CdtDbtInd>CRDT</CdtDbtInd><Sts><Cd>PDNG</Cd></Sts></Ntry>
 </Stmt></BkToCstmrStmt></Document>"#;

    #[test]
    fn pacs008_summary_and_checks() {
        let r = view_str(PACS008);
        assert_eq!(r["kind"], "pacs.008", "{r}");
        assert_eq!(r["message_definition"], "pacs.008.001.08");
        assert_eq!(r["transactions"].as_array().unwrap().len(), 2);
        assert_eq!(r["transactions"][0]["debtor_agent"], "TESTCATTXXX");
        assert!(r["checks"].as_array().unwrap().iter().all(|c| c["pass"] == true), "{}", r["checks"]);
        let w = r["warnings"].to_string();
        assert!(w.contains("UETR"));
        assert!(w.contains("unstructured"));
    }

    #[test]
    fn camt053_reconciles_booked_entries_only() {
        let r = view_str(CAMT053);
        assert_eq!(r["kind"], "camt.053");
        let checks = &r["statements"][0]["checks"];
        assert_eq!(checks[0]["pass"], true, "{checks}");
        assert_eq!(checks[1]["pass"], true);
    }

    #[test]
    fn camt053_detects_mismatch() {
        let r = view_str(&CAMT053.replace("1075.50", "1075.51"));
        assert_eq!(r["statements"][0]["checks"][0]["pass"], false);
    }

    #[test]
    fn header_total_mismatch() {
        let r = view_str(&PACS008.replace(">150.25<", ">150.00<"));
        assert!(r["checks"].as_array().unwrap().iter().any(|c| c["pass"] == false));
    }

    #[test]
    fn amounts() {
        assert_eq!(amount("12.5"), Some(1_250_000));
        assert_eq!(amount("1,00"), None);
        assert_eq!(fmt_amount(-2_450_000), "-24.50");
        assert_eq!(fmt_amount(1_234_567), "12.34567");
    }

    #[test]
    fn unknown_message_still_shows_tree() {
        let r = view_str("<Document xmlns=\"urn:iso:std:iso:20022:tech:xsd:admi.002.001.01\"><X/></Document>");
        assert_eq!(r["kind"], "other");
        assert_eq!(r["tree"]["n"], "Document");
    }

    #[test]
    fn broken_xml() {
        assert_eq!(view_str("<Document><a></b></Document>")["ok"], false);
    }

    // IBANs built for these tests: invented bank codes (TEST, DEMO) with correct check digits.
    pub const PAIN001: &str = r#"<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.09"><CstmrCdtTrfInitn>
 <GrpHdr><MsgId>PAY-20261228-01</MsgId><CreDtTm>2026-12-28T09:00:00</CreDtTm><NbOfTxs>2</NbOfTxs><CtrlSum>1500.75</CtrlSum><InitgPty><Nm>Example Debtor Ltd</Nm></InitgPty></GrpHdr>
 <PmtInf><PmtInfId>BATCH-1</PmtInfId><PmtMtd>TRF</PmtMtd><NbOfTxs>2</NbOfTxs><CtrlSum>1500.75</CtrlSum>
  <ReqdExctnDt><Dt>2026-12-30</Dt></ReqdExctnDt>
  <Dbtr><Nm>Example Debtor Ltd</Nm></Dbtr><DbtrAcct><Id><IBAN>GB34TEST20201555555555</IBAN></Id></DbtrAcct>
  <DbtrAgt><FinInstnId><BICFI>TESTGB2LXXX</BICFI></FinInstnId></DbtrAgt>
  <CdtTrfTxInf><PmtId><EndToEndId>INV-42</EndToEndId></PmtId><Amt><InstdAmt Ccy="EUR">1250.00</InstdAmt></Amt>
   <CdtrAgt><FinInstnId><BICFI>DEMONL2AXXX</BICFI></FinInstnId></CdtrAgt><Cdtr><Nm>Example Creditor BV</Nm><PstlAdr><TwnNm>Utrecht</TwnNm><Ctry>NL</Ctry></PstlAdr></Cdtr>
   <CdtrAcct><Id><IBAN>NL93DEMO0123456789</IBAN></Id></CdtrAcct><RmtInf><Ustrd>Invoice 42</Ustrd></RmtInf></CdtTrfTxInf>
  <CdtTrfTxInf><PmtId><EndToEndId>INV-43</EndToEndId></PmtId><Amt><InstdAmt Ccy="EUR">250.75</InstdAmt></Amt>
   <Cdtr><Nm>Sample Supplies BV</Nm></Cdtr><CdtrAcct><Id><IBAN>NL05TEST0417164300</IBAN></Id></CdtrAcct></CdtTrfTxInf>
 </PmtInf></CstmrCdtTrfInitn></Document>"#;

    #[test]
    fn pain001_valid() {
        let r = view_str(PAIN001);
        assert_eq!(r["kind"], "pain.001", "{r}");
        assert_eq!(r["valid"], true, "{r}");
        assert_eq!(r["transactions"].as_array().unwrap().len(), 2);
        assert_eq!(r["payments"][0]["execution_date"], "2026-12-30");
    }

    #[test]
    fn pain001_problems() {
        let r = view_str(&PAIN001.replace("NL93DEMO0123456789", "NL93DEMO0123456788").replace(">250.75<", ">250.755<").replace("<CtrlSum>1500.75</CtrlSum><InitgPty>", "<CtrlSum>1500.00</CtrlSum><InitgPty>"));
        let p = r["problems"].to_string();
        assert!(p.contains("IBAN NL93DEMO0123456788 fails"), "{p}");
        assert!(p.contains("3 decimal places; EUR allows 2"), "{p}");
        assert!(r["checks"].as_array().unwrap().iter().any(|c| c["pass"] == false && c["name"].as_str().unwrap().contains("control sum")));
        assert_eq!(r["valid"], false);
        let r = view_str(&PAIN001.replace("INV-43", "INV-42"));
        assert!(r["warnings"].to_string().contains("used more than once"));
    }

    #[test]
    fn iban_check() {
        assert!(iban_ok("GB34 TEST 2020 1555 5555 55"));
        assert!(!iban_ok("GB33TEST20201555555555"));
    }

    pub const PAIN002: &str = r#"<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.002.001.10"><CstmrPmtStsRpt>
 <GrpHdr><MsgId>STS-1</MsgId><CreDtTm>2026-12-28T10:00:00</CreDtTm></GrpHdr>
 <OrgnlGrpInfAndSts><OrgnlMsgId>PAY-20261228-01</OrgnlMsgId><OrgnlMsgNmId>pain.001.001.09</OrgnlMsgNmId><GrpSts>PART</GrpSts>
  <NbOfTxsPerSts><DtldNbOfTxs>1</DtldNbOfTxs><DtldSts>ACCP</DtldSts></NbOfTxsPerSts>
  <NbOfTxsPerSts><DtldNbOfTxs>1</DtldNbOfTxs><DtldSts>RJCT</DtldSts></NbOfTxsPerSts></OrgnlGrpInfAndSts>
 <OrgnlPmtInfAndSts><OrgnlPmtInfId>BATCH-1</OrgnlPmtInfId>
  <TxInfAndSts><OrgnlEndToEndId>INV-42</OrgnlEndToEndId><TxSts>ACCP</TxSts></TxInfAndSts>
  <TxInfAndSts><OrgnlEndToEndId>INV-43</OrgnlEndToEndId><TxSts>RJCT</TxSts><StsRsnInf><Rsn><Cd>AC04</Cd></Rsn><AddtlInf>Account closed in 2025</AddtlInf></StsRsnInf>
   <OrgnlTxRef><Amt><InstdAmt Ccy="EUR">250.75</InstdAmt></Amt><Cdtr><Nm>Sample Supplies BV</Nm></Cdtr></OrgnlTxRef></TxInfAndSts>
 </OrgnlPmtInfAndSts></CstmrPmtStsRpt></Document>"#;

    #[test]
    fn pain002_status() {
        let r = view_str(PAIN002);
        assert_eq!(r["kind"], "pain.002");
        assert_eq!(r["original"]["group_status_meaning"], "partly accepted: some transactions were rejected");
        assert_eq!(r["transactions"][1]["reasons"][0]["meaning"], "account is closed");
        assert_eq!(r["transactions"][1]["payment"], "BATCH-1");
        assert!(r["checks"].as_array().unwrap().iter().all(|c| c["pass"] == true), "{}", r["checks"]);
        let r = view_str(&PAIN002.replace("<DtldNbOfTxs>1</DtldNbOfTxs><DtldSts>RJCT", "<DtldNbOfTxs>2</DtldNbOfTxs><DtldSts>RJCT"));
        assert!(r["checks"].as_array().unwrap().iter().any(|c| c["pass"] == false));
    }

    #[test]
    fn pacs002_status() {
        let x = r#"<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pacs.002.001.10"><FIToFIPmtStsRpt><GrpHdr><MsgId>S2</MsgId></GrpHdr>
          <TxInfAndSts><OrgnlEndToEndId>E1</OrgnlEndToEndId><OrgnlUETR>8a562c67-ca16-48ba-b074-65581be6f001</OrgnlUETR><TxSts>ACSC</TxSts></TxInfAndSts></FIToFIPmtStsRpt></Document>"#;
        let r = view_str(x);
        assert_eq!(r["kind"], "pacs.002");
        assert_eq!(r["transactions"][0]["status_meaning"], "accepted, settlement completed on the debtor side");
    }

    #[test]
    fn camt054_entries_without_balances() {
        let x = CAMT053.replace("camt.053", "camt.054").replace("BkToCstmrStmt", "BkToCstmrDbtCdtNtfctn").replace("<Stmt>", "<Ntfctn>").replace("</Stmt>", "</Ntfctn>");
        let x = x.split("<Bal>").next().unwrap().to_string() + "<Ntry>" + x.split_once("<Ntry>").unwrap().1;
        let r = view_str(&x);
        assert_eq!(r["kind"], "camt.054", "{r}");
        assert_eq!(r["statements"][0]["entries"].as_array().unwrap().len(), 3);
        assert_eq!(r["warnings"].as_array().unwrap().len(), 0, "{}", r["warnings"]);
    }

}
