//! Working with whole CSV files: compare two versions, merge several into one, remove duplicate
//! rows. Columns are matched by header name, so files whose columns are in a different order, or
//! that have extra columns, still line up.

use crate::{read, Opts, Table};
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};

/// How many differences or duplicate examples to return for display; counts are always complete.
const SHOW: usize = 500;

#[derive(Deserialize, Default, Clone)]
#[serde(default)]
pub struct OpOpts {
    /// "auto", ",", ";", "\t" or "|": how to read the input.
    pub delimiter: Option<String>,
    /// The files have no header row.
    pub no_header: bool,
    /// Compare: key column names; empty or ["auto"] to pick one; ["*rows*"] for whole rows.
    /// Dedupe: the columns that must match; empty for all.
    pub columns: Vec<String>,
    /// Treat upper and lower case as the same.
    pub ignore_case: bool,
    /// Ignore spaces at the start and end of values.
    pub trim: bool,
    /// Dedupe: keep the last copy instead of the first.
    pub keep_last: bool,
    /// Merge: add a column naming the file each row came from.
    pub source_column: bool,
    /// Merge: drop rows that are exact copies of an earlier row.
    pub dedupe: bool,
}

impl OpOpts {
    fn read_opts(&self) -> Opts {
        Opts { delimiter: self.delimiter.clone(), no_header: self.no_header, ..Opts::default() }
    }
    fn norm(&self, s: &str) -> String {
        let s = if self.trim { s.trim() } else { s };
        if self.ignore_case { s.to_lowercase() } else { s.to_string() }
    }
}

fn err(e: Value, which: &str) -> Value {
    let m = e["error"].as_str().unwrap_or("could not be read").to_string();
    json!({ "ok": false, "error": format!("{which}: {m}") })
}

fn write_csv(header: Option<&[String]>, rows: &[Vec<String>], d: u8) -> String {
    let mut w = csv::WriterBuilder::new().delimiter(d).terminator(csv::Terminator::CRLF).flexible(true).from_writer(Vec::new());
    if let Some(h) = header {
        let _ = w.write_record(h);
    }
    for r in rows {
        let _ = w.write_record(r);
    }
    String::from_utf8(w.into_inner().unwrap_or_default()).unwrap_or_default()
}

fn cell<'a>(t: &'a Table, row: &'a [String], col: &str) -> &'a str {
    t.header.iter().position(|h| h == col).and_then(|i| row.get(i)).map(String::as_str).unwrap_or("")
}

// ---------------------------------------------------------------- remove duplicates

pub fn dedupe_json(input: &str, o: &OpOpts) -> Value {
    let t = match read(input, &o.read_opts()) {
        Ok(t) => t,
        Err(e) => return err(e, "The CSV"),
    };
    let cols: Vec<usize> = if o.columns.is_empty() {
        (0..t.header.len()).collect()
    } else {
        let mut v = Vec::new();
        for c in &o.columns {
            match t.header.iter().position(|h| h == c) {
                Some(i) => v.push(i),
                None => return json!({ "ok": false, "error": format!("There is no column named “{c}”.") }),
            }
        }
        v
    };
    let key = |r: &Vec<String>| -> Vec<String> { cols.iter().map(|&i| o.norm(r.get(i).map(String::as_str).unwrap_or(""))).collect() };
    // Which row of each group is kept: the first, or the last.
    let mut keep_at: HashMap<Vec<String>, usize> = HashMap::new();
    let mut groups: HashMap<Vec<String>, Vec<usize>> = HashMap::new();
    for (i, r) in t.rows.iter().enumerate() {
        let k = key(r);
        groups.entry(k.clone()).or_default().push(i);
        if o.keep_last || !keep_at.contains_key(&k) {
            keep_at.insert(k, i);
        }
    }
    let kept_rows: HashSet<usize> = keep_at.values().copied().collect();
    let rows: Vec<Vec<String>> = t.rows.iter().enumerate().filter(|(i, _)| kept_rows.contains(i)).map(|(_, r)| r.clone()).collect();
    let first_line = if o.no_header { 1 } else { 2 };
    let mut dup_groups: Vec<&Vec<usize>> = groups.values().filter(|g| g.len() > 1).collect();
    dup_groups.sort_by_key(|g| g[0]);
    let examples: Vec<Value> = dup_groups
        .iter()
        .take(SHOW)
        .map(|g| {
            let kept = keep_at[&key(&t.rows[g[0]])];
            json!({
                "values": cols.iter().map(|&i| t.rows[g[0]].get(i).cloned().unwrap_or_default()).collect::<Vec<_>>(),
                "lines": g.iter().map(|i| i + first_line).collect::<Vec<_>>(),
                "kept_line": kept + first_line,
            })
        })
        .collect();
    let removed = t.rows.len() - rows.len();
    json!({
        "ok": true,
        "csv": write_csv(if o.no_header { None } else { Some(&t.header) }, &rows, t.delimiter),
        "header": t.header,
        "compared": cols.iter().map(|&i| t.header[i].clone()).collect::<Vec<_>>(),
        "rows": t.rows.len(),
        "kept": rows.len(),
        "removed": removed,
        "groups": dup_groups.len(),
        "examples": examples,
    })
}

// ---------------------------------------------------------------- merge

pub fn merge_json(files: &[(String, String)], o: &OpOpts) -> Value {
    if files.is_empty() {
        return json!({ "ok": false, "error": "Open the CSV files to merge." });
    }
    let mut tables = Vec::new();
    for (name, text) in files {
        match read(text, &o.read_opts()) {
            Ok(t) => tables.push((name.clone(), t)),
            Err(e) => return err(e, name),
        }
    }
    let d = tables[0].1.delimiter;
    let mut out_rows: Vec<Vec<String>> = Vec::new();
    let mut per_file = Vec::new();
    if o.no_header {
        for (name, t) in &tables {
            for r in &t.rows {
                let mut r = r.clone();
                if o.source_column {
                    r.insert(0, name.clone());
                }
                out_rows.push(r);
            }
            per_file.push(json!({ "file": name, "rows": t.rows.len(), "missing": [] }));
        }
    } else {
        // All columns, in the order they first appear.
        let mut header: Vec<String> = Vec::new();
        for (_, t) in &tables {
            for h in &t.header {
                if !header.contains(h) {
                    header.push(h.clone());
                }
            }
        }
        for (name, t) in &tables {
            let map: Vec<Option<usize>> = header.iter().map(|h| t.header.iter().position(|x| x == h)).collect();
            for r in &t.rows {
                let mut row: Vec<String> = map.iter().map(|m| m.and_then(|i| r.get(i)).cloned().unwrap_or_default()).collect();
                if o.source_column {
                    row.insert(0, name.clone());
                }
                out_rows.push(row);
            }
            let missing: Vec<&String> = header.iter().filter(|h| !t.header.contains(h)).collect();
            per_file.push(json!({ "file": name, "rows": t.rows.len(), "missing": missing }));
        }
        if o.source_column {
            let mut name = "source_file".to_string();
            while header.contains(&name) {
                name.push('_');
            }
            header.insert(0, name);
        }
        let before = out_rows.len();
        if o.dedupe {
            let skip = usize::from(o.source_column); // the file name must not make copies differ
            let mut seen = HashSet::new();
            out_rows.retain(|r| seen.insert(r[skip..].iter().map(|c| o.norm(c)).collect::<Vec<_>>()));
        }
        return json!({
            "ok": true,
            "csv": write_csv(Some(&header), &out_rows, d),
            "header": header,
            "rows": out_rows.len(),
            "removed": before - out_rows.len(),
            "files": per_file,
            "preview": out_rows.iter().take(8).collect::<Vec<_>>(),
        });
    }
    let before = out_rows.len();
    if o.dedupe {
        let skip = usize::from(o.source_column);
        let mut seen = HashSet::new();
        out_rows.retain(|r| seen.insert(r[skip..].iter().map(|c| o.norm(c)).collect::<Vec<_>>()));
    }
    json!({
        "ok": true,
        "csv": write_csv(None, &out_rows, d),
        "header": [],
        "rows": out_rows.len(),
        "removed": before - out_rows.len(),
        "files": per_file,
        "preview": out_rows.iter().take(8).collect::<Vec<_>>(),
    })
}

// ---------------------------------------------------------------- compare

/// The first column, present in both, whose values are filled and unique in both: an ID.
fn pick_key(a: &Table, b: &Table) -> Option<String> {
    a.header.iter().find(|h| {
        b.header.contains(h)
            && [a, b].iter().all(|t| {
                let i = t.header.iter().position(|x| x == *h).unwrap();
                let mut seen = HashSet::new();
                !t.rows.is_empty() && t.rows.iter().all(|r| r.get(i).is_some_and(|v| !v.trim().is_empty() && seen.insert(v.trim().to_string())))
            })
    }).cloned()
}

pub fn compare_json(old: &str, new: &str, o: &OpOpts) -> Value {
    let a = match read(old, &o.read_opts()) {
        Ok(t) => t,
        Err(e) => return err(e, "The first file"),
    };
    let b = match read(new, &o.read_opts()) {
        Ok(t) => t,
        Err(e) => return err(e, "The second file"),
    };
    let common: Vec<String> = a.header.iter().filter(|h| b.header.contains(h)).cloned().collect();
    let only_a: Vec<String> = a.header.iter().filter(|h| !b.header.contains(h)).cloned().collect();
    let only_b: Vec<String> = b.header.iter().filter(|h| !a.header.contains(h)).cloned().collect();
    // Nothing to compare on: every row would look the same (an empty match), so say so instead.
    if common.is_empty() {
        return json!({ "ok": false, "error": "The two files have no column names in common, so their rows cannot be matched. Check that both have the same header row (names must match exactly, including upper and lower case)." });
    }
    let first_line = if o.no_header { 1 } else { 2 };
    let wanted: Vec<String> = o.columns.iter().filter(|c| c.as_str() != "auto").cloned().collect();
    let key: Vec<String> = if wanted.iter().any(|c| c == "*rows*") {
        Vec::new()
    } else if !wanted.is_empty() {
        for c in &wanted {
            if !common.contains(c) {
                return json!({ "ok": false, "error": format!("The key column “{c}” must be in both files.") });
            }
        }
        wanted
    } else {
        pick_key(&a, &b).into_iter().collect()
    };
    let union: Vec<String> = a.header.iter().chain(only_b.iter()).cloned().collect();
    let mut diff_rows: Vec<Vec<String>> = Vec::new(); // for the differences CSV: change, then union columns
    let row_union = |t: &Table, r: &[String]| -> Vec<String> { union.iter().map(|c| cell(t, r, c).to_string()).collect() };

    if key.is_empty() {
        // Whole rows, compared on the columns both files have; copies counted.
        let sig = |t: &Table, r: &[String]| -> Vec<String> { common.iter().map(|c| o.norm(cell(t, r, c))).collect() };
        let mut count: HashMap<Vec<String>, i64> = HashMap::new();
        for r in &b.rows {
            *count.entry(sig(&b, r)).or_default() += 1;
        }
        let mut removed = Vec::new();
        for (i, r) in a.rows.iter().enumerate() {
            let s = sig(&a, r);
            match count.get_mut(&s) {
                Some(n) if *n > 0 => *n -= 1,
                _ => removed.push(i),
            }
        }
        let mut count_a: HashMap<Vec<String>, i64> = HashMap::new();
        for r in &a.rows {
            *count_a.entry(sig(&a, r)).or_default() += 1;
        }
        let mut added = Vec::new();
        for (i, r) in b.rows.iter().enumerate() {
            let s = sig(&b, r);
            match count_a.get_mut(&s) {
                Some(n) if *n > 0 => *n -= 1,
                _ => added.push(i),
            }
        }
        for &i in &removed {
            let mut r = vec!["removed".to_string()];
            r.extend(row_union(&a, &a.rows[i]));
            diff_rows.push(r);
        }
        for &i in &added {
            let mut r = vec!["added".to_string()];
            r.extend(row_union(&b, &b.rows[i]));
            diff_rows.push(r);
        }
        let mut h = vec!["change".to_string()];
        h.extend(union.iter().cloned());
        return json!({
            "ok": true, "key": [], "header": union,
            "columns_added": only_b, "columns_removed": only_a,
            "added": added.len(), "removed": removed.len(), "changed": 0,
            "same": a.rows.len() - removed.len(),
            "rows_a": a.rows.len(), "rows_b": b.rows.len(),
            "list_added": added.iter().take(SHOW).map(|&i| json!({ "line": i + first_line, "row": row_union(&b, &b.rows[i]) })).collect::<Vec<_>>(),
            "list_removed": removed.iter().take(SHOW).map(|&i| json!({ "line": i + first_line, "row": row_union(&a, &a.rows[i]) })).collect::<Vec<_>>(),
            "list_changed": [],
            "csv": write_csv(Some(&h), &diff_rows, a.delimiter),
            "duplicate_keys": 0,
        });
    }

    // By key: rows with the same key are the same record; the other common columns are compared.
    let kv = |t: &Table, r: &[String]| -> Vec<String> { key.iter().map(|c| o.norm(cell(t, r, c))).collect() };
    let mut index_b: HashMap<Vec<String>, usize> = HashMap::new();
    let mut dup_keys = 0usize;
    for (i, r) in b.rows.iter().enumerate() {
        if index_b.insert(kv(&b, r), i).is_some() {
            dup_keys += 1;
        }
    }
    let mut seen_a: HashSet<Vec<String>> = HashSet::new();
    let compare_cols: Vec<&String> = common.iter().filter(|c| !key.contains(c)).collect();
    let (mut removed, mut changed, mut same) = (Vec::new(), Vec::new(), 0usize);
    let mut matched_b: HashSet<usize> = HashSet::new();
    for (i, r) in a.rows.iter().enumerate() {
        let k = kv(&a, r);
        if !seen_a.insert(k.clone()) {
            dup_keys += 1;
        }
        match index_b.get(&k) {
            None => removed.push(i),
            Some(&j) => {
                matched_b.insert(j);
                let cells: Vec<Value> = compare_cols
                    .iter()
                    .filter(|c| o.norm(cell(&a, r, c)) != o.norm(cell(&b, &b.rows[j], c)))
                    .map(|c| json!({ "column": c, "old": cell(&a, r, c), "new": cell(&b, &b.rows[j], c) }))
                    .collect();
                if cells.is_empty() {
                    same += 1;
                } else {
                    changed.push((i, j, cells));
                }
            }
        }
    }
    let added: Vec<usize> = (0..b.rows.len()).filter(|j| !matched_b.contains(j) && index_b.get(&kv(&b, &b.rows[*j])) == Some(j)).collect();
    let key_text = |t: &Table, r: &[String]| -> Vec<String> { key.iter().map(|c| cell(t, r, c).to_string()).collect() };
    for &i in &removed {
        let mut r = vec!["removed".to_string()];
        r.extend(row_union(&a, &a.rows[i]));
        diff_rows.push(r);
    }
    for &j in &added {
        let mut r = vec!["added".to_string()];
        r.extend(row_union(&b, &b.rows[j]));
        diff_rows.push(r);
    }
    for (i, j, cells) in &changed {
        let mut r = vec!["changed".to_string()];
        let changed_cols: HashSet<&str> = cells.iter().map(|c| c["column"].as_str().unwrap()).collect();
        for c in &union {
            r.push(if changed_cols.contains(c.as_str()) {
                format!("{} → {}", cell(&a, &a.rows[*i], c), cell(&b, &b.rows[*j], c))
            } else if b.header.contains(c) {
                cell(&b, &b.rows[*j], c).to_string()
            } else {
                cell(&a, &a.rows[*i], c).to_string()
            });
        }
        diff_rows.push(r);
    }
    let mut h = vec!["change".to_string()];
    h.extend(union.iter().cloned());
    json!({
        "ok": true, "key": key, "header": union,
        "columns_added": only_b, "columns_removed": only_a,
        "added": added.len(), "removed": removed.len(), "changed": changed.len(), "same": same,
        "rows_a": a.rows.len(), "rows_b": b.rows.len(),
        "list_added": added.iter().take(SHOW).map(|&j| json!({ "line": j + first_line, "key": key_text(&b, &b.rows[j]), "row": row_union(&b, &b.rows[j]) })).collect::<Vec<_>>(),
        "list_removed": removed.iter().take(SHOW).map(|&i| json!({ "line": i + first_line, "key": key_text(&a, &a.rows[i]), "row": row_union(&a, &a.rows[i]) })).collect::<Vec<_>>(),
        "list_changed": changed.iter().take(SHOW).map(|(i, j, cells)| json!({ "line_old": i + first_line, "line_new": j + first_line, "key": key_text(&a, &a.rows[*i]), "cells": cells })).collect::<Vec<_>>(),
        "csv": write_csv(Some(&h), &diff_rows, a.delimiter),
        "duplicate_keys": dup_keys,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn o() -> OpOpts {
        OpOpts::default()
    }

    #[test]
    fn dedupe_whole_rows_and_by_column() {
        let csv = "email,name\na@x.com,Ann\nb@x.com,Bo\na@x.com,Ann\nA@X.com ,Ann\n";
        let r = dedupe_json(csv, &o());
        assert_eq!(r["removed"], 1);
        assert_eq!(r["csv"], "email,name\r\na@x.com,Ann\r\nb@x.com,Bo\r\nA@X.com ,Ann\r\n");
        assert_eq!(r["examples"][0]["lines"], json!([2, 4]));
        let loose = dedupe_json(csv, &OpOpts { ignore_case: true, trim: true, ..o() });
        assert_eq!(loose["removed"], 2);
        let last = dedupe_json("id,v\n1,a\n1,b\n2,c\n", &OpOpts { columns: vec!["id".into()], keep_last: true, ..o() });
        assert_eq!(last["csv"], "id,v\r\n1,b\r\n2,c\r\n");
        assert_eq!(dedupe_json(csv, &OpOpts { columns: vec!["nope".into()], ..o() })["ok"], false);
    }

    #[test]
    fn merge_lines_up_columns_by_name() {
        let files = vec![("jan.csv".to_string(), "id,name\n1,Ann\n".to_string()), ("feb.csv".to_string(), "name,id,city\nBo,2,Paris\nAnn,1,\n".to_string())];
        let r = merge_json(&files, &OpOpts { source_column: true, ..o() });
        assert_eq!(r["csv"], "source_file,id,name,city\r\njan.csv,1,Ann,\r\nfeb.csv,2,Bo,Paris\r\nfeb.csv,1,Ann,\r\n");
        assert_eq!(r["files"][0]["missing"], json!(["city"]));
        let d = merge_json(&files, &OpOpts { source_column: true, dedupe: true, ..o() });
        assert_eq!(d["removed"], 1, "the same row from two files is a copy, whatever the file");
        assert_eq!(merge_json(&[], &o())["ok"], false);
    }

    #[test]
    fn compare_by_detected_key() {
        let old = "id,name,price\n1,Lamp,39\n2,Desk,120\n3,Chair,60\n";
        let new = "id,price,name,stock\n1,39,Lamp,4\n2,135,Desk,1\n4,9,Mug,30\n";
        let r = compare_json(old, new, &o());
        assert_eq!(r["key"], json!(["id"]));
        assert_eq!((r["added"].as_u64(), r["removed"].as_u64(), r["changed"].as_u64(), r["same"].as_u64()), (Some(1), Some(1), Some(1), Some(1)));
        assert_eq!(r["list_changed"][0]["cells"], json!([{ "column": "price", "old": "120", "new": "135" }]));
        assert_eq!(r["columns_added"], json!(["stock"]));
        let csv = r["csv"].as_str().unwrap();
        assert!(csv.starts_with("change,id,name,price,stock\r\n"));
        assert!(csv.contains("changed,2,Desk,120 → 135,1"));
        assert!(csv.contains("removed,3,Chair,60,"));
        assert!(csv.contains("added,4,Mug,9,30"));
    }

    #[test]
    fn compare_whole_rows_counts_copies() {
        let r = compare_json("a,b\n1,x\n1,x\n2,y\n", "a,b\n1,x\n3,z\n", &OpOpts { columns: vec!["*rows*".into()], ..o() });
        assert_eq!(r["removed"], 2); // one of the two 1,x copies, and 2,y
        assert_eq!(r["added"], 1);
        assert_eq!(r["same"], 1);
    }

    #[test]
    fn no_shared_columns_is_not_the_same() {
        let r = compare_json("Id,Name\n1,a\n", "id,name\n9,z\n", &o());
        assert_eq!(r["ok"], false);
        assert!(r["error"].as_str().unwrap().contains("no column names in common"));
    }

    #[test]
    fn compare_options() {
        let r = compare_json("id,n\n1,Ann \n", "id,n\n1,ann\n", &OpOpts { ignore_case: true, trim: true, ..o() });
        assert_eq!(r["changed"], 0);
        let k = compare_json("id,n\n1,a\n", "id,n\n1,b\n", &OpOpts { columns: vec!["missing".into()], ..o() });
        assert_eq!(k["ok"], false);
        // No unique column: falls back to whole rows.
        let w = compare_json("a\n1\n1\n", "a\n1\n", &o());
        assert_eq!(w["key"], json!([]));
        assert_eq!(w["removed"], 1);
    }
}
