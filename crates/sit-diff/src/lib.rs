//! Text compare. Returns line hunks with inline (word-level) changes.
//!
//! `compare(left, right, opts_json)` returns
//! `{"ok":true,"stats":{"added":n,"removed":n,"same":n},"rows":[...]}` where each row is
//! `{"tag":"equal|delete|insert","old":3,"new":4,"parts":[{"t":"text","em":false},...]}`.

use serde::Deserialize;
use serde_json::{json, Value};
use similar::{ChangeTag, TextDiff};
use wasm_bindgen::prelude::*;

#[derive(Deserialize, Default)]
#[serde(default)]
pub struct Opts {
    /// Ignore leading/trailing whitespace on each line.
    pub trim: bool,
    /// Compare case-insensitively.
    pub ignore_case: bool,
    /// Collapse unchanged runs longer than this to a marker (0 = show all).
    pub context: usize,
}

fn normalise(s: &str, o: &Opts) -> String {
    let lines = s.lines().map(|l| {
        let l = if o.trim { l.trim() } else { l };
        if o.ignore_case { l.to_lowercase() } else { l.to_string() }
    });
    let mut out = lines.collect::<Vec<_>>().join("\n");
    out.push('\n');
    out
}

pub fn compare_with(left: &str, right: &str, o: &Opts) -> Value {
    // When normalising, diff the normalised text but display the original lines.
    let (l_norm, r_norm) = (normalise(left, o), normalise(right, o));
    let l_orig: Vec<&str> = left.lines().collect();
    let r_orig: Vec<&str> = right.lines().collect();
    let diff = TextDiff::from_lines(&l_norm, &r_norm);

    let (mut added, mut removed, mut same) = (0, 0, 0);
    let mut rows = Vec::new();
    for op in diff.ops() {
        for change in diff.iter_inline_changes(op) {
            let tag = change.tag();
            let old = change.old_index();
            let new = change.new_index();
            let display = match (tag, old, new) {
                (ChangeTag::Insert, _, Some(n)) => r_orig.get(n).copied(),
                (_, Some(o), _) => l_orig.get(o).copied(),
                _ => None,
            };
            let normalised = o.trim || o.ignore_case;
            let parts: Vec<Value> = if normalised || tag == ChangeTag::Equal {
                vec![json!({ "t": display.unwrap_or(""), "em": false })]
            } else {
                change
                    .iter_strings_lossy()
                    .map(|(em, s)| json!({ "t": s.trim_end_matches('\n'), "em": em }))
                    .filter(|p| p["t"] != "")
                    .collect()
            };
            match tag {
                ChangeTag::Equal => same += 1,
                ChangeTag::Insert => added += 1,
                ChangeTag::Delete => removed += 1,
            }
            rows.push(json!({
                "tag": match tag { ChangeTag::Equal => "equal", ChangeTag::Insert => "insert", ChangeTag::Delete => "delete" },
                "old": old.map(|i| i + 1),
                "new": new.map(|i| i + 1),
                "parts": parts,
            }));
        }
    }
    if o.context > 0 {
        rows = collapse(rows, o.context);
    }
    json!({ "ok": true, "identical": added == 0 && removed == 0,
            "stats": { "added": added, "removed": removed, "same": same }, "rows": rows })
}

/// Replace runs of equal rows longer than 2*ctx with a `{"tag":"skip","count":n}` marker.
fn collapse(rows: Vec<Value>, ctx: usize) -> Vec<Value> {
    let mut out = Vec::new();
    let mut i = 0;
    while i < rows.len() {
        if rows[i]["tag"] != "equal" {
            out.push(rows[i].clone());
            i += 1;
            continue;
        }
        let start = i;
        while i < rows.len() && rows[i]["tag"] == "equal" {
            i += 1;
        }
        let run = &rows[start..i];
        let head = if start == 0 { 0 } else { ctx };
        let tail = if i == rows.len() { 0 } else { ctx };
        if run.len() > head + tail + 1 {
            out.extend_from_slice(&run[..head]);
            out.push(json!({ "tag": "skip", "count": run.len() - head - tail }));
            out.extend_from_slice(&run[run.len() - tail..]);
        } else {
            out.extend_from_slice(run);
        }
    }
    out
}

#[wasm_bindgen]
pub fn compare(left: &str, right: &str, opts_json: &str) -> String {
    let o: Opts = serde_json::from_str(opts_json).unwrap_or_default();
    compare_with(left, right, &o).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn identical() {
        let r = compare_with("a\nb", "a\nb\n", &Opts::default());
        assert_eq!(r["identical"], true);
    }

    #[test]
    fn counts_and_inline_parts() {
        let r = compare_with("one\ntwo apples\nthree", "one\ntwo pears\nthree\nfour", &Opts::default());
        assert_eq!(r["stats"]["added"], 2);
        assert_eq!(r["stats"]["removed"], 1);
        let del = r["rows"].as_array().unwrap().iter().find(|x| x["tag"] == "delete").unwrap();
        assert!(del["parts"].as_array().unwrap().iter().any(|p| p["em"] == true && p["t"] == "apples"));
    }

    #[test]
    fn trim_and_case_options() {
        let o = Opts { trim: true, ignore_case: true, context: 0 };
        assert_eq!(compare_with("  Hello ", "hello", &o)["identical"], true);
        assert_eq!(compare_with("  Hello ", "hello", &Opts::default())["identical"], false);
    }

    #[test]
    fn collapses_long_equal_runs() {
        let l: String = (0..20).map(|i| format!("l{i}\n")).collect();
        let r = l.replace("l10\n", "x\n");
        let o = Opts { context: 2, ..Default::default() };
        let rows = compare_with(&l, &r, &o)["rows"].as_array().unwrap().clone();
        assert!(rows.iter().any(|x| x["tag"] == "skip"));
        assert!(rows.len() < 12);
    }
}
