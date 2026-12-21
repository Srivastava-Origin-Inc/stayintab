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

fn statement(body: &Node) -> Value {
    let gh = body.child("GrpHdr");
    let mut warnings: Vec<String> = Vec::new();
    let stmts: Vec<Value> = body
        .all("Stmt")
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
        "kind": "camt.053",
        "header": { "message_id": gh.and_then(|g| g.text_at("MsgId")), "created": gh.and_then(|g| g.text_at("CreDtTm")) },
        "statements": stmts,
        "warnings": warnings,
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
        (Some("camt.053"), Some(b)) => statement(b),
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
        let r = view_str("<Document xmlns=\"urn:iso:std:iso:20022:tech:xsd:pain.001.001.09\"><X/></Document>");
        assert_eq!(r["kind"], "other");
        assert_eq!(r["tree"]["n"], "Document");
    }

    #[test]
    fn broken_xml() {
        assert_eq!(view_str("<Document><a></b></Document>")["ok"], false);
    }
}
