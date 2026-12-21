//! CSV viewer and converter.
//!
//! `view` parses CSV (delimiter detected or given), reports shape and problems, and returns the
//! first rows for display. `to_json` converts to an array of objects or arrays, optionally
//! inferring numbers and booleans. `from_json` turns an array of objects into CSV, flattening
//! nested objects into dotted column names.

use serde::Deserialize;
use serde_json::{json, Map, Value};
use wasm_bindgen::prelude::*;

pub mod ops;

#[derive(Deserialize, Default, Clone)]
#[serde(default)]
pub struct Opts {
    /// "auto", ",", ";", "\t" or "|"
    pub delimiter: Option<String>,
    /// First row is a header. Defaults to true.
    pub no_header: bool,
    /// For to_json: "objects" (default) or "arrays".
    pub shape: Option<String>,
    /// For to_json: turn numbers, true/false and empty cells into JSON types.
    pub infer: bool,
    /// For view: rows to return.
    pub preview: Option<usize>,
}

const CANDIDATES: [u8; 4] = [b',', b';', b'\t', b'|'];

/// Pick the delimiter that splits the first few lines into the most consistent, widest rows.
fn detect(input: &str) -> u8 {
    let sample: Vec<&str> = input.lines().filter(|l| !l.trim().is_empty()).take(10).collect();
    let mut best = (b',', 0usize, false);
    for d in CANDIDATES {
        let counts: Vec<usize> = sample
            .iter()
            .map(|l| {
                let mut in_q = false;
                l.bytes().filter(|&b| { if b == b'"' { in_q = !in_q; } !in_q && b == d }).count()
            })
            .collect();
        let first = counts.first().copied().unwrap_or(0);
        let consistent = first > 0 && counts.iter().all(|&c| c == first);
        if (consistent && !best.2) || (consistent == best.2 && first > best.1) {
            best = (d, first, consistent);
        }
    }
    best.0
}

fn delim(o: &Opts, input: &str) -> u8 {
    match o.delimiter.as_deref() {
        Some(",") => b',',
        Some(";") => b';',
        Some("\t") | Some("tab") => b'\t',
        Some("|") => b'|',
        _ => detect(input),
    }
}

fn delim_name(d: u8) -> &'static str {
    match d {
        b',' => "comma",
        b';' => "semicolon",
        b'\t' => "tab",
        _ => "pipe",
    }
}

pub(crate) struct Table {
    pub(crate) header: Vec<String>,
    pub(crate) rows: Vec<Vec<String>>,
    pub(crate) delimiter: u8,
    ragged: Vec<usize>,
}

pub(crate) fn read(input: &str, o: &Opts) -> Result<Table, Value> {
    let input = input.strip_prefix('\u{feff}').unwrap_or(input);
    let d = delim(o, input);
    let mut rdr = csv::ReaderBuilder::new().delimiter(d).has_headers(false).flexible(true).from_reader(input.as_bytes());
    let mut all: Vec<Vec<String>> = vec![];
    for rec in rdr.records() {
        match rec {
            Ok(r) => all.push(r.iter().map(str::to_string).collect()),
            Err(e) => {
                let line = e.position().map(|p| p.line()).unwrap_or(0);
                return Err(json!({ "ok": false, "error": e.to_string(), "line": line }));
            }
        }
    }
    if all.is_empty() {
        return Err(json!({ "ok": false, "error": "no rows found" }));
    }
    let width = all.iter().map(Vec::len).max().unwrap_or(0);
    let header: Vec<String> = if o.no_header {
        (1..=width).map(|i| format!("column{i}")).collect()
    } else {
        let mut h = all.remove(0);
        let mut seen = std::collections::HashMap::new();
        for (i, name) in h.iter_mut().enumerate() {
            if name.trim().is_empty() {
                *name = format!("column{}", i + 1);
            }
            let n = seen.entry(name.clone()).or_insert(0);
            *n += 1;
            if *n > 1 {
                *name = format!("{name}_{n}");
            }
        }
        while h.len() < width {
            h.push(format!("column{}", h.len() + 1));
        }
        h
    };
    let expected = header.len();
    let ragged = all.iter().enumerate().filter(|(_, r)| r.len() != expected).map(|(i, _)| i + if o.no_header { 1 } else { 2 }).collect();
    Ok(Table { header, rows: all, delimiter: d, ragged })
}

pub fn view_str(input: &str, o: &Opts) -> Value {
    let t = match read(input, o) { Ok(t) => t, Err(e) => return e };
    let preview = o.preview.unwrap_or(200);
    let empty = t.rows.iter().flatten().filter(|c| c.trim().is_empty()).count();
    let cols: Vec<Value> = t
        .header
        .iter()
        .enumerate()
        .map(|(i, name)| {
            let vals: Vec<&str> = t.rows.iter().filter_map(|r| r.get(i)).map(|s| s.trim()).filter(|s| !s.is_empty()).collect();
            let ty = if vals.is_empty() {
                "empty"
            } else if vals.iter().all(|v| infer(v).is_number()) {
                "number"
            } else if vals.iter().all(|v| matches!(v.to_ascii_lowercase().as_str(), "true" | "false")) {
                "boolean"
            } else {
                "text"
            };
            let mut distinct: Vec<&str> = vals.clone();
            distinct.sort_unstable();
            distinct.dedup();
            json!({ "name": name, "type": ty, "filled": vals.len(), "distinct": distinct.len() })
        })
        .collect();
    let mut warnings = vec![];
    if !t.ragged.is_empty() {
        let lines: Vec<String> = t.ragged.iter().take(10).map(|l| l.to_string()).collect();
        let n = t.ragged.len();
        warnings.push(format!(
            "{n} {} a different number of fields than the header ({} {}{})",
            if n == 1 { "row has" } else { "rows have" },
            if n == 1 { "line" } else { "lines" },
            lines.join(", "),
            if n > 10 { ", …" } else { "" }
        ));
    }
    json!({
        "ok": true,
        "delimiter": delim_name(t.delimiter),
        "columns": cols,
        "header": t.header,
        "rows": t.rows.iter().take(preview).collect::<Vec<_>>(),
        "total_rows": t.rows.len(),
        "empty_cells": empty,
        "warnings": warnings,
    })
}

/// Numbers without leading zeros (so IDs like 00123 stay text), true/false, empty → null.
fn infer(s: &str) -> Value {
    let t = s.trim();
    if t.is_empty() {
        return Value::Null;
    }
    match t {
        "true" | "TRUE" | "True" => return Value::Bool(true),
        "false" | "FALSE" | "False" => return Value::Bool(false),
        _ => {}
    }
    let digits = t.trim_start_matches('-');
    let leading_zero = digits.len() > 1 && digits.starts_with('0') && !digits.starts_with("0.");
    if !leading_zero && digits.chars().next().is_some_and(|c| c.is_ascii_digit()) && t.len() < 16 {
        if let Ok(i) = t.parse::<i64>() {
            return Value::from(i);
        }
        if let Ok(f) = t.parse::<f64>() {
            if f.is_finite() && !t.contains(['e', 'E']) {
                return serde_json::Number::from_f64(f).map(Value::Number).unwrap_or_else(|| Value::String(s.into()));
            }
        }
    }
    Value::String(s.to_string())
}

pub fn to_json_str(input: &str, o: &Opts) -> Value {
    let t = match read(input, o) { Ok(t) => t, Err(e) => return e };
    let cell = |s: &String| if o.infer { infer(s) } else { Value::String(s.clone()) };
    let out: Vec<Value> = if o.shape.as_deref() == Some("arrays") {
        let mut v = vec![Value::Array(t.header.iter().map(|h| Value::String(h.clone())).collect())];
        v.extend(t.rows.iter().map(|r| Value::Array(r.iter().map(cell).collect())));
        v
    } else {
        t.rows
            .iter()
            .map(|r| {
                let mut m = Map::new();
                for (i, h) in t.header.iter().enumerate() {
                    m.insert(h.clone(), r.get(i).map(cell).unwrap_or(Value::Null));
                }
                Value::Object(m)
            })
            .collect()
    };
    json!({ "ok": true, "output": serde_json::to_string_pretty(&out).unwrap(), "rows": t.rows.len() })
}

fn flatten(prefix: &str, v: &Value, out: &mut Map<String, Value>) {
    match v {
        Value::Object(m) if !m.is_empty() => {
            for (k, x) in m {
                let key = if prefix.is_empty() { k.clone() } else { format!("{prefix}.{k}") };
                flatten(&key, x, out);
            }
        }
        _ => {
            out.insert(prefix.to_string(), v.clone());
        }
    }
}

pub fn from_json_str(input: &str, delimiter: &str) -> Value {
    let v: Value = match serde_json::from_str(input) {
        Ok(v) => v,
        Err(e) => return json!({ "ok": false, "error": e.to_string() }),
    };
    let items: Vec<Value> = match v {
        Value::Array(a) => a,
        Value::Object(_) => vec![v],
        _ => return json!({ "ok": false, "error": "JSON must be an array of objects (or one object)" }),
    };
    let mut rows: Vec<Map<String, Value>> = vec![];
    let mut cols: Vec<String> = vec![];
    for it in &items {
        let mut m = Map::new();
        match it {
            Value::Object(_) => flatten("", it, &mut m),
            other => { m.insert("value".into(), other.clone()); }
        }
        for k in m.keys() {
            if !cols.contains(k) {
                cols.push(k.clone());
            }
        }
        rows.push(m);
    }
    let d = match delimiter { ";" => b';', "\t" | "tab" => b'\t', "|" => b'|', _ => b',' };
    let mut w = csv::WriterBuilder::new().delimiter(d).from_writer(vec![]);
    w.write_record(&cols).unwrap();
    for r in &rows {
        let rec: Vec<String> = cols
            .iter()
            .map(|c| match r.get(c) {
                None | Some(Value::Null) => String::new(),
                Some(Value::String(s)) => s.clone(),
                Some(other) => other.to_string(),
            })
            .collect();
        w.write_record(&rec).unwrap();
    }
    let out = String::from_utf8(w.into_inner().unwrap()).unwrap();
    json!({ "ok": true, "output": out, "rows": rows.len(), "columns": cols.len() })
}

#[wasm_bindgen]
pub fn view(input: &str, opts_json: &str) -> String {
    view_str(input, &serde_json::from_str(opts_json).unwrap_or_default()).to_string()
}

#[wasm_bindgen]
pub fn to_json(input: &str, opts_json: &str) -> String {
    to_json_str(input, &serde_json::from_str(opts_json).unwrap_or_default()).to_string()
}

#[wasm_bindgen]
pub fn from_json(input: &str, delimiter: &str) -> String {
    from_json_str(input, delimiter).to_string()
}

/// Remove duplicate rows. `opts_json`: see ops::OpOpts.
#[wasm_bindgen]
pub fn dedupe(input: &str, opts_json: &str) -> String {
    ops::dedupe_json(input, &serde_json::from_str(opts_json).unwrap_or_default()).to_string()
}

/// Merge files: `files_json` is [{"name","text"}].
#[wasm_bindgen]
pub fn merge(files_json: &str, opts_json: &str) -> String {
    let files: Vec<(String, String)> = serde_json::from_str::<Vec<Value>>(files_json)
        .unwrap_or_default()
        .iter()
        .map(|f| (f["name"].as_str().unwrap_or("file.csv").to_string(), f["text"].as_str().unwrap_or("").to_string()))
        .collect();
    ops::merge_json(&files, &serde_json::from_str(opts_json).unwrap_or_default()).to_string()
}

/// Compare an old and a new version of a CSV file.
#[wasm_bindgen]
pub fn compare(old: &str, new: &str, opts_json: &str) -> String {
    ops::compare_json(old, new, &serde_json::from_str(opts_json).unwrap_or_default()).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    const S: &str = "id,name,amount,active\n00123,\"Smith, Jo\",12.50,true\n00124,Lee,7,false\n";

    #[test]
    fn view_detects_and_types() {
        let r = view_str(S, &Opts::default());
        assert_eq!(r["delimiter"], "comma");
        assert_eq!(r["total_rows"], 2);
        assert_eq!(r["rows"][0][1], "Smith, Jo");
        assert_eq!(r["columns"][2]["type"], "number");
        assert_eq!(r["columns"][3]["type"], "boolean");
        assert_eq!(r["columns"][0]["type"], "text", "leading zeros are IDs, not numbers");
    }

    #[test]
    fn semicolon_and_tab() {
        assert_eq!(view_str("a;b\n1,5;2\n", &Opts::default())["delimiter"], "semicolon");
        assert_eq!(view_str("a\tb\n1\t2\n", &Opts::default())["delimiter"], "tab");
    }

    #[test]
    fn to_json_with_inference() {
        let r = to_json_str(S, &Opts { infer: true, ..Default::default() });
        let v: Value = serde_json::from_str(r["output"].as_str().unwrap()).unwrap();
        assert_eq!(v[0]["id"], "00123");
        assert_eq!(v[0]["amount"], 12.5);
        assert_eq!(v[1]["active"], false);
        let plain = to_json_str(S, &Opts::default());
        let v: Value = serde_json::from_str(plain["output"].as_str().unwrap()).unwrap();
        assert_eq!(v[0]["amount"], "12.50");
    }

    #[test]
    fn ragged_rows_and_duplicate_headers() {
        let r = view_str("a,a,\n1,2,3\n4\n", &Opts::default());
        assert_eq!(r["header"], json!(["a", "a_2", "column3"]));
        assert!(r["warnings"][0].as_str().unwrap().contains("line"), "{r}");
    }

    #[test]
    fn bom_and_no_header() {
        let r = view_str("\u{feff}x,y\n1,2\n", &Opts { no_header: true, ..Default::default() });
        assert_eq!(r["header"], json!(["column1", "column2"]));
        assert_eq!(r["rows"][0][0], "x");
    }

    #[test]
    fn json_to_csv_flattens_and_quotes() {
        let r = from_json_str(r#"[{"id":1,"who":{"name":"A, B"},"tags":["x"]},{"id":2,"extra":true}]"#, ",");
        assert_eq!(r["output"], "id,who.name,tags,extra\n1,\"A, B\",\"[\"\"x\"\"]\",\n2,,,true\n");
    }

    #[test]
    fn round_trip() {
        let j = to_json_str(S, &Opts::default());
        let back = from_json_str(j["output"].as_str().unwrap(), ",");
        assert_eq!(back["output"], S);
    }
}
