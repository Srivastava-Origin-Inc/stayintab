//! Text tools: change case, sort lines, remove duplicate lines, lorem ipsum. (Find and replace,
//! which needs a regular-expression engine, is its own crate, sit-replace, so these pages stay small.)
//!
//! Everything works on Unicode text: letters from any alphabet change case correctly, and
//! positions handed back to the page are in UTF-16 units, as JavaScript counts them.

use serde::Deserialize;
use serde_json::{json, Value};
use std::cmp::Ordering;
use std::collections::HashMap;
use wasm_bindgen::prelude::*;

// ---------- Case ----------

/// Words kept lower case inside a title (articles, short conjunctions and prepositions), as
/// most English style guides do; the first and last word of a title are always capitalised.
const SMALL: &[&str] = &[
    "a", "an", "and", "as", "at", "but", "by", "en", "for", "from", "if", "in", "into", "nor", "of", "off", "on", "onto", "or", "over", "per", "so", "than", "the", "to", "up", "upon", "via", "vs", "vs.", "with", "yet",
];

fn cap_first(w: &str) -> String {
    let mut out = String::new();
    let mut done = false;
    for c in w.chars() {
        if !done && c.is_alphabetic() {
            out.extend(c.to_uppercase());
            done = true;
        } else {
            out.push(c);
        }
    }
    out
}

fn has_inner_capital(w: &str) -> bool {
    let letters: Vec<char> = w.chars().filter(|c| c.is_alphabetic()).collect();
    letters.len() > 1 && letters[1..].iter().any(|c| c.is_uppercase())
}

fn title_word(w: &str, force: bool, keep_caps: bool) -> String {
    let core: String = w.chars().filter(|c| c.is_alphanumeric() || *c == '.').collect::<String>().to_lowercase();
    let lower = w.to_lowercase();
    if !force && SMALL.contains(&core.as_str()) {
        return lower;
    }
    if keep_caps && has_inner_capital(w) {
        // iPhone, McDonald, NASA, eBay: written on purpose, so left alone.
        return w.to_string();
    }
    // Each part of a hyphenated word: Well-Known, Self-Employed.
    lower.split('-').map(cap_first).collect::<Vec<_>>().join("-")
}

fn title_case(text: &str) -> String {
    let letters = text.chars().filter(|c| c.is_alphabetic()).count();
    let all_caps = letters > 0 && !text.chars().any(|c| c.is_lowercase());
    let mut out = String::new();
    for line in text.split_inclusive('\n') {
        // Tokens: runs of non-space characters, and the spaces between them.
        let mut tokens: Vec<(bool, &str)> = vec![];
        let mut start = 0;
        let mut in_word = None;
        for (i, c) in line.char_indices() {
            let w = !c.is_whitespace();
            if in_word != Some(w) {
                if let Some(prev) = in_word {
                    tokens.push((prev, &line[start..i]));
                }
                start = i;
                in_word = Some(w);
            }
        }
        if let Some(prev) = in_word {
            tokens.push((prev, &line[start..]));
        }
        let words: Vec<usize> = tokens.iter().enumerate().filter(|(_, t)| t.0 && t.1.chars().any(|c| c.is_alphanumeric())).map(|(i, _)| i).collect();
        let mut after_break = true;
        for (i, (is_word, t)) in tokens.iter().enumerate() {
            if !is_word {
                out.push_str(t);
                continue;
            }
            if !t.chars().any(|c| c.is_alphanumeric()) {
                out.push_str(t);
                if t.ends_with(':') || t.ends_with('—') || t.ends_with('–') || *t == "-" {
                    after_break = true;
                }
                continue;
            }
            let last = words.last() == Some(&i);
            out.push_str(&title_word(t, after_break || last, !all_caps));
            after_break = t.ends_with(':') || t.ends_with('?') || t.ends_with('!') || t.ends_with('.') && !SMALL.contains(&t.to_lowercase().as_str());
        }
    }
    out
}

fn sentence_case(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut start = true;
    let chars: Vec<char> = text.chars().collect();
    for (i, &c) in chars.iter().enumerate() {
        if c.is_alphabetic() {
            if start {
                out.extend(c.to_uppercase());
                start = false;
            } else {
                // A lone "i" is a word: I, I'm, I'll.
                let prev = if i > 0 { chars[i - 1] } else { ' ' };
                let next = chars.get(i + 1).copied().unwrap_or(' ');
                if (c == 'i' || c == 'I') && !prev.is_alphanumeric() && !next.is_alphanumeric() && next != '.' {
                    out.push('I');
                } else {
                    out.extend(c.to_lowercase());
                }
            }
        } else {
            out.push(c);
            if c.is_numeric() {
                start = false;
            }
            if c == '.' || c == '!' || c == '?' || c == '\n' {
                // A new sentence starts after the punctuation and a space (or a new line).
                let next = chars.get(i + 1).copied().unwrap_or(' ');
                if c == '\n' || next.is_whitespace() {
                    start = true;
                }
            }
        }
    }
    out
}

/// The words of an identifier or phrase: split at anything that is not a letter or digit, and
/// where the case changes: fooBar → foo Bar, HTTPServer → HTTP Server, version2 stays one word.
fn ident_words(line: &str) -> Vec<String> {
    let chars: Vec<char> = line.chars().collect();
    let mut words = vec![];
    let mut cur = String::new();
    for (i, &c) in chars.iter().enumerate() {
        if !c.is_alphanumeric() {
            if !cur.is_empty() {
                words.push(std::mem::take(&mut cur));
            }
            continue;
        }
        if !cur.is_empty() && c.is_uppercase() {
            let prev = chars[i - 1];
            let next_lower = chars.get(i + 1).map(|n| n.is_lowercase()).unwrap_or(false);
            if prev.is_lowercase() || prev.is_numeric() || (prev.is_uppercase() && next_lower) {
                words.push(std::mem::take(&mut cur));
            }
        }
        cur.push(c);
    }
    if !cur.is_empty() {
        words.push(cur);
    }
    words
}

fn per_line(text: &str, f: impl Fn(&str) -> String) -> String {
    text.split('\n').map(|l| {
        let (body, cr) = l.strip_suffix('\r').map(|b| (b, "\r")).unwrap_or((l, ""));
        // Keep the line's indentation; convert what follows.
        let lead = body.len() - body.trim_start().len();
        let tail = body.len() - body.trim_end().len();
        let inner = &body[lead..body.len() - tail];
        format!("{}{}{}{}", &body[..lead], f(inner), &body[body.len() - tail..], cr)
    }).collect::<Vec<_>>().join("\n")
}

pub fn convert_case(text: &str, mode: &str) -> Result<String, String> {
    let cap = |w: &str| {
        let lower = w.to_lowercase();
        cap_first(&lower)
    };
    Ok(match mode {
        "upper" => text.to_uppercase(),
        "lower" => text.to_lowercase(),
        "title" => title_case(text),
        "sentence" => sentence_case(text),
        "camel" => per_line(text, |l| ident_words(l).iter().enumerate().map(|(i, w)| if i == 0 { w.to_lowercase() } else { cap(w) }).collect()),
        "pascal" => per_line(text, |l| ident_words(l).iter().map(|w| cap(w)).collect()),
        "snake" => per_line(text, |l| ident_words(l).iter().map(|w| w.to_lowercase()).collect::<Vec<_>>().join("_")),
        "kebab" => per_line(text, |l| ident_words(l).iter().map(|w| w.to_lowercase()).collect::<Vec<_>>().join("-")),
        "constant" => per_line(text, |l| ident_words(l).iter().map(|w| w.to_uppercase()).collect::<Vec<_>>().join("_")),
        "dot" => per_line(text, |l| ident_words(l).iter().map(|w| w.to_lowercase()).collect::<Vec<_>>().join(".")),
        "alternate" => {
            let mut n = 0;
            text.chars().flat_map(|c| {
                if c.is_alphabetic() {
                    n += 1;
                    if n % 2 == 1 { c.to_lowercase().collect::<Vec<_>>() } else { c.to_uppercase().collect::<Vec<_>>() }
                } else {
                    vec![c]
                }
            }).collect()
        }
        "inverse" => text.chars().flat_map(|c| if c.is_uppercase() { c.to_lowercase().collect::<Vec<_>>() } else if c.is_lowercase() { c.to_uppercase().collect::<Vec<_>>() } else { vec![c] }).collect(),
        m => return Err(format!("Unknown case: {}", m)),
    })
}

// ---------- Comparing lines ----------

/// A letter without its accent, for sorting: é sorts with e, not after z. Covers Latin-1 and
/// Latin Extended-A, which hold the accented letters of most European languages.
fn base_letter(c: char) -> char {
    const FROM: &str = "àáâãäåāăąçćĉċčďđèéêëēĕėęěĝğġģĥħìíîïĩīĭįıĵķĺļľŀłñńņňòóôõöøōŏőŕŗřśŝşšţťŧùúûüũūŭůűųŵýÿŷźżž";
    const TO: &str = "aaaaaaaaacccccddeeeeeeeeegggghhiiiiiiiiijklllllnnnnooooooooorrrsssstttuuuuuuuuuuwyyyzzz";
    match FROM.chars().position(|f| f == c) {
        Some(i) => TO.chars().nth(i).unwrap_or(c),
        None => c,
    }
}

fn fold(s: &str, ci: bool) -> Vec<char> {
    s.chars().map(|c| {
        let c = if ci { c.to_lowercase().next().unwrap_or(c) } else { c };
        let b = base_letter(c.to_lowercase().next().unwrap_or(c));
        if ci || c.is_lowercase() { b } else { b.to_uppercase().next().unwrap_or(c) }
    }).collect()
}

/// Natural order: runs of digits compare as numbers (file2 before file10), the rest by letter,
/// accents set aside; ties are broken by the exact text, so the order is always the same.
fn natural_cmp(a: &str, b: &str, ci: bool) -> Ordering {
    let (x, y) = (fold(a, ci), fold(b, ci));
    let (mut i, mut j) = (0, 0);
    while i < x.len() && j < y.len() {
        if x[i].is_ascii_digit() && y[j].is_ascii_digit() {
            let si = i;
            while i < x.len() && x[i].is_ascii_digit() { i += 1; }
            let sj = j;
            while j < y.len() && y[j].is_ascii_digit() { j += 1; }
            let na: String = x[si..i].iter().collect::<String>();
            let nb: String = y[sj..j].iter().collect::<String>();
            let (ta, tb) = (na.trim_start_matches('0'), nb.trim_start_matches('0'));
            let o = ta.len().cmp(&tb.len()).then(ta.cmp(tb));
            if o != Ordering::Equal {
                return o;
            }
        } else {
            let o = x[i].cmp(&y[j]);
            if o != Ordering::Equal {
                return o;
            }
            i += 1;
            j += 1;
        }
    }
    (x.len() - i).cmp(&(y.len() - j)).then_with(|| a.cmp(b))
}

/// The first number in a line, such as -3.5 in "item -3.5 kg", for sorting by value.
fn first_number(s: &str) -> Option<f64> {
    let b = s.as_bytes();
    let mut i = 0;
    while i < b.len() {
        let neg = b[i] == b'-' && i + 1 < b.len() && b[i + 1].is_ascii_digit();
        if b[i].is_ascii_digit() || neg {
            let st = i;
            i += 1;
            while i < b.len() && (b[i].is_ascii_digit() || b[i] == b'.' || b[i] == b',') { i += 1; }
            let t: String = s[st..i].chars().filter(|c| *c != ',').collect();
            return t.trim_end_matches('.').parse().ok();
        }
        i += 1;
    }
    None
}

/// Unbiased whole numbers below `n` from a stream of random bytes (rejection sampling).
struct Bytes<'a> {
    b: &'a [u8],
    at: usize,
}
impl Bytes<'_> {
    fn below(&mut self, n: u32) -> Option<u32> {
        if n <= 1 {
            return Some(0);
        }
        let zone = u32::MAX - (u32::MAX % n);
        loop {
            let s = self.b.get(self.at..self.at + 4)?;
            self.at += 4;
            let v = u32::from_le_bytes([s[0], s[1], s[2], s[3]]);
            if v < zone {
                return Some(v % n);
            }
        }
    }
}

#[derive(Deserialize, Default)]
#[serde(default)]
pub struct SortOpts {
    /// "az", "za", "length", "length_desc", "numeric", "numeric_desc", "reverse", "shuffle".
    pub order: String,
    /// Ignore upper and lower case.
    pub ci: bool,
    /// Remove spaces at the start and end of each line.
    pub trim: bool,
    /// Drop empty lines.
    pub drop_blank: bool,
    /// Keep one copy of lines that repeat.
    pub unique: bool,
}

fn lines_of(text: &str) -> Vec<&str> {
    let t = text.strip_suffix('\n').unwrap_or(text);
    if t.is_empty() {
        return vec![];
    }
    t.split('\n').map(|l| l.strip_suffix('\r').unwrap_or(l)).collect()
}

pub fn sort_lines(text: &str, o: &SortOpts, random: &[u8]) -> Result<Value, String> {
    let mut lines: Vec<String> = lines_of(text).into_iter().map(|l| if o.trim { l.trim().to_string() } else { l.to_string() }).collect();
    let before = lines.len();
    if o.drop_blank {
        lines.retain(|l| !l.trim().is_empty());
    }
    let blank_removed = before - lines.len();
    let mut dup_removed = 0;
    if o.unique {
        let mut seen = std::collections::HashSet::new();
        let n = lines.len();
        lines.retain(|l| seen.insert(if o.ci { l.to_lowercase() } else { l.clone() }));
        dup_removed = n - lines.len();
    }
    match o.order.as_str() {
        "" | "az" => lines.sort_by(|a, b| natural_cmp(a, b, o.ci)),
        "za" => lines.sort_by(|a, b| natural_cmp(b, a, o.ci)),
        "length" => lines.sort_by(|a, b| a.chars().count().cmp(&b.chars().count()).then_with(|| natural_cmp(a, b, o.ci))),
        "length_desc" => lines.sort_by(|a, b| b.chars().count().cmp(&a.chars().count()).then_with(|| natural_cmp(a, b, o.ci))),
        "numeric" | "numeric_desc" => {
            let desc = o.order == "numeric_desc";
            // Lines without a number go last, in A–Z order.
            lines.sort_by(|a, b| match (first_number(a), first_number(b)) {
                (Some(x), Some(y)) => {
                    let c = x.partial_cmp(&y).unwrap_or(Ordering::Equal);
                    (if desc { c.reverse() } else { c }).then_with(|| natural_cmp(a, b, o.ci))
                }
                (Some(_), None) => Ordering::Less,
                (None, Some(_)) => Ordering::Greater,
                (None, None) => natural_cmp(a, b, o.ci),
            })
        }
        "reverse" => lines.reverse(),
        "shuffle" => {
            let mut r = Bytes { b: random, at: 0 };
            for i in (1..lines.len()).rev() {
                let j = r.below(i as u32 + 1).ok_or("more random bytes needed")? as usize;
                lines.swap(i, j);
            }
        }
        x => return Err(format!("Unknown order: {}", x)),
    }
    Ok(json!({ "ok": true, "output": lines.join("\n"), "lines": lines.len(), "blank_removed": blank_removed, "dup_removed": dup_removed }))
}

// ---------- Duplicate lines ----------

#[derive(Deserialize, Default)]
#[serde(default)]
pub struct DedupeOpts {
    pub ci: bool,
    /// Compare lines without the spaces at their start and end, and with runs of spaces as one.
    pub spaces: bool,
    /// Keep the last copy instead of the first.
    pub keep_last: bool,
    pub drop_blank: bool,
    /// "dedupe" (one copy of each line), "unique" (only lines that appear once), "dupes" (one copy of
    /// each line that repeats).
    pub mode: String,
}

pub fn dedupe_lines(text: &str, o: &DedupeOpts) -> Value {
    let lines = lines_of(text);
    let key = |l: &str| {
        let mut k = if o.spaces { l.split_whitespace().collect::<Vec<_>>().join(" ") } else { l.to_string() };
        if o.ci {
            k = k.to_lowercase();
        }
        k
    };
    let keys: Vec<String> = lines.iter().map(|l| key(l)).collect();
    let mut count: HashMap<&str, usize> = HashMap::new();
    let mut first: HashMap<&str, usize> = HashMap::new();
    let mut last: HashMap<&str, usize> = HashMap::new();
    for (i, k) in keys.iter().enumerate() {
        *count.entry(k).or_default() += 1;
        first.entry(k).or_insert(i);
        last.insert(k, i);
    }
    let mut out = vec![];
    let mut blank = 0;
    for (i, l) in lines.iter().enumerate() {
        let k = keys[i].as_str();
        if l.trim().is_empty() && o.drop_blank {
            blank += 1;
            continue;
        }
        let keep_here = if o.keep_last { last[k] == i } else { first[k] == i };
        let keep = match o.mode.as_str() {
            "unique" => count[k] == 1,
            "dupes" => count[k] > 1 && keep_here,
            _ => keep_here,
        };
        if keep {
            out.push(*l);
        }
    }
    let mut top: Vec<(&str, usize)> = count.iter().filter(|(k, n)| **n > 1 && !k.trim().is_empty()).map(|(k, n)| (*k, *n)).collect();
    top.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| first[a.0].cmp(&first[b.0])));
    let groups = top.len();
    let shown: Vec<Value> = top.iter().take(20).map(|(k, n)| json!({ "line": lines[first[k]], "count": n })).collect();
    json!({
        "ok": true, "output": out.join("\n"), "lines_in": lines.len(), "lines_out": out.len(),
        "removed": lines.len() - out.len() - blank, "blank_removed": blank, "groups": groups, "top": shown,
    })
}

// ---------- Lorem ipsum ----------

/// The traditional opening line of lorem ipsum, a scrambled version of Cicero's Latin.
const CLASSIC: &str = "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.";

/// Cicero, De finibus bonorum et malorum 1.10.32–33 (45 BC, public domain): the passage that
/// lorem ipsum was taken from. Our words are drawn from it and from the classic line.
const CICERO: &str = "Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium totam rem aperiam eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit sed quia consequuntur magni dolores eos qui ratione voluptatem sequi nesciunt neque porro quisquam est qui dolorem ipsum quia dolor sit amet consectetur adipisci velit sed quia non numquam eius modi tempora incidunt ut labore et dolore magnam aliquam quaerat voluptatem ut enim ad minima veniam quis nostrum exercitationem ullam corporis suscipit laboriosam nisi ut aliquid ex ea commodi consequatur quis autem vel eum iure reprehenderit qui in ea voluptate velit esse quam nihil molestiae consequatur vel illum qui dolorem eum fugiat quo voluptas nulla pariatur at vero eos et accusamus et iusto odio dignissimos ducimus qui blanditiis praesentium voluptatum deleniti atque corrupti quos dolores et quas molestias excepturi sint occaecati cupiditate non provident similique sunt in culpa qui officia deserunt mollitia animi id est laborum et dolorum fuga et harum quidem rerum facilis est et expedita distinctio nam libero tempore cum soluta nobis est eligendi optio cumque nihil impedit quo minus id quod maxime placeat facere possimus omnis voluptas assumenda est omnis dolor repellendus temporibus autem quibusdam et aut officiis debitis aut rerum necessitatibus saepe eveniet ut et voluptates repudiandae sint et molestiae non recusandae itaque earum rerum hic tenetur a sapiente delectus ut aut reiciendis voluptatibus maiores alias consequatur aut perferendis doloribus asperiores repellat";

fn vocabulary() -> Vec<String> {
    let mut v: Vec<String> = vec![];
    for w in CICERO.split_whitespace().chain(CLASSIC.split_whitespace()) {
        let w: String = w.chars().filter(|c| c.is_alphabetic()).collect::<String>().to_lowercase();
        if !w.is_empty() && !v.contains(&w) {
            v.push(w);
        }
    }
    v
}

/// A small, fast generator (SplitMix64) seeded from the page's random bytes. Filler text needs
/// variety, not secrecy.
struct Mix(u64);
impl Mix {
    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }
    fn range(&mut self, lo: usize, hi: usize) -> usize {
        lo + (self.next() % (hi - lo + 1) as u64) as usize
    }
}

fn sentence(m: &mut Mix, vocab: &[String]) -> String {
    let n = m.range(6, 15);
    let mut words: Vec<String> = (0..n).map(|_| vocab[m.range(0, vocab.len() - 1)].clone()).collect();
    // A comma in about half the longer sentences.
    if n >= 9 && m.next() % 2 == 0 {
        let at = m.range(3, n - 4);
        words[at].push(',');
    }
    let s = words.join(" ");
    format!("{}{}", cap_first(&s), if m.next() % 12 == 0 { "?" } else { "." })
}

/// `kind` is "paragraphs", "sentences" or "words".
pub fn lorem(kind: &str, count: usize, classic: bool, seed: &[u8]) -> Result<String, String> {
    let count = count.clamp(1, if kind == "words" { 10_000 } else if kind == "sentences" { 2_000 } else { 200 });
    let mut s = 0u64;
    for (i, b) in seed.iter().take(8).enumerate() {
        s |= (*b as u64) << (8 * i);
    }
    let mut m = Mix(s);
    let vocab = vocabulary();
    Ok(match kind {
        "words" => {
            let mut words: Vec<String> = vec![];
            if classic {
                words.extend(CLASSIC.trim_end_matches('.').split_whitespace().map(|w| w.trim_end_matches(',').to_string()));
            }
            while words.len() < count {
                words.push(vocab[m.range(0, vocab.len() - 1)].clone());
            }
            words.truncate(count);
            let t = words.join(" ");
            if classic { t } else { cap_first(&t) }
        }
        "sentences" => {
            let mut v: Vec<String> = vec![];
            if classic {
                v.push(CLASSIC.to_string());
            }
            while v.len() < count {
                v.push(sentence(&mut m, &vocab));
            }
            v.truncate(count);
            v.join(" ")
        }
        "paragraphs" => {
            let mut ps = vec![];
            for p in 0..count {
                let n = m.range(4, 7);
                let mut v: Vec<String> = vec![];
                if p == 0 && classic {
                    v.push(CLASSIC.to_string());
                }
                while v.len() < n {
                    v.push(sentence(&mut m, &vocab));
                }
                ps.push(v.join(" "));
            }
            ps.join("\n\n")
        }
        k => return Err(format!("Unknown kind: {}", k)),
    })
}

// ---------- wasm exports ----------

fn err(e: impl ToString) -> String {
    json!({ "ok": false, "error": e.to_string() }).to_string()
}

#[wasm_bindgen]
pub fn change_case(text: &str, mode: &str) -> String {
    match convert_case(text, mode) {
        Ok(o) => json!({ "ok": true, "output": o }).to_string(),
        Err(e) => err(e),
    }
}

#[wasm_bindgen]
pub fn sort(text: &str, opts_json: &str, random: &[u8]) -> String {
    let o: SortOpts = match serde_json::from_str(opts_json) {
        Ok(o) => o,
        Err(e) => return err(e),
    };
    match sort_lines(text, &o, random) {
        Ok(v) => v.to_string(),
        Err(e) => err(e),
    }
}

#[wasm_bindgen]
pub fn dedupe(text: &str, opts_json: &str) -> String {
    match serde_json::from_str::<DedupeOpts>(opts_json) {
        Ok(o) => dedupe_lines(text, &o).to_string(),
        Err(e) => err(e),
    }
}

#[wasm_bindgen]
pub fn lorem_ipsum(kind: &str, count: u32, classic: bool, seed: &[u8]) -> String {
    match lorem(kind, count as usize, classic, seed) {
        Ok(t) => json!({ "ok": true, "output": t, "words": t.split_whitespace().count() }).to_string(),
        Err(e) => err(e),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Review finding: the table was shifted, so ś sorted as r, ŕ as o, ţ as s.
    #[test]
    fn accented_letters_sort_with_their_base_letter() {
        const FROM_LEN: usize = 87;
        assert_eq!(base_letter('ś'), 's');
        assert_eq!(base_letter('ŕ'), 'r');
        assert_eq!(base_letter('ţ'), 't');
        assert_eq!(base_letter('ő'), 'o');
        assert_eq!(base_letter('ž'), 'z');
        assert_eq!(base_letter('ø'), 'o');
        // Every pair lines up: the two tables are the same length.
        let all = "àáâãäåāăąçćĉċčďđèéêëēĕėęěĝğġģĥħìíîïĩīĭįıĵķĺļľŀłñńņňòóôõöøōŏőŕŗřśŝşšţťŧùúûüũūŭůűųŵýÿŷźżž";
        assert_eq!(all.chars().count(), FROM_LEN);
        assert!(all.chars().all(|c| base_letter(c).is_ascii_lowercase()));
        let r = sort_lines("Śląsk\nSzczecin\nRzeszów", &SortOpts { order: "az".into(), ..Default::default() }, &[]).unwrap();
        assert_eq!(r["output"], "Rzeszów\nŚląsk\nSzczecin"); // Ś files under s: "slask" < "szczecin"
    }

    fn c(t: &str, m: &str) -> String {
        convert_case(t, m).unwrap()
    }

    #[test]
    fn cases() {
        assert_eq!(c("the lord of the rings: the return of the king", "title"), "The Lord of the Rings: The Return of the King");
        assert_eq!(c("a tale OF two cities and an iPhone from NASA", "title"), "A Tale of Two Cities and an iPhone from NASA");
        assert_eq!(c("THE QUICK BROWN FOX JUMPS OVER THE LAZY DOG", "title"), "The Quick Brown Fox Jumps over the Lazy Dog");
        assert_eq!(c("a well-known self-employed writer to look up", "title"), "A Well-Known Self-Employed Writer to Look Up");
        assert_eq!(c("HELLO THERE. i think i'm done! yes", "sentence"), "Hello there. I think I'm done! Yes");
        assert_eq!(c("Straße", "upper"), "STRASSE");
        assert_eq!(c("ÉCOLE Été", "lower"), "école été");
        assert_eq!(c("user account ID", "camel"), "userAccountId");
        assert_eq!(c("HTTPServer error", "snake"), "http_server_error");
        assert_eq!(c("userAccountId\nfirst name", "kebab"), "user-account-id\nfirst-name");
        assert_eq!(c("max retry count", "constant"), "MAX_RETRY_COUNT");
        assert_eq!(c("max retry count", "pascal"), "MaxRetryCount");
        assert_eq!(c("version2 file", "camel"), "version2File");
        assert_eq!(c("hello world", "alternate"), "hElLo WoRlD");
        assert_eq!(c("Hello World", "inverse"), "hELLO wORLD");
        assert_eq!(c("  indented line", "snake"), "  indented_line");
    }

    #[test]
    fn sorting() {
        let o = |order: &str| SortOpts { order: order.into(), ci: true, ..Default::default() };
        let t = "file10\nfile2\nÉclair\napple\nBanana\nfile1";
        let r = sort_lines(t, &o("az"), &[]).unwrap();
        assert_eq!(r["output"], "apple\nBanana\nÉclair\nfile1\nfile2\nfile10");
        let r = sort_lines(t, &o("za"), &[]).unwrap();
        assert_eq!(r["output"], "file10\nfile2\nfile1\nÉclair\nBanana\napple");
        let r = sort_lines("b\nccc\na\ndd", &o("length"), &[]).unwrap();
        assert_eq!(r["output"], "a\nb\ndd\nccc");
        let r = sort_lines("x 10 kg\ny -2.5\nnone\nz 3", &o("numeric"), &[]).unwrap();
        assert_eq!(r["output"], "y -2.5\nz 3\nx 10 kg\nnone");
        let r = sort_lines("1\n2\n3\n4\n5", &o("shuffle"), &[7u8; 64]).unwrap();
        let mut got: Vec<&str> = r["output"].as_str().unwrap().split('\n').collect();
        got.sort();
        assert_eq!(got, vec!["1", "2", "3", "4", "5"]);
        assert!(sort_lines("1\n2\n3", &o("shuffle"), &[]).is_err());
        let r = sort_lines("b\n\nA\na\n", &SortOpts { order: "az".into(), ci: true, drop_blank: true, unique: true, ..Default::default() }, &[]).unwrap();
        assert_eq!(r["output"], "A\nb");
        assert_eq!(r["dup_removed"], 1);
        assert_eq!(r["blank_removed"], 1);
    }

    #[test]
    fn duplicates() {
        let t = "apple\nBanana\napple\nbanana \ncherry\n\napple";
        let r = dedupe_lines(t, &DedupeOpts::default());
        assert_eq!(r["output"], "apple\nBanana\nbanana \ncherry\n");
        assert_eq!(r["removed"], 2);
        let r = dedupe_lines(t, &DedupeOpts { ci: true, spaces: true, drop_blank: true, ..Default::default() });
        assert_eq!(r["output"], "apple\nBanana\ncherry");
        assert_eq!(r["removed"], 3);
        assert_eq!(r["top"][0]["line"], "apple");
        assert_eq!(r["top"][0]["count"], 3);
        let r = dedupe_lines(t, &DedupeOpts { ci: true, spaces: true, mode: "unique".into(), drop_blank: true, ..Default::default() });
        assert_eq!(r["output"], "cherry");
        let r = dedupe_lines(t, &DedupeOpts { ci: true, spaces: true, keep_last: true, mode: "dupes".into(), drop_blank: true, ..Default::default() });
        assert_eq!(r["output"], "banana \napple");
    }

    #[test]
    fn lorem_text() {
        let p = lorem("paragraphs", 3, true, &[1, 2, 3]).unwrap();
        assert!(p.starts_with("Lorem ipsum dolor sit amet, consectetur adipiscing elit"));
        assert_eq!(p.split("\n\n").count(), 3);
        let w = lorem("words", 50, false, &[9]).unwrap();
        assert_eq!(w.split_whitespace().count(), 50);
        assert!(w.chars().next().unwrap().is_uppercase());
        let s = lorem("sentences", 4, true, &[5]).unwrap();
        assert!(s.starts_with("Lorem ipsum"));
        assert_eq!(s.matches(|c| c == '.' || c == '?').count(), 4);
        assert_eq!(lorem("words", 5, true, &[]).unwrap(), "Lorem ipsum dolor sit amet");
        // Same seed, same text.
        assert_eq!(lorem("paragraphs", 2, false, &[4, 2]).unwrap(), lorem("paragraphs", 2, false, &[4, 2]).unwrap());
    }
}
