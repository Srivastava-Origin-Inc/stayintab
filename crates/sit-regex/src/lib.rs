//! Regular expression tester and explainer.
//!
//! Matching uses fancy-regex: Rust's linear-time regex engine plus a backtracking engine for
//! look-around and back-references, with a backtracking limit so a pathological pattern
//! reports an error instead of freezing the tab. Offsets are returned in UTF-16 code units so
//! the browser can highlight them directly. Replacement strings use JavaScript's syntax
//! ($1, $<name>, $&, $`, $', $$).

use fancy_regex::{Captures, Regex, RegexBuilder};
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

const MAX_MATCHES: usize = 1000;
const BACKTRACK_LIMIT: usize = 1_000_000;

/// Converts byte offsets into UTF-16 offsets, walking forward (offsets must not decrease
/// between calls, or it restarts from the beginning).
struct U16 {
    byte: usize,
    unit: usize,
}

impl U16 {
    fn new() -> Self {
        U16 { byte: 0, unit: 0 }
    }
    fn at(&mut self, text: &str, b: usize) -> usize {
        if b < self.byte {
            self.byte = 0;
            self.unit = 0;
        }
        self.unit += text[self.byte..b].chars().map(char::len_utf16).sum::<usize>();
        self.byte = b;
        self.unit
    }
}

fn build(pattern: &str, flags: &str) -> Result<Regex, String> {
    for c in flags.chars() {
        if !"gimsxu".contains(c) {
            return Err(format!("Unknown flag {}. Use g, i, m, s or x.", c));
        }
    }
    RegexBuilder::new(pattern)
        .case_insensitive(flags.contains('i'))
        .multi_line(flags.contains('m'))
        .dot_matches_new_line(flags.contains('s'))
        .ignore_whitespace(flags.contains('x'))
        .backtrack_limit(BACKTRACK_LIMIT)
        .build()
        .map_err(|e| friendly(&e.to_string()))
}

fn friendly(e: &str) -> String {
    let e = e.replace("Parsing error at position", "Error at character");
    if e.contains("BacktrackLimitExceeded") || e.contains("backtrack") && e.contains("limit") {
        return "The pattern backtracked too much and was stopped. Nested quantifiers such as (a+)+ cause this; make the inner part more specific or use an atomic group (?>…).".into();
    }
    e
}

fn group_names(re: &Regex) -> Vec<Option<String>> {
    re.capture_names().map(|n| n.map(str::to_string)).collect()
}

pub fn test_json(pattern: &str, flags: &str, text: &str) -> Value {
    if pattern.is_empty() {
        return json!({ "ok": false, "error": "Enter a pattern." });
    }
    let re = match build(pattern, flags) {
        Ok(r) => r,
        Err(e) => return json!({ "ok": false, "error": e }),
    };
    let names = group_names(&re);
    let global = flags.contains('g');
    let mut conv = U16::new();
    let mut matches = vec![];
    let mut truncated = false;
    for caps in re.captures_iter(text) {
        let caps = match caps {
            Ok(c) => c,
            Err(e) => return json!({ "ok": false, "error": friendly(&format!("{:?}", e)) }),
        };
        if matches.len() == MAX_MATCHES {
            truncated = true;
            break;
        }
        // Group offsets can go backwards relative to the whole match (look-behind), so use
        // a fresh converter for groups.
        let m = caps.get(0).unwrap();
        let (s, e) = (conv.at(text, m.start()), conv.at(text, m.end()));
        let mut groups = vec![];
        for i in 1..caps.len() {
            let mut gc = U16::new();
            groups.push(match caps.get(i) {
                Some(g) => json!({ "n": i, "name": names.get(i).cloned().flatten(), "text": g.as_str(), "start": gc.at(text, g.start()), "end": gc.at(text, g.end()) }),
                None => json!({ "n": i, "name": names.get(i).cloned().flatten(), "text": null }),
            });
        }
        matches.push(json!({ "text": m.as_str(), "start": s, "end": e, "groups": groups }));
        if !global {
            break;
        }
    }
    json!({
        "ok": true,
        "count": matches.len(),
        "truncated": truncated,
        "groups": names.len().saturating_sub(1),
        "names": names.iter().skip(1).cloned().collect::<Vec<_>>(),
        "matches": matches,
    })
}

/// Expand a JavaScript-style replacement template for one match.
fn expand(tpl: &str, caps: &Captures<str>, text: &str, names: &[Option<String>]) -> String {
    let m = caps.get(0).unwrap();
    let ngroups = caps.len() - 1;
    let mut out = String::new();
    let b = tpl.as_bytes();
    let mut i = 0;
    while i < b.len() {
        if b[i] != b'$' || i + 1 == b.len() {
            let ch = tpl[i..].chars().next().unwrap();
            out.push(ch);
            i += ch.len_utf8();
            continue;
        }
        let n = b[i + 1];
        match n {
            b'$' => { out.push('$'); i += 2; }
            b'&' => { out.push_str(m.as_str()); i += 2; }
            b'`' => { out.push_str(&text[..m.start()]); i += 2; }
            b'\'' => { out.push_str(&text[m.end()..]); i += 2; }
            b'<' => {
                match tpl[i + 2..].find('>') {
                    Some(end) if names.iter().any(|x| x.is_some()) => {
                        let name = &tpl[i + 2..i + 2 + end];
                        if let Some(idx) = names.iter().position(|x| x.as_deref() == Some(name)) {
                            if let Some(g) = caps.get(idx) {
                                out.push_str(g.as_str());
                            }
                        }
                        i += 3 + end;
                    }
                    _ => { out.push('$'); i += 1; }
                }
            }
            b'0'..=b'9' => {
                // Two digits if that names an existing group, else one digit.
                let d1 = (n - b'0') as usize;
                let two = if i + 2 < b.len() && b[i + 2].is_ascii_digit() { Some(d1 * 10 + (b[i + 2] - b'0') as usize) } else { None };
                if let Some(g2) = two.filter(|g| *g >= 1 && *g <= ngroups) {
                    if let Some(g) = caps.get(g2) { out.push_str(g.as_str()); }
                    i += 3;
                } else if d1 >= 1 && d1 <= ngroups {
                    if let Some(g) = caps.get(d1) { out.push_str(g.as_str()); }
                    i += 2;
                } else {
                    out.push('$');
                    i += 1;
                }
            }
            _ => { out.push('$'); i += 1; }
        }
    }
    out
}

pub fn replace_json(pattern: &str, flags: &str, text: &str, tpl: &str) -> Value {
    if pattern.is_empty() {
        return json!({ "ok": false, "error": "Enter a pattern." });
    }
    let re = match build(pattern, flags) {
        Ok(r) => r,
        Err(e) => return json!({ "ok": false, "error": e }),
    };
    let names = group_names(&re);
    let mut out = String::new();
    let mut last = 0;
    let mut n = 0;
    for caps in re.captures_iter(text) {
        let caps = match caps {
            Ok(c) => c,
            Err(e) => return json!({ "ok": false, "error": friendly(&format!("{:?}", e)) }),
        };
        let m = caps.get(0).unwrap();
        out.push_str(&text[last..m.start()]);
        out.push_str(&expand(tpl, &caps, text, &names));
        last = m.end();
        n += 1;
        if !flags.contains('g') {
            break;
        }
    }
    out.push_str(&text[last..]);
    json!({ "ok": true, "result": out, "replaced": n })
}

// ---------- explanation ----------

pub struct Tok {
    text: String,
    depth: usize,
    meaning: String,
}

fn escape_meaning(c: char) -> Option<&'static str> {
    Some(match c {
        'd' => "a digit (0–9, and other Unicode digits)",
        'D' => "any character that is not a digit",
        'w' => "a word character (letter, digit or underscore)",
        'W' => "any character that is not a word character",
        's' => "a whitespace character (space, tab, line break…)",
        'S' => "any character that is not whitespace",
        'b' => "a word boundary",
        'B' => "a position that is not a word boundary",
        'A' => "the very start of the text",
        'z' => "the very end of the text",
        'Z' => "the end of the text, before a final line break",
        'n' => "a line feed (new line)",
        'r' => "a carriage return",
        't' => "a tab",
        'f' => "a form feed",
        'v' => "a vertical tab",
        'h' => "a horizontal whitespace character",
        'K' => "keep: reset the start of the reported match here",
        'G' => "the position where the previous match ended",
        _ => return None,
    })
}

fn quantifier_meaning(q: &str) -> String {
    let lazy = q.len() > 1 && q.ends_with('?') && q != "?";
    let poss = q.len() > 1 && q.ends_with('+') && q != "+";
    let core = if lazy || poss { &q[..q.len() - 1] } else { q };
    let base = match core {
        "*" => "zero or more times".to_string(),
        "+" => "one or more times".to_string(),
        "?" => "optionally (zero or one time)".to_string(),
        _ => {
            let inner = &core[1..core.len() - 1];
            match inner.split_once(',') {
                None => format!("exactly {} times", inner),
                Some((a, "")) => format!("{} or more times", if a.is_empty() { "0" } else { a }),
                Some((a, b)) => format!("between {} and {} times", if a.is_empty() { "0" } else { a }, b),
            }
        }
    };
    if lazy {
        format!("{}, as few as possible (lazy)", base)
    } else if poss {
        format!("{}, never giving back (possessive)", base)
    } else {
        format!("{}, as many as possible", base)
    }
}

fn describe_char(c: char) -> String {
    match c {
        ' ' => "a space".into(),
        _ => format!("the character {}", c),
    }
}

/// Split a pattern into tokens with plain-English meanings.
pub fn explain_tokens(pattern: &str, flags: &str) -> Result<Vec<Tok>, String> {
    let chars: Vec<char> = pattern.chars().collect();
    let extended = flags.contains('x');
    let mut toks: Vec<Tok> = vec![];
    let mut depth = 0usize;
    let mut i = 0;
    let push = |toks: &mut Vec<Tok>, text: String, depth: usize, meaning: String| toks.push(Tok { text, depth, meaning });
    while i < chars.len() {
        let c = chars[i];
        let start = i;
        match c {
            '\\' => {
                i += 1;
                let Some(&e) = chars.get(i) else { return Err("The pattern ends with a lone backslash.".into()) };
                i += 1;
                let mut text: String = chars[start..i].iter().collect();
                let meaning = if let Some(m) = escape_meaning(e) {
                    m.to_string()
                } else if e.is_ascii_digit() && e != '0' {
                    while i < chars.len() && chars[i].is_ascii_digit() { i += 1; }
                    text = chars[start..i].iter().collect();
                    format!("the same text that group {} matched", &text[1..])
                } else if e == 'k' && chars.get(i) == Some(&'<') {
                    let end = chars[i..].iter().position(|&c| c == '>').map(|p| i + p).ok_or("Unclosed \\k<name>")?;
                    let name: String = chars[i + 1..end].iter().collect();
                    i = end + 1;
                    text = chars[start..i].iter().collect();
                    format!("the same text that group “{}” matched", name)
                } else if (e == 'p' || e == 'P') && i < chars.len() {
                    let name: String = if chars[i] == '{' {
                        let end = chars[i..].iter().position(|&c| c == '}').map(|p| i + p).ok_or("Unclosed \\p{…}")?;
                        let n: String = chars[i + 1..end].iter().collect();
                        i = end + 1;
                        n
                    } else {
                        i += 1;
                        chars[i - 1].to_string()
                    };
                    text = chars[start..i].iter().collect();
                    format!("{} character in the Unicode class {}", if e == 'p' { "a" } else { "any" }, if e == 'P' { format!("other than {}", name) } else { name })
                } else if e == 'x' || e == 'u' {
                    if chars.get(i) == Some(&'{') {
                        let end = chars[i..].iter().position(|&c| c == '}').map(|p| i + p).ok_or("Unclosed \\x{…}")?;
                        i = end + 1;
                    } else {
                        let n = if e == 'x' { 2 } else { 4 };
                        i = (i + n).min(chars.len());
                    }
                    text = chars[start..i].iter().collect();
                    format!("the character with code {}", &text[2..].trim_matches(|c| c == '{' || c == '}'))
                } else if e.is_ascii_alphanumeric() {
                    format!("the escape \\{} (check that your engine supports it)", e)
                } else {
                    format!("a literal {}", e)
                };
                push(&mut toks, text, depth, meaning);
            }
            '[' => {
                i += 1;
                let neg = chars.get(i) == Some(&'^');
                if neg { i += 1; }
                if chars.get(i) == Some(&']') { i += 1; }
                let mut nest = 0;
                while i < chars.len() {
                    match chars[i] {
                        '\\' => i += 1,
                        '[' => nest += 1,
                        ']' if nest == 0 => break,
                        ']' => nest -= 1,
                        _ => {}
                    }
                    i += 1;
                }
                if i >= chars.len() {
                    return Err("A character class [ is not closed with ].".into());
                }
                i += 1;
                let text: String = chars[start..i].iter().collect();
                let inner = &text[if neg { 2 } else { 1 }..text.len() - 1];
                push(&mut toks, text.clone(), depth, format!("{} character {} {}", if neg { "any" } else { "one" }, if neg { "except" } else { "from" }, class_text(inner)));
            }
            '(' => {
                let rest: String = chars[i..chars.len().min(i + 4)].iter().collect();
                let (len, meaning): (usize, String) = if rest.starts_with("(?:") {
                    (3, "start of a group that is not captured".into())
                } else if rest.starts_with("(?=") {
                    (3, "look ahead: what follows must match (not included in the match)".into())
                } else if rest.starts_with("(?!") {
                    (3, "negative look ahead: what follows must not match".into())
                } else if rest.starts_with("(?<=") {
                    (4, "look behind: what comes before must match".into())
                } else if rest.starts_with("(?<!") {
                    (4, "negative look behind: what comes before must not match".into())
                } else if rest.starts_with("(?>") {
                    (3, "atomic group: once matched, never backtracks into it".into())
                } else if rest.starts_with("(?<") || rest.starts_with("(?P<") {
                    let off = if rest.starts_with("(?P<") { 4 } else { 3 };
                    let end = chars[i..].iter().position(|&c| c == '>').ok_or("A group name is not closed with >.")?;
                    let name: String = chars[i + off..i + end].iter().collect();
                    (end + 1, format!("start of capture group “{}”", name))
                } else if rest.starts_with("(?") {
                    let end = chars[i..].iter().position(|&c| c == ')' || c == ':').ok_or("Unclosed group.")?;
                    let fl: String = chars[i + 2..i + end].iter().collect();
                    if chars[i + end] == ')' {
                        push(&mut toks, chars[i..=i + end].iter().collect(), depth, format!("turn on flags {} from here", fl));
                        i += end + 1;
                        continue;
                    }
                    (end + 1, format!("start of a group with flags {}", fl))
                } else {
                    let n = toks.iter().filter(|t| t.meaning.starts_with("start of capture group")).count() + 1;
                    (1, format!("start of capture group {}", n))
                };
                i += len;
                push(&mut toks, chars[start..i].iter().collect(), depth, meaning);
                depth += 1;
            }
            ')' => {
                i += 1;
                if depth == 0 {
                    return Err("A ) has no matching (.".into());
                }
                depth -= 1;
                push(&mut toks, ")".into(), depth, "end of group".into());
            }
            '*' | '+' | '?' | '{' => {
                let mut q = String::new();
                if c == '{' {
                    let end = chars[i..].iter().position(|&c| c == '}');
                    let ok = end.map(|e| {
                        let inner: String = chars[i + 1..i + e].iter().collect();
                        !inner.is_empty() && inner.chars().all(|c| c.is_ascii_digit() || c == ',')
                    }) == Some(true);
                    if !ok {
                        i += 1;
                        push(&mut toks, "{".into(), depth, "the character {".into());
                        continue;
                    }
                    let e = end.unwrap();
                    q.extend(&chars[i..=i + e]);
                    i += e + 1;
                } else {
                    q.push(c);
                    i += 1;
                }
                if matches!(chars.get(i), Some('?') | Some('+')) {
                    q.push(chars[i]);
                    i += 1;
                }
                if toks.is_empty() {
                    return Err(format!("The quantifier {} has nothing before it to repeat.", q));
                }
                let m = quantifier_meaning(&q);
                push(&mut toks, q, depth, format!("repeat the previous item {}", m));
            }
            '^' => { i += 1; push(&mut toks, "^".into(), depth, if flags.contains('m') { "the start of a line".into() } else { "the start of the text".into() }); }
            '$' => { i += 1; push(&mut toks, "$".into(), depth, if flags.contains('m') { "the end of a line".into() } else { "the end of the text".into() }); }
            '.' => { i += 1; push(&mut toks, ".".into(), depth, if flags.contains('s') { "any character, including line breaks".into() } else { "any character except a line break".into() }); }
            '|' => { i += 1; push(&mut toks, "|".into(), depth, "or: the alternative on the left or the right".into()); }
            c if extended && c.is_whitespace() => { i += 1; }
            '#' if extended => {
                while i < chars.len() && chars[i] != '\n' { i += 1; }
                push(&mut toks, chars[start..i].iter().collect(), depth, "comment (ignored)".into());
            }
            _ => {
                // A run of literal characters, but leave the last one alone if a quantifier follows.
                let special = |c: char| "\\[]()*+?{|^$.".contains(c) || extended && (c.is_whitespace() || c == '#');
                let mut j = i;
                while j < chars.len() && !special(chars[j]) { j += 1; }
                if j < chars.len() && matches!(chars[j], '*' | '+' | '?' | '{') && j - i > 1 {
                    j -= 1;
                }
                let run: String = chars[i..j.max(i + 1)].iter().collect();
                i = j.max(i + 1);
                let meaning = if run.chars().count() == 1 { describe_char(run.chars().next().unwrap()) } else { format!("the text “{}”", run) };
                push(&mut toks, run, depth, meaning);
            }
        }
    }
    if depth > 0 {
        return Err("A ( group is not closed with ).".into());
    }
    Ok(toks)
}

fn class_text(inner: &str) -> String {
    let cs: Vec<char> = inner.chars().collect();
    let mut parts = vec![];
    let mut i = 0;
    while i < cs.len() {
        if cs[i] == '\\' && i + 1 < cs.len() {
            let e = cs[i + 1];
            parts.push(match e {
                'd' => "digits".to_string(),
                'w' => "word characters".to_string(),
                's' => "whitespace".to_string(),
                'D' => "non-digits".to_string(),
                'W' => "non-word characters".to_string(),
                'S' => "non-whitespace".to_string(),
                'n' => "line feed".to_string(),
                't' => "tab".to_string(),
                _ => e.to_string(),
            });
            i += 2;
        } else if i + 2 < cs.len() && cs[i + 1] == '-' {
            parts.push(format!("{}–{}", cs[i], cs[i + 2]));
            i += 3;
        } else {
            parts.push(if cs[i] == ' ' { "space".to_string() } else { cs[i].to_string() });
            i += 1;
        }
    }
    if parts.len() > 12 {
        return format!("[{}]", inner);
    }
    parts.join(", ")
}

pub fn explain_json(pattern: &str, flags: &str) -> Value {
    match explain_tokens(pattern, flags) {
        Ok(toks) => json!({ "ok": true, "tokens": toks.iter().map(|t| json!({ "text": t.text, "depth": t.depth, "meaning": t.meaning })).collect::<Vec<_>>() }),
        Err(e) => json!({ "ok": false, "error": e }),
    }
}

#[wasm_bindgen]
pub fn test(pattern: &str, flags: &str, text: &str) -> String {
    test_json(pattern, flags, text).to_string()
}

#[wasm_bindgen]
pub fn replace(pattern: &str, flags: &str, text: &str, replacement: &str) -> String {
    replace_json(pattern, flags, text, replacement).to_string()
}

#[wasm_bindgen]
pub fn explain(pattern: &str, flags: &str) -> String {
    explain_json(pattern, flags).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_and_groups() {
        let v = test_json(r"(?<user>[\w.]+)@(\w+)\.com", "g", "a.b@example.com, c@test.com");
        assert_eq!(v["count"], 2);
        assert_eq!(v["matches"][0]["groups"][0]["name"], "user");
        assert_eq!(v["matches"][0]["groups"][0]["text"], "a.b");
        assert_eq!(v["matches"][1]["groups"][1]["text"], "test");
        assert_eq!(v["matches"][1]["start"], 17);
        // Without g, only the first.
        assert_eq!(test_json(r"\d", "", "1 2 3")["count"], 1);
    }

    #[test]
    fn utf16_offsets() {
        // The emoji is two UTF-16 units; é is one.
        let v = test_json("x", "g", "é😀x");
        assert_eq!(v["matches"][0]["start"], 3);
        assert_eq!(v["matches"][0]["end"], 4);
    }

    #[test]
    fn flags_and_lookaround() {
        assert_eq!(test_json("^b", "gm", "a\nb")["count"], 1);
        assert_eq!(test_json("^b", "g", "a\nb")["count"], 0);
        assert_eq!(test_json("HELLO", "i", "hello")["count"], 1);
        assert_eq!(test_json(r"(?<=\$)\d+", "g", "$12 and 34")["matches"][0]["text"], "12");
        assert_eq!(test_json(r"\d+(?!px)\b", "g", "10px 20em 30")["count"], 1);
        assert_eq!(test_json(r"(\w)\1", "g", "aabbc")["count"], 2);
        assert_eq!(test_json("a.b", "s", "a\nb")["count"], 1);
    }

    #[test]
    fn errors_and_limits() {
        let v = test_json("(abc", "", "x");
        assert_eq!(v["ok"], false);
        let v = test_json("a", "q", "x");
        assert!(v["error"].as_str().unwrap().contains("Unknown flag"));
        // Without look-around or back-references the linear engine runs it: no blow-up.
        let v = test_json(r"^(a+)+$", "", &("a".repeat(40) + "!"));
        assert_eq!(v["count"], 0, "{}", v);
        // With a back-reference the backtracker runs, and the limit stops it.
        let v = test_json(r"^(a+)+\1$", "", &("a".repeat(40) + "!"));
        assert_eq!(v["ok"], false, "{}", v);
        assert!(v["error"].as_str().unwrap().contains("backtracked"), "{}", v);
        let v = test_json(r"\d", "g", &"1".repeat(1500));
        assert_eq!(v["truncated"], true);
        assert_eq!(v["count"], 1000);
    }

    #[test]
    fn replacement() {
        let r = replace_json(r"(\d{4})-(\d{2})-(\d{2})", "g", "2026-12-17 and 2027-01-02", "$3/$2/$1");
        assert_eq!(r["result"], "17/12/2026 and 02/01/2027");
        assert_eq!(r["replaced"], 2);
        let r = replace_json(r"(?<first>\w+) (?<last>\w+)", "", "Ada Lovelace", "$<last>, $<first> ($&) $$");
        assert_eq!(r["result"], "Lovelace, Ada (Ada Lovelace) $");
        assert_eq!(replace_json("b", "", "abc", "[$`|$']")["result"], "a[a|c]c");
        assert_eq!(replace_json("a", "g", "aaa", "$9")["result"], "$9$9$9");
    }

    #[test]
    fn explanation() {
        let v = explain_json(r"^(?<year>\d{4})-\d{2}[^a-z]*?$", "");
        let toks = v["tokens"].as_array().unwrap();
        let texts: Vec<&str> = toks.iter().map(|t| t["text"].as_str().unwrap()).collect();
        assert_eq!(texts, ["^", "(?<year>", r"\d", "{4}", ")", "-", r"\d", "{2}", "[^a-z]", "*?", "$"]);
        assert_eq!(toks[1]["meaning"], "start of capture group “year”");
        assert_eq!(toks[2]["depth"], 1);
        assert_eq!(toks[3]["meaning"], "repeat the previous item exactly 4 times, as many as possible");
        assert!(toks[9]["meaning"].as_str().unwrap().contains("lazy"));
        assert_eq!(toks[8]["meaning"], "any character except a–z");
        let v = explain_json("abc+", "");
        assert_eq!(v["tokens"][0]["text"], "ab");
        assert_eq!(v["tokens"][1]["text"], "c");
        assert_eq!(explain_json("(a", "")["ok"], false);
        assert_eq!(explain_json("a)", "")["ok"], false);
    }
}
