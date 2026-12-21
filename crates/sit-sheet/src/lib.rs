//! Spreadsheets: Excel (xlsx, xlsm, xlsb, xls) and OpenDocument (ods) sheets to CSV, and CSV
//! files to an Excel workbook.
//!
//! Reading uses calamine, writing rust_xlsxwriter. Values are written as a person sees them in a
//! spreadsheet: numbers to 15 significant digits (so 0.1 + 0.2 is 0.3, not 0.30000000000000004),
//! whole numbers without ".0", dates as ISO 8601. Going the other way, text that only looks like
//! a number is kept as text when converting it would lose something: leading zeros (007, ZIP and
//! postal codes) and digit strings longer than Excel's 15-digit precision (card and account
//! numbers, long IDs).

use calamine::{Data, Reader, SheetType, SheetVisible};
use rust_xlsxwriter::{ExcelDateTime, Format, Workbook};
use serde_json::{json, Value};
use std::cell::RefCell;
use std::rc::Rc;
use std::io::Cursor;
use wasm_bindgen::prelude::*;

const MAX_ROWS: usize = 1_048_576;
const MAX_COLS: usize = 16_384;
const MAX_CELL: usize = 32_767;
const PREVIEW_ROWS: usize = 20;
const PREVIEW_COLS: usize = 12;

// ---------------------------------------------------------------- reading

fn open(bytes: &[u8]) -> Result<calamine::Sheets<Cursor<Vec<u8>>>, String> {
    calamine::open_workbook_auto_from_rs(Cursor::new(bytes.to_vec())).map_err(|e| {
        let m = e.to_string().to_lowercase();
        if m.contains("password") || m.contains("encrypt") {
            "This workbook is password-protected. Open it in Excel, save a copy without the password, and open that.".to_string()
        } else if bytes.starts_with(b"%PDF") {
            "This is a PDF, not a spreadsheet.".to_string()
        } else {
            "This file could not be read as a spreadsheet (xlsx, xlsm, xlsb, xls or ods).".to_string()
        }
    })
}

/// A number as a spreadsheet shows it: 15 significant digits, no trailing zeros.
pub fn number(f: f64) -> String {
    if !f.is_finite() {
        return f.to_string();
    }
    if f == f.trunc() && f.abs() < 1e15 {
        return format!("{}", f as i64);
    }
    let mag = f.abs().log10().floor() as i32;
    let decimals = (14 - mag).clamp(0, 30) as usize;
    let s = format!("{:.*}", decimals, f);
    let s = if s.contains('.') { s.trim_end_matches('0').trim_end_matches('.').to_string() } else { s };
    if s == "-0" { "0".into() } else { s }
}

fn date_text(d: &calamine::ExcelDateTime) -> String {
    if d.is_duration() {
        let total = (d.as_f64() * 86400.0).round() as i64;
        let (h, m, s) = (total / 3600, (total / 60) % 60, total % 60);
        return format!("{h}:{m:02}:{s:02}");
    }
    let (y, mo, da, h, mi, s, _) = d.to_ymd_hms_milli();
    let f = d.as_f64();
    if f.fract() == 0.0 {
        format!("{y:04}-{mo:02}-{da:02}")
    } else if f < 1.0 {
        format!("{h:02}:{mi:02}:{s:02}")
    } else {
        format!("{y:04}-{mo:02}-{da:02} {h:02}:{mi:02}:{s:02}")
    }
}

/// PT10H10M10S (or P1DT2H) as 10:10:10 (26:00:00), as Excel writes durations.
fn iso_duration(s: &str) -> Option<String> {
    let rest = s.strip_prefix('P')?;
    let (days, time) = match rest.split_once('T') {
        Some((d, t)) => (d, t),
        None => (rest, ""),
    };
    let days: f64 = if days.is_empty() { 0.0 } else { days.strip_suffix('D')?.parse().ok()? };
    let (mut h, mut m, mut sec) = (0.0f64, 0.0f64, String::from("0"));
    let mut num = String::new();
    for c in time.chars() {
        match c {
            'H' => h = std::mem::take(&mut num).parse().ok()?,
            'M' => m = std::mem::take(&mut num).parse().ok()?,
            'S' => sec = std::mem::take(&mut num),
            _ => num.push(c),
        }
    }
    if !num.is_empty() {
        return None;
    }
    let (whole, frac) = sec.split_once('.').unwrap_or((&sec, ""));
    let whole: u64 = whole.parse().ok()?;
    let total = (days * 86400.0 + h * 3600.0 + m * 60.0) as u64 + whole;
    Some(format!("{}:{:02}:{:02}{}", total / 3600, (total / 60) % 60, total % 60, if frac.is_empty() { String::new() } else { format!(".{frac}") }))
}

fn cell_text(c: &Data) -> String {
    match c {
        Data::Empty => String::new(),
        Data::String(s) => s.clone(),
        // OpenDocument dates and durations arrive in ISO form; write them like Excel's.
        Data::DateTimeIso(s) => s.replacen('T', " ", 1),
        Data::DurationIso(s) => iso_duration(s).unwrap_or_else(|| s.clone()),
        Data::Float(f) => number(*f),
        Data::Int(i) => i.to_string(),
        Data::Bool(b) => if *b { "TRUE".into() } else { "FALSE".into() },
        Data::DateTime(d) => date_text(d),
        Data::Error(e) => e.to_string(),
    }
}

/// One CSV field: quoted when it holds the delimiter, a quote or a line break.
fn field(s: &str, delim: char) -> String {
    if s.contains(delim) || s.contains('"') || s.contains('\n') || s.contains('\r') {
        format!("\"{}\"", s.replace('"', "\"\""))
    } else {
        s.to_string()
    }
}

fn delim_char(d: &str) -> char {
    match d {
        ";" => ';',
        "\t" | "tab" => '\t',
        "|" => '|',
        _ => ',',
    }
}

/// One sheet of a parsed workbook.
struct ParsedSheet {
    name: String,
    hidden: bool,
    /// "sheet", "chart" or "unreadable".
    kind: &'static str,
    error: Option<String>,
    range: Option<calamine::Range<Data>>,
}

/// A workbook read once and kept, with a fingerprint of the bytes it came from: choosing another
/// sheet, changing the separator or making the ZIP then needs no second read (review finding:
/// every click re-read every sheet, and the ZIP read the workbook once per sheet).
struct Parsed {
    key: (usize, u64),
    sheets: Vec<ParsedSheet>,
}

thread_local! {
    static PARSED: RefCell<Option<Rc<Parsed>>> = const { RefCell::new(None) };
}

/// Length and FNV-1a hash of the bytes: cheap next to parsing, and enough to tell files apart.
fn fingerprint(bytes: &[u8]) -> (usize, u64) {
    let mut h: u64 = 0xcbf29ce484222325;
    for &b in bytes {
        h ^= b as u64;
        h = h.wrapping_mul(0x100000001b3);
    }
    (bytes.len(), h)
}

fn parsed(bytes: &[u8]) -> Result<Rc<Parsed>, String> {
    let key = fingerprint(bytes);
    if let Some(p) = PARSED.with(|c| c.borrow().clone()) {
        if p.key == key {
            return Ok(p);
        }
    }
    let mut wb = open(bytes)?;
    let meta = wb.sheets_metadata().to_vec();
    if meta.is_empty() {
        return Err("This workbook has no sheets.".into());
    }
    let mut sheets = Vec::new();
    for m in meta {
        let hidden = m.visible != SheetVisible::Visible;
        if m.typ == SheetType::ChartSheet {
            sheets.push(ParsedSheet { name: m.name, hidden, kind: "chart", error: None, range: None });
            continue;
        }
        match wb.worksheet_range(&m.name) {
            Ok(r) => sheets.push(ParsedSheet { name: m.name, hidden, kind: "sheet", error: None, range: Some(r) }),
            Err(e) => sheets.push(ParsedSheet { name: m.name, hidden, kind: "unreadable", error: Some(e.to_string()), range: None }),
        }
    }
    let p = Rc::new(Parsed { key, sheets });
    // Only the latest workbook is kept, so memory does not grow with each file opened.
    PARSED.with(|c| *c.borrow_mut() = Some(p.clone()));
    Ok(p)
}

/// A sheet as CSV, with the first rows for a preview. Rows above and columns left of the first
/// used cell are kept as empty, so cell positions match the sheet (A1 is the first field).
fn sheet_csv(range: &calamine::Range<Data>, d: char) -> (String, Vec<Vec<String>>, usize, usize) {
    let (rows, cols) = range.get_size();
    let start = range.start().unwrap_or((0, 0));
    let (r0, c0) = (start.0 as usize, start.1 as usize);
    let mut csv = String::new();
    let mut preview: Vec<Vec<String>> = Vec::new();
    let width = c0 + cols;
    for _ in 0..r0 {
        csv.push_str(&d.to_string().repeat(width.saturating_sub(1)));
        csv.push_str("\r\n");
        if preview.len() < PREVIEW_ROWS {
            preview.push(vec![String::new(); width.min(PREVIEW_COLS)]);
        }
    }
    for row in range.rows() {
        let mut line: Vec<String> = vec![String::new(); c0];
        line.extend(row.iter().map(cell_text));
        if preview.len() < PREVIEW_ROWS {
            preview.push(line.iter().take(PREVIEW_COLS).cloned().collect());
        }
        csv.push_str(&line.iter().map(|s| field(s, d)).collect::<Vec<_>>().join(&d.to_string()));
        csv.push_str("\r\n");
    }
    (csv, preview, r0 + rows, width)
}

/// The sheets of a workbook, and the chosen one as CSV with a preview.
pub fn read_json(bytes: &[u8], index: usize, delim: &str) -> Value {
    let p = match parsed(bytes) {
        Ok(p) => p,
        Err(e) => return json!({ "ok": false, "error": e }),
    };
    let d = delim_char(delim);
    let sheets: Vec<Value> = p
        .sheets
        .iter()
        .map(|s| {
            let (rows, cols) = s.range.as_ref().map(|r| r.get_size()).unwrap_or((0, 0));
            let mut v = json!({ "name": s.name, "rows": rows, "cols": cols, "hidden": s.hidden, "cells": s.range.is_some(), "kind": s.kind });
            if let Some(e) = &s.error {
                v["error"] = json!(e);
            }
            v
        })
        .collect();
    let chosen = p.sheets.get(index).and_then(|s| s.range.as_ref()).map(|r| {
        let (csv, preview, rows, cols) = sheet_csv(r, d);
        json!({ "index": index, "csv": csv, "preview": preview, "rows": rows, "cols": cols })
    });
    json!({ "ok": true, "sheets": sheets, "sheet": chosen })
}

/// Every sheet with cells as a CSV file, in one ZIP. File names are the sheet names.
pub fn all_csv_zip_bytes(bytes: &[u8], delim: &str, bom: bool) -> Result<Vec<u8>, String> {
    use std::io::Write;
    let p = parsed(bytes)?;
    let d = delim_char(delim);
    let mut zip = zip::ZipWriter::new(Cursor::new(Vec::new()));
    let opts = zip::write::SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
    let mut used: Vec<String> = Vec::new();
    for (i, s) in p.sheets.iter().enumerate() {
        let Some(range) = &s.range else { continue };
        let (csv, ..) = sheet_csv(range, d);
        let mut name: String = s.name.chars().map(|c| if "\\/:*?\"<>|".contains(c) || c.is_control() { '_' } else { c }).collect();
        if name.trim().is_empty() {
            name = format!("Sheet {}", i + 1);
        }
        let mut file = format!("{name}.csv");
        let mut n = 2;
        while used.iter().any(|u| u.eq_ignore_ascii_case(&file)) {
            file = format!("{name} ({n}).csv");
            n += 1;
        }
        used.push(file.clone());
        zip.start_file(file, opts).map_err(|e| e.to_string())?;
        if bom {
            zip.write_all("\u{feff}".as_bytes()).map_err(|e| e.to_string())?;
        }
        zip.write_all(csv.as_bytes()).map_err(|e| e.to_string())?;
    }
    Ok(zip.finish().map_err(|e| e.to_string())?.into_inner())
}

/// The first rows of a CSV as read, and the delimiter used, so the person can check it.
pub fn csv_preview_json(text: &str, delim: &str) -> Value {
    let d = if delim == "auto" { detect_delimiter(text) } else { delim_char(delim) };
    let head: String = text.chars().take(200_000).collect();
    let rows = parse_csv(&head, d);
    let preview: Vec<Vec<String>> = rows.iter().take(8).map(|r| r.iter().take(PREVIEW_COLS).cloned().collect()).collect();
    let cols = rows.iter().take(200).map(|r| r.len()).max().unwrap_or(0);
    json!({ "ok": true, "delimiter": match d { '\t' => "tab".to_string(), c => c.to_string() }, "preview": preview, "cols": cols })
}

// ---------------------------------------------------------------- CSV parsing

/// Picks the delimiter that splits the first lines into the most consistent number of fields.
pub fn detect_delimiter(text: &str) -> char {
    let sample: String = text.chars().take(20_000).collect();
    let mut best = (',', 0usize);
    for d in [',', ';', '\t', '|'] {
        let rows = parse_csv(&sample, d);
        let rows: Vec<&Vec<String>> = rows.iter().take(20).filter(|r| !(r.len() == 1 && r[0].is_empty())).collect();
        if rows.is_empty() {
            continue;
        }
        let first = rows[0].len();
        if first < 2 {
            continue;
        }
        let consistent = rows.iter().filter(|r| r.len() == first).count();
        let score = consistent * first;
        if score > best.1 {
            best = (d, score);
        }
    }
    best.0
}

/// RFC 4180 parsing: quoted fields with "" for a quote, CRLF or LF line ends, a BOM ignored.
pub fn parse_csv(text: &str, d: char) -> Vec<Vec<String>> {
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    let mut rows = Vec::new();
    let mut row: Vec<String> = Vec::new();
    let mut cur = String::new();
    let mut quoted = false;
    let mut chars = text.chars().peekable();
    let mut any = false;
    while let Some(c) = chars.next() {
        any = true;
        if quoted {
            if c == '"' {
                if chars.peek() == Some(&'"') {
                    cur.push('"');
                    chars.next();
                } else {
                    quoted = false;
                }
            } else {
                cur.push(c);
            }
        } else if c == '"' && cur.is_empty() {
            quoted = true;
        } else if c == d {
            row.push(std::mem::take(&mut cur));
        } else if c == '\r' || c == '\n' {
            if c == '\r' && chars.peek() == Some(&'\n') {
                chars.next();
            }
            row.push(std::mem::take(&mut cur));
            rows.push(std::mem::take(&mut row));
            any = false;
        } else {
            cur.push(c);
        }
    }
    if any || !cur.is_empty() || !row.is_empty() {
        row.push(cur);
        rows.push(row);
    }
    rows
}

// ---------------------------------------------------------------- writing

/// How a CSV value is written to a cell.
#[derive(Debug, PartialEq)]
pub enum Cell {
    Text(String),
    Number(f64),
    Date(u16, u8, u8),
}

/// Numbers become numbers unless that would lose or hide something: leading zeros, more than 15
/// significant digits, whole numbers of 12+ digits (IDs), a leading +. ISO dates become dates.
pub fn classify(s: &str) -> Cell {
    let t = s.trim();
    if t.is_empty() || t.len() != s.len() {
        return Cell::Text(s.to_string());
    }
    let b = t.as_bytes();
    // yyyy-mm-dd
    if b.len() == 10 && b[4] == b'-' && b[7] == b'-' && t.chars().enumerate().all(|(i, c)| i == 4 || i == 7 || c.is_ascii_digit()) {
        let (y, m, d) = (t[0..4].parse::<u16>().unwrap(), t[5..7].parse::<u8>().unwrap(), t[8..10].parse::<u8>().unwrap());
        let days_in = [31, if y % 4 == 0 && (y % 100 != 0 || y % 400 == 0) { 29 } else { 28 }, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        if (1900..=9999).contains(&y) && (1..=12).contains(&m) && d >= 1 && d <= days_in[m as usize - 1] {
            return Cell::Date(y, m, d);
        }
        return Cell::Text(s.to_string());
    }
    let body = t.strip_prefix('-').unwrap_or(t);
    let (mantissa, exp) = match body.find(['e', 'E']) {
        Some(i) => (&body[..i], Some(&body[i + 1..])),
        None => (body, None),
    };
    let (int, frac) = match mantissa.split_once('.') {
        Some((a, b)) => (a, b),
        None => (mantissa, ""),
    };
    let digits_ok = !int.is_empty() && int.bytes().all(|c| c.is_ascii_digit()) && frac.bytes().all(|c| c.is_ascii_digit()) && !(mantissa.ends_with('.'));
    let exp_ok = exp.is_none_or(|e| {
        let e = e.strip_prefix(['+', '-']).unwrap_or(e);
        !e.is_empty() && e.len() <= 3 && e.bytes().all(|c| c.is_ascii_digit())
    });
    if !digits_ok || !exp_ok {
        return Cell::Text(s.to_string());
    }
    // Leading zeros are part of codes (007, 02134): keep as text. "0" and "0.5" are numbers.
    if int.len() > 1 && int.starts_with('0') {
        return Cell::Text(s.to_string());
    }
    let significant = format!("{int}{frac}").trim_start_matches('0').trim_end_matches('0').len();
    if significant > 15 {
        return Cell::Text(s.to_string());
    }
    // Whole numbers of 12 digits or more are IDs (card, account, invoice and phone numbers), and
    // Excel shows them as 3.4E+14 in its General format: keep them as text.
    if frac.is_empty() && exp.is_none() && int.len() >= 12 {
        return Cell::Text(s.to_string());
    }
    match t.parse::<f64>() {
        Ok(f) if f.is_finite() => Cell::Number(f),
        _ => Cell::Text(s.to_string()),
    }
}

/// A valid, unique Excel sheet name from a file name.
fn sheet_name(file: &str, used: &mut Vec<String>) -> String {
    let base = file.rsplit_once('.').map(|(a, _)| a).unwrap_or(file);
    let mut name: String = base.chars().map(|c| if "[]:*?/\\".contains(c) { '_' } else { c }).collect();
    name = name.trim_matches('\'').trim().to_string();
    if name.is_empty() || name.eq_ignore_ascii_case("history") {
        name = "Sheet".into();
    }
    let name: String = name.chars().take(31).collect();
    let mut out = name.clone();
    let mut n = 2;
    while used.iter().any(|u| u.eq_ignore_ascii_case(&out)) {
        let suffix = format!(" ({n})");
        out = format!("{}{}", name.chars().take(31 - suffix.len()).collect::<String>(), suffix);
        n += 1;
    }
    used.push(out.clone());
    out
}

thread_local! {
    static REPORT: RefCell<Value> = RefCell::new(json!({}));
}

/// CSV files to one workbook, a sheet each. `opts`: {"files":[{"name","text"}], "delimiter":
/// "auto"|","|";"|"\t"|"|", "types": bool, "header": bool}. Returns the xlsx bytes (empty on
/// error); the report says what was done.
pub fn csv_to_xlsx_bytes(opts: &Value) -> Result<(Vec<u8>, Value), String> {
    let files = opts["files"].as_array().ok_or("No CSV files.")?;
    if files.is_empty() {
        return Err("No CSV files.".into());
    }
    let types = opts["types"].as_bool().unwrap_or(true);
    let header = opts["header"].as_bool().unwrap_or(true);
    let mut wb = Workbook::new();
    let bold = Format::new().set_bold();
    let date = Format::new().set_num_format("yyyy-mm-dd");
    let mut used = Vec::new();
    let mut sheets = Vec::new();
    for f in files {
        let name = f["name"].as_str().unwrap_or("data.csv");
        let text = f["text"].as_str().unwrap_or("");
        let d = match opts["delimiter"].as_str().unwrap_or("auto") {
            "auto" => detect_delimiter(text),
            x => delim_char(x),
        };
        let mut rows = parse_csv(text, d);
        while rows.last().is_some_and(|r| r.iter().all(|c| c.is_empty())) {
            rows.pop();
        }
        if rows.len() > MAX_ROWS {
            return Err(format!("{name} has {} rows; Excel sheets hold at most {MAX_ROWS}.", rows.len()));
        }
        let cols = rows.iter().map(|r| r.len()).max().unwrap_or(0);
        if cols > MAX_COLS {
            return Err(format!("{name} has {cols} columns; Excel sheets hold at most {MAX_COLS}."));
        }
        let sheet = sheet_name(name, &mut used);
        let ws = wb.add_worksheet();
        ws.set_name(&sheet).map_err(|e| e.to_string())?;
        let mut widths = vec![0usize; cols];
        let (mut numbers, mut dates, mut kept_text) = (0usize, 0usize, 0usize);
        for (r, row) in rows.iter().enumerate() {
            for (c, v) in row.iter().enumerate() {
                if v.is_empty() {
                    continue;
                }
                if v.chars().count() > MAX_CELL {
                    return Err(format!("{name}, row {}, column {}: over {MAX_CELL} characters, more than an Excel cell holds.", r + 1, c + 1));
                }
                widths[c] = widths[c].max(v.chars().count());
                let (rr, cc) = (r as u32, c as u16);
                let is_header = header && r == 0;
                let res = if is_header {
                    ws.write_string_with_format(rr, cc, v, &bold).map(|_| ())
                } else if types {
                    match classify(v) {
                        Cell::Number(n) => {
                            numbers += 1;
                            ws.write_number(rr, cc, n).map(|_| ())
                        }
                        Cell::Date(y, m, dd) => {
                            dates += 1;
                            let dt = ExcelDateTime::from_ymd(y, m, dd).map_err(|e| e.to_string())?;
                            ws.write_datetime_with_format(rr, cc, &dt, &date).map(|_| ())
                        }
                        Cell::Text(t) => {
                            if t.trim_start_matches('-').bytes().next().is_some_and(|b| b.is_ascii_digit()) && t.bytes().all(|b| b.is_ascii_digit() || b == b'.' || b == b'-') {
                                kept_text += 1;
                            }
                            ws.write_string(rr, cc, &t).map(|_| ())
                        }
                    }
                } else {
                    ws.write_string(rr, cc, v).map(|_| ())
                };
                res.map_err(|e| e.to_string())?;
            }
        }
        for (c, w) in widths.iter().enumerate() {
            ws.set_column_width(c as u16, ((*w as f64) * 1.1 + 2.0).clamp(6.0, 60.0)).map_err(|e| e.to_string())?;
        }
        if header && !rows.is_empty() && cols > 0 {
            ws.set_freeze_panes(1, 0).map_err(|e| e.to_string())?;
            if rows.len() > 1 {
                ws.autofilter(0, 0, (rows.len() - 1) as u32, (cols - 1) as u16).map_err(|e| e.to_string())?;
            }
        }
        sheets.push(json!({
            "file": name, "sheet": sheet, "rows": rows.len(), "cols": cols,
            "delimiter": match d { '\t' => "tab".to_string(), c => c.to_string() },
            "numbers": numbers, "dates": dates, "kept_text": kept_text,
        }));
    }
    let bytes = wb.save_to_buffer().map_err(|e| e.to_string())?;
    Ok((bytes, json!({ "ok": true, "sheets": sheets })))
}

// ---------------------------------------------------------------- wasm

/// Sheets of a workbook and sheet `index` as CSV with `delimiter` ("," ";" "tab" "|").
#[wasm_bindgen]
pub fn read(bytes: &[u8], index: usize, delimiter: &str) -> String {
    read_json(bytes, index, delimiter).to_string()
}

/// CSV files to xlsx bytes; `report()` then tells what was done, or why nothing was made.
#[wasm_bindgen]
pub fn csv_to_xlsx(opts_json: &str) -> Vec<u8> {
    let result = serde_json::from_str::<Value>(opts_json).map_err(|e| e.to_string()).and_then(|o| csv_to_xlsx_bytes(&o));
    match result {
        Ok((bytes, report)) => {
            REPORT.with(|r| *r.borrow_mut() = report);
            bytes
        }
        Err(e) => {
            REPORT.with(|r| *r.borrow_mut() = json!({ "ok": false, "error": e }));
            Vec::new()
        }
    }
}

/// Every sheet as CSV in one ZIP; empty on error (the message is in `report()`).
#[wasm_bindgen]
pub fn all_csv_zip(bytes: &[u8], delimiter: &str, bom: bool) -> Vec<u8> {
    match all_csv_zip_bytes(bytes, delimiter, bom) {
        Ok(z) => z,
        Err(e) => {
            REPORT.with(|r| *r.borrow_mut() = json!({ "ok": false, "error": e }));
            Vec::new()
        }
    }
}

#[wasm_bindgen]
pub fn csv_preview(text: &str, delimiter: &str) -> String {
    csv_preview_json(text, delimiter).to_string()
}

#[wasm_bindgen]
pub fn report() -> String {
    REPORT.with(|r| r.borrow().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn numbers_as_a_spreadsheet_shows_them() {
        assert_eq!(number(0.1 + 0.2), "0.3");
        assert_eq!(number(12.0), "12");
        assert_eq!(number(-3.5), "-3.5");
        assert_eq!(number(1234567.891), "1234567.891");
        assert_eq!(number(1e20), "100000000000000000000");
        assert_eq!(number(0.000123), "0.000123");
        assert_eq!(number(-0.0), "0");
    }

    #[test]
    fn opendocument_durations() {
        assert_eq!(iso_duration("PT10H10M10S").unwrap(), "10:10:10");
        assert_eq!(iso_duration("PT10H10M10.123456S").unwrap(), "10:10:10.123456");
        assert_eq!(iso_duration("P1DT2H").unwrap(), "26:00:00");
        assert_eq!(iso_duration("PT90M").unwrap(), "1:30:00");
        assert!(iso_duration("10:00").is_none());
    }

    #[test]
    fn csv_fields_and_parsing() {
        assert_eq!(field("a,b", ','), "\"a,b\"");
        assert_eq!(field("say \"hi\"", ','), "\"say \"\"hi\"\"\"");
        assert_eq!(field("a;b", ','), "a;b");
        let rows = parse_csv("\u{feff}name,note\r\n\"Doe, J\",\"line1\nline2\"\n\"x\"\"y\",\n", ',');
        assert_eq!(rows, vec![vec!["name", "note"], vec!["Doe, J", "line1\nline2"], vec!["x\"y", ""]]);
        assert_eq!(parse_csv("a,b", ','), vec![vec!["a", "b"]]);
    }

    #[test]
    fn delimiters_are_detected() {
        assert_eq!(detect_delimiter("a;b;c\n1;2,5;3\n"), ';');
        assert_eq!(detect_delimiter("a\tb\n1\t2\n"), '\t');
        assert_eq!(detect_delimiter("a,b,c\n1,2,3\n"), ',');
        assert_eq!(detect_delimiter("name|city\nA|B\n"), '|');
    }

    #[test]
    fn values_that_would_lose_something_stay_text() {
        assert_eq!(classify("42"), Cell::Number(42.0));
        assert_eq!(classify("-3.25"), Cell::Number(-3.25));
        assert_eq!(classify("0.5"), Cell::Number(0.5));
        assert_eq!(classify("1e3"), Cell::Number(1000.0));
        assert_eq!(classify("007"), Cell::Text("007".into()));
        assert_eq!(classify("4111111111111111"), Cell::Text("4111111111111111".into())); // 16 digits
        assert_eq!(classify("340000000000009"), Cell::Text("340000000000009".into())); // a 15-digit ID
        assert_eq!(classify("12345678901"), Cell::Number(12345678901.0)); // 11 digits show in full
        assert_eq!(classify("1234567890.12345"), Cell::Number(1234567890.12345));
        assert_eq!(classify(" 5"), Cell::Text(" 5".into()));
        assert_eq!(classify("1,000"), Cell::Text("1,000".into()));
        assert_eq!(classify("12."), Cell::Text("12.".into()));
        assert_eq!(classify("2026-12-20"), Cell::Date(2026, 12, 20));
        assert_eq!(classify("2026-02-30"), Cell::Text("2026-02-30".into()));
        assert_eq!(classify("TRUE"), Cell::Text("TRUE".into()));
        assert_eq!(classify("=1+1"), Cell::Text("=1+1".into()));
    }

    #[test]
    fn sheet_names_are_valid_and_unique() {
        let mut used = Vec::new();
        assert_eq!(sheet_name("sales.csv", &mut used), "sales");
        assert_eq!(sheet_name("Sales.CSV", &mut used), "Sales (2)");
        assert_eq!(sheet_name("a/b:c?.csv", &mut used), "a_b_c_");
        assert_eq!(sheet_name("a very long file name that goes past the limit.csv", &mut used).chars().count(), 31);
        assert_eq!(sheet_name(".csv", &mut used), "Sheet");
    }

    #[test]
    fn round_trip_csv_to_xlsx_to_csv() {
        let csv = "id,name,amount,when,code\r\n1,\"Doe, J\",12.5,2026-12-20,007\r\n2,Émile,0.1,2026-01-02,4111111111111111\r\n";
        let opts = json!({ "files": [{ "name": "orders.csv", "text": csv }], "delimiter": "auto", "types": true, "header": true });
        let (bytes, rep) = csv_to_xlsx_bytes(&opts).unwrap();
        assert_eq!(rep["sheets"][0]["sheet"], "orders");
        assert_eq!(rep["sheets"][0]["numbers"], 4);
        assert_eq!(rep["sheets"][0]["dates"], 2);
        let r = read_json(&bytes, 0, ",");
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(r["sheets"][0]["name"], "orders");
        assert_eq!(r["sheet"]["csv"], csv);
        // Semicolons for Europe; the field with a comma no longer needs quotes.
        assert!(read_json(&bytes, 0, ";")["sheet"]["csv"].as_str().unwrap().contains("1;Doe, J;12.5"));
    }

    #[test]
    fn several_files_make_several_sheets() {
        let opts = json!({ "files": [{ "name": "a.csv", "text": "x\n1\n" }, { "name": "b.tsv", "text": "y\tz\n2\t3\n" }], "delimiter": "auto" });
        let (bytes, rep) = csv_to_xlsx_bytes(&opts).unwrap();
        assert_eq!(rep["sheets"][1]["delimiter"], "tab");
        let r = read_json(&bytes, 1, ",");
        assert_eq!(r["sheets"].as_array().unwrap().len(), 2);
        assert_eq!(r["sheet"]["csv"], "y,z\r\n2,3\r\n");
    }

    #[test]
    fn all_sheets_zip_and_preview() {
        let opts = json!({ "files": [{ "name": "a.csv", "text": "x\n1\n" }, { "name": "b.csv", "text": "y\n2\n" }] });
        let (bytes, _) = csv_to_xlsx_bytes(&opts).unwrap();
        let z = all_csv_zip_bytes(&bytes, ",", true).unwrap();
        let mut archive = zip::ZipArchive::new(Cursor::new(z)).unwrap();
        assert_eq!(archive.len(), 2);
        let mut s = String::new();
        std::io::Read::read_to_string(&mut archive.by_name("b.csv").unwrap(), &mut s).unwrap();
        assert_eq!(s, "\u{feff}y\r\n2\r\n");
        let p = csv_preview_json("a;b\n1;2\n", "auto");
        assert_eq!(p["delimiter"], ";");
        assert_eq!(p["preview"][1][1], "2");
    }

    /// Real workbooks from Excel and LibreOffice: every sheet of every file in $SIT_SHEET_SAMPLES
    /// is read and its first lines printed. Run with:
    /// SIT_SHEET_SAMPLES=/path cargo test -p sit-sheet samples -- --ignored --nocapture
    #[test]
    #[ignore]
    fn samples() {
        let dir = std::env::var("SIT_SHEET_SAMPLES").expect("set SIT_SHEET_SAMPLES");
        let mut names: Vec<_> = std::fs::read_dir(&dir).unwrap().map(|e| e.unwrap().path()).collect();
        names.sort();
        for p in names {
            let bytes = std::fs::read(&p).unwrap();
            let r = read_json(&bytes, usize::MAX, ",");
            let file = p.file_name().unwrap().to_string_lossy();
            if r["ok"] != true {
                println!("== {file}: ERROR {}", r["error"]);
                continue;
            }
            for (i, sh) in r["sheets"].as_array().unwrap().iter().enumerate() {
                let one = read_json(&bytes, i, ",");
                let csv = one["sheet"]["csv"].as_str().unwrap_or("(no cells)");
                let head: Vec<&str> = csv.lines().take(4).collect();
                println!("== {file} [{}] {}x{}{}: {}", sh["name"], sh["rows"], sh["cols"], if sh["hidden"] == true { " hidden" } else { "" }, head.join(" | ").chars().take(240).collect::<String>());
            }
        }
    }

    #[test]
    fn a_workbook_is_read_once() {
        let opts = json!({ "files": [{ "name": "a.csv", "text": "x\n1\n" }] });
        let (one, _) = csv_to_xlsx_bytes(&opts).unwrap();
        let (two, _) = csv_to_xlsx_bytes(&json!({ "files": [{ "name": "b.csv", "text": "y\n2\n" }] })).unwrap();
        let p1 = parsed(&one).unwrap();
        assert!(Rc::ptr_eq(&p1, &parsed(&one).unwrap()), "the same bytes reuse the parsed workbook");
        assert_eq!(read_json(&two, 0, ",")["sheet"]["csv"], "y\r\n2\r\n", "other bytes are read afresh");
        assert_eq!(read_json(&one, 0, ",")["sheet"]["csv"], "x\r\n1\r\n");
    }

    #[test]
    fn not_a_spreadsheet() {
        assert_eq!(read_json(b"%PDF-1.7 hello", 0, ",")["error"], "This is a PDF, not a spreadsheet.");
        assert_eq!(read_json(b"hello", 0, ",")["ok"], false);
    }
}
