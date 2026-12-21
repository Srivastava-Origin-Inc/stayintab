//! Find and replace in text: plain text or regular expressions, case and whole-word options,
//! \n and \t in the boxes, and the position of every replacement for highlighting.
//! Positions are in UTF-16 units, as JavaScript counts them.

use regex::RegexBuilder;
use serde::Deserialize;
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

fn err(e: impl ToString) -> String {
    json!({ "ok": false, "error": e.to_string() }).to_string()
}

// ---------- Find and replace ----------

#[derive(Deserialize, Default)]
#[serde(default)]
pub struct FindOpts {
    pub regex: bool,
    pub ci: bool,
    pub word: bool,
    /// Read \n, \t and \\ in the boxes as a new line, a tab and a backslash.
    pub escapes: bool,
    /// Only report matches; do not replace.
    pub count_only: bool,
}

fn unescape(s: &str) -> String {
    let mut out = String::new();
    let mut it = s.chars();
    while let Some(c) = it.next() {
        if c == '\\' {
            match it.next() {
                Some('n') => out.push('\n'),
                Some('t') => out.push('\t'),
                Some('r') => out.push('\r'),
                Some('\\') => out.push('\\'),
                Some(o) => { out.push('\\'); out.push(o); }
                None => out.push('\\'),
            }
        } else {
            out.push(c);
        }
    }
    out
}

fn u16_len(s: &str) -> usize {
    s.chars().map(char::len_utf16).sum()
}

pub fn find_replace(text: &str, find: &str, repl: &str, o: &FindOpts) -> Value {
    if find.is_empty() {
        return json!({ "ok": false, "error": "Type what to find." });
    }
    let find_s = if o.escapes && !o.regex { unescape(find) } else { find.to_string() };
    let repl_s = if o.escapes { unescape(repl) } else { repl.to_string() };
    let mut pat = if o.regex { find_s.clone() } else { regex::escape(&find_s) };
    if o.word {
        pat = format!(r"\b(?:{})\b", pat);
    }
    let re = match RegexBuilder::new(&pat).case_insensitive(o.ci).multi_line(true).size_limit(20 << 20).build() {
        Ok(r) => r,
        Err(e) => {
            let m = e.to_string();
            let first = m.lines().last().unwrap_or("").trim().trim_start_matches("error: ").to_string();
            return json!({ "ok": false, "error": format!("The pattern is not valid: {}", if first.is_empty() { m } else { first }) });
        }
    };
    let mut out = String::with_capacity(text.len());
    let mut marks: Vec<[usize; 2]> = vec![];
    let mut out16 = 0usize;
    let mut last = 0;
    let mut count = 0usize;
    for caps in re.captures_iter(text) {
        let m = caps.get(0).unwrap();
        count += 1;
        if o.count_only {
            continue;
        }
        let between = &text[last..m.start()];
        out.push_str(between);
        out16 += u16_len(between);
        let mut piece = String::new();
        if o.regex {
            caps.expand(&repl_s, &mut piece);
        } else {
            piece.push_str(&repl_s);
        }
        let l16 = u16_len(&piece);
        if marks.len() < 2000 {
            marks.push([out16, out16 + l16]);
        }
        out.push_str(&piece);
        out16 += l16;
        last = m.end();
    }
    if o.count_only {
        return json!({ "ok": true, "count": count });
    }
    out.push_str(&text[last..]);
    json!({ "ok": true, "count": count, "output": out, "marks": marks })
}

#[wasm_bindgen]
pub fn replace(text: &str, find: &str, repl: &str, opts_json: &str) -> String {
    match serde_json::from_str::<FindOpts>(opts_json) {
        Ok(o) => find_replace(text, find, repl, &o).to_string(),
        Err(e) => err(e),
    }
}


#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn replacing() {
        let o = FindOpts { escapes: true, ..Default::default() };
        let r = find_replace("a, b, c", ", ", "\\n", &o);
        assert_eq!(r["output"], "a\nb\nc");
        assert_eq!(r["count"], 2);
        let r = find_replace("Cat cat category", "cat", "dog", &FindOpts { ci: true, word: true, ..Default::default() });
        assert_eq!(r["output"], "dog dog category");
        let r = find_replace("2026-12-21", r"(\d+)-(\d+)-(\d+)", "$3/$2/$1", &FindOpts { regex: true, ..Default::default() });
        assert_eq!(r["output"], "21/12/2026");
        let r = find_replace("a.b", ".", "!", &FindOpts::default());
        assert_eq!(r["output"], "a!b");
        let r = find_replace("é😀x", "x", "yz", &FindOpts::default());
        assert_eq!(r["marks"][0], json!([3, 5]));
        let r = find_replace("abc", "(", "", &FindOpts { regex: true, ..Default::default() });
        assert_eq!(r["ok"], false);
        assert!(r["error"].as_str().unwrap().starts_with("The pattern is not valid"));
        let r = find_replace("é café É", "é", "e", &FindOpts { ci: true, ..Default::default() });
        assert_eq!(r["output"], "e cafe e");
    }

}
