//! PDF to Word: rebuilds paragraphs, headings and lists from positioned text (as a PDF reader
//! lays it out) and writes them as a Word document (.docx, WordprocessingML in a ZIP).
//!
//! The input is the text a PDF reader extracts: pieces of text with their position, size and
//! style. Lines are rebuilt from pieces on the same baseline, two-column pages are read column by
//! column, and lines are joined into paragraphs by spacing, indentation and punctuation. Larger
//! text becomes headings, bullet and number markers become lists, and page numbers and repeated
//! headers and footers can be left out. Pictures are added after the text of their page.

use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::HashMap;

/// One piece of text on a page, in the page's displayed coordinates (points, origin top-left).
#[derive(Deserialize, Debug, Clone, Default)]
#[serde(default)]
pub struct Item {
    pub s: String,
    /// Left edge.
    pub x: f64,
    /// Baseline, from the top of the page.
    pub y: f64,
    /// Width.
    pub w: f64,
    /// Font size (height of the text).
    pub size: f64,
    pub bold: bool,
    pub italic: bool,
}

#[derive(Deserialize, Debug, Clone, Default)]
#[serde(default)]
pub struct PageIn {
    pub w: f64,
    pub h: f64,
    pub items: Vec<Item>,
}

#[derive(Deserialize, Debug, Clone)]
#[serde(default)]
pub struct Opts {
    /// Start each PDF page on a new Word page.
    pub page_breaks: bool,
    /// Leave out page numbers and headers or footers repeated on most pages.
    pub drop_headers: bool,
    /// Document title (file properties).
    pub title: String,
}

impl Default for Opts {
    fn default() -> Self {
        Opts { page_breaks: true, drop_headers: true, title: String::new() }
    }
}

/// A picture to add after the text of its page (1-based).
#[derive(Debug, Clone)]
pub struct Picture {
    pub page: u32,
    pub w: u32,
    pub h: u32,
    pub png: bool,
    pub bytes: Vec<u8>,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Kind {
    P,
    H(u8),
    Bullet,
    Number,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Run {
    pub text: String,
    pub bold: bool,
    pub italic: bool,
}

#[derive(Debug, Clone)]
pub struct Block {
    pub kind: Kind,
    pub runs: Vec<Run>,
    pub center: bool,
    pub page: u32,
    /// For numbered lists: which list this item belongs to (a new list restarts at 1).
    pub list: u32,
}

impl Block {
    pub fn text(&self) -> String {
        self.runs.iter().map(|r| r.text.as_str()).collect()
    }
}

// ---------- Lines ----------

#[derive(Debug, Clone)]
struct Line {
    runs: Vec<Run>,
    x0: f64,
    x1: f64,
    y: f64,
    size: f64,
    page: u32,
    /// The left and right edges of the column (or page text area) the line belongs to.
    left: f64,
    right: f64,
    /// Starts a new column: the line above it in reading order is not the line above it on the page.
    col_start: bool,
}

impl Line {
    fn text(&self) -> String {
        self.runs.iter().map(|r| r.text.as_str()).collect()
    }
}

/// A run of pieces on one baseline with no wide gap: one line of one column.
#[derive(Debug, Clone)]
struct Seg {
    items: Vec<Item>,
    x0: f64,
    x1: f64,
    y: f64,
    size: f64,
}

fn push_text(runs: &mut Vec<Run>, text: &str, bold: bool, italic: bool) {
    if text.is_empty() {
        return;
    }
    if let Some(last) = runs.last_mut() {
        if last.bold == bold && last.italic == italic {
            last.text.push_str(text);
            return;
        }
    }
    runs.push(Run { text: text.to_string(), bold, italic });
}

fn ends_with_space(runs: &[Run]) -> bool {
    runs.last().map(|r| r.text.ends_with(char::is_whitespace)).unwrap_or(true)
}

fn seg_runs(seg: &Seg) -> Vec<Run> {
    let mut runs: Vec<Run> = vec![];
    let mut end: Option<f64> = None;
    for it in &seg.items {
        if let Some(e) = end {
            let gap = it.x - e;
            if gap > it.size.max(1.0) * 0.12 && !ends_with_space(&runs) && !it.s.starts_with(char::is_whitespace) {
                let b = runs.last().map(|r| r.bold).unwrap_or(it.bold) && it.bold;
                let i = runs.last().map(|r| r.italic).unwrap_or(it.italic) && it.italic;
                push_text(&mut runs, " ", b, i);
            }
        }
        push_text(&mut runs, &it.s, it.bold, it.italic);
        end = Some(it.x + it.w);
    }
    // Tidy: collapse inner runs of spaces, trim the ends.
    for r in runs.iter_mut() {
        let mut out = String::with_capacity(r.text.len());
        let mut prev_space = false;
        for c in r.text.chars() {
            let sp = c == ' ' || c == '\u{a0}';
            if sp && prev_space {
                continue;
            }
            out.push(if sp { ' ' } else { c });
            prev_space = sp;
        }
        r.text = out;
    }
    if let Some(f) = runs.first_mut() {
        f.text = f.text.trim_start().to_string();
    }
    if let Some(l) = runs.last_mut() {
        l.text = l.text.trim_end().to_string();
    }
    runs.retain(|r| !r.text.is_empty());
    runs
}

fn weighted_size(items: &[Item]) -> f64 {
    let (mut n, mut s) = (0.0, 0.0);
    for it in items {
        let c = it.s.trim().chars().count().max(1) as f64;
        n += c;
        s += c * it.size;
    }
    if n > 0.0 { s / n } else { 10.0 }
}

/// Pieces on the same baseline, split where there is a wide gap (a column gutter or a table cell).
fn rows(items: &[Item]) -> Vec<Vec<Seg>> {
    let mut items: Vec<Item> = items.iter().filter(|i| !i.s.trim().is_empty() && i.size > 0.0 && i.x.is_finite() && i.y.is_finite()).cloned().collect();
    items.sort_by(|a, b| a.y.partial_cmp(&b.y).unwrap_or(std::cmp::Ordering::Equal).then(a.x.partial_cmp(&b.x).unwrap_or(std::cmp::Ordering::Equal)));
    let mut rows: Vec<Vec<Item>> = vec![];
    for it in items {
        match rows.last_mut() {
            Some(r) if (it.y - r[0].y).abs() <= 0.45 * it.size.max(r[0].size) => r.push(it),
            _ => rows.push(vec![it]),
        }
    }
    let mut out = vec![];
    for mut r in rows {
        r.sort_by(|a, b| a.x.partial_cmp(&b.x).unwrap_or(std::cmp::Ordering::Equal));
        let mut segs: Vec<Seg> = vec![];
        for it in r {
            let size = it.size;
            match segs.last_mut() {
                Some(s) if it.x - s.x1 <= 2.0 * size.max(s.size) => {
                    s.x1 = s.x1.max(it.x + it.w);
                    s.items.push(it);
                }
                _ => segs.push(Seg { x0: it.x, x1: it.x + it.w, y: it.y, size, items: vec![it] }),
            }
        }
        for s in segs.iter_mut() {
            s.size = weighted_size(&s.items);
            s.y = s.items.iter().map(|i| i.y).sum::<f64>() / s.items.len() as f64;
        }
        out.push(segs);
    }
    out
}

/// A vertical gutter that splits most two-segment rows and crosses almost no text.
fn find_gutter(rows: &[Vec<Seg>], page_w: f64) -> Option<f64> {
    let all: Vec<&Seg> = rows.iter().flatten().collect();
    if all.len() < 8 {
        return None;
    }
    let mut candidates = vec![];
    for r in rows {
        for p in r.windows(2) {
            candidates.push((p[0].x1 + p[1].x0) / 2.0);
        }
    }
    let mut best: Option<(f64, usize)> = None;
    for x in candidates {
        if x < page_w * 0.25 || x > page_w * 0.75 {
            continue;
        }
        let crossing = all.iter().filter(|s| s.x0 < x - 1.0 && s.x1 > x + 1.0).count();
        let both = rows.iter().filter(|r| r.iter().any(|s| s.x1 <= x) && r.iter().any(|s| s.x0 >= x)).count();
        let left = all.iter().filter(|s| s.x1 <= x).count();
        let right = all.iter().filter(|s| s.x0 >= x).count();
        if crossing * 10 > all.len() || both * 4 < rows.len() || left < 4 || right < 4 {
            continue;
        }
        if best.map(|(_, c)| crossing < c).unwrap_or(true) {
            best = Some((x, crossing));
        }
    }
    best.map(|b| b.0)
}

fn page_lines(page: &PageIn, no: u32) -> (Vec<Line>, bool) {
    let rows = rows(&page.items);
    let w = if page.w > 0.0 { page.w } else { 612.0 };
    let gutter = find_gutter(&rows, w);
    let all: Vec<&Seg> = rows.iter().flatten().collect();
    let area_l = all.iter().map(|s| s.x0).fold(f64::MAX, f64::min);
    let area_r = all.iter().map(|s| s.x1).fold(f64::MIN, f64::max);
    let mk = |segs: &[&Seg], left: f64, right: f64| -> Line {
        let mut runs = vec![];
        for (k, s) in segs.iter().enumerate() {
            if k > 0 {
                // Separate cells on one line (label and value, table columns) with a tab.
                push_text(&mut runs, "\t", false, false);
            }
            for r in seg_runs(s) {
                push_text(&mut runs, &r.text, r.bold, r.italic);
            }
        }
        let items: Vec<Item> = segs.iter().flat_map(|s| s.items.clone()).collect();
        Line {
            runs,
            x0: segs.iter().map(|s| s.x0).fold(f64::MAX, f64::min),
            x1: segs.iter().map(|s| s.x1).fold(f64::MIN, f64::max),
            y: segs[0].y,
            size: weighted_size(&items),
            page: no,
            left,
            right,
            col_start: false,
        }
    };
    let mut out = vec![];
    match gutter {
        None => {
            for r in &rows {
                if r.is_empty() {
                    continue;
                }
                let segs: Vec<&Seg> = r.iter().collect();
                out.push(mk(&segs, area_l, area_r));
            }
        }
        Some(g) => {
            // Read the left column, then the right; a full-width line (a title, a figure caption
            // spanning both) closes the columns above it.
            let (mut left, mut right): (Vec<Line>, Vec<Line>) = (vec![], vec![]);
            let flush = |out: &mut Vec<Line>, left: &mut Vec<Line>, right: &mut Vec<Line>| {
                if let Some(f) = left.first_mut() {
                    f.col_start = true;
                }
                if let Some(f) = right.first_mut() {
                    f.col_start = true;
                }
                out.append(left);
                out.append(right);
            };
            for r in &rows {
                let l: Vec<&Seg> = r.iter().filter(|s| s.x1 <= g).collect();
                let rt: Vec<&Seg> = r.iter().filter(|s| s.x0 >= g).collect();
                let full: Vec<&Seg> = r.iter().filter(|s| s.x0 < g && s.x1 > g).collect();
                if !full.is_empty() {
                    flush(&mut out, &mut left, &mut right);
                    let segs: Vec<&Seg> = r.iter().collect();
                    let mut line = mk(&segs, area_l, area_r);
                    line.col_start = true;
                    out.push(line);
                    continue;
                }
                if !l.is_empty() {
                    left.push(mk(&l, area_l, g));
                }
                if !rt.is_empty() {
                    right.push(mk(&rt, g, area_r));
                }
            }
            flush(&mut out, &mut left, &mut right);
        }
    }
    // Column edges from the lines themselves (the text's real margins).
    if let Some(g) = gutter {
        let lr = out.iter().filter(|l| l.right == g).map(|l| l.x1).fold(f64::MIN, f64::max);
        let rl = out.iter().filter(|l| l.left == g).map(|l| l.x0).fold(f64::MAX, f64::min);
        for l in out.iter_mut() {
            if l.right == g {
                l.right = lr;
            } else if l.left == g {
                l.left = rl;
            }
        }
    }
    (out, gutter.is_some())
}

// ---------- Page numbers, headers and footers ----------

fn is_page_number(t: &str) -> bool {
    let t = t.trim().to_lowercase();
    let t = t.trim_matches(|c: char| c == '-' || c == '–' || c == '—' || c.is_whitespace());
    let t = t.strip_prefix("page").map(|s| s.trim()).unwrap_or(t);
    let mut parts = t.split(|c: char| c == '/' || c.is_whitespace()).filter(|p| !p.is_empty() && *p != "of");
    let a = parts.next();
    let b = parts.next();
    parts.next().is_none()
        && a.map(|a| !a.is_empty() && a.len() <= 4 && (a.chars().all(|c| c.is_ascii_digit()) || is_roman(a))).unwrap_or(false)
        && b.map(|b| b.len() <= 4 && b.chars().all(|c| c.is_ascii_digit())).unwrap_or(true)
}

fn is_roman(s: &str) -> bool {
    !s.is_empty() && s.len() <= 6 && s.chars().all(|c| "ivxlc".contains(c))
}

/// Text with digits replaced, so "Report 2026 · page 3" matches across pages.
fn shape(t: &str) -> String {
    t.trim().chars().map(|c| if c.is_ascii_digit() { '#' } else { c }).collect::<String>().to_lowercase()
}

fn drop_running_lines(pages: &mut [Vec<Line>], heights: &[f64]) -> usize {
    let n = pages.len();
    let band = |l: &Line, h: f64| l.y < h * 0.09 || l.y > h * 0.9;
    let mut counts: HashMap<String, usize> = HashMap::new();
    for (p, lines) in pages.iter().enumerate() {
        let mut seen = std::collections::HashSet::new();
        for l in lines.iter().filter(|l| band(l, heights[p])) {
            let s = shape(&l.text());
            if !s.is_empty() && seen.insert(s.clone()) {
                *counts.entry(s).or_default() += 1;
            }
        }
    }
    let mut dropped = 0;
    for (p, lines) in pages.iter_mut().enumerate() {
        let before = lines.len();
        lines.retain(|l| {
            if !band(l, heights[p]) {
                return true;
            }
            let t = l.text();
            if is_page_number(&t) {
                return false;
            }
            !(n >= 3 && counts.get(&shape(&t)).copied().unwrap_or(0) * 2 >= n && t.chars().count() < 120)
        });
        dropped += before - lines.len();
    }
    dropped
}

// ---------- Paragraphs ----------

const BULLETS: &[char] = &['•', '◦', '▪', '▫', '‣', '∙', '●', '○', '■', '□', '–', '—', '-', '*', '·', '➢', '✓', '\u{f0b7}'];

/// A list marker at the start of the text: (kind, text after the marker).
fn list_marker(t: &str) -> Option<(Kind, String)> {
    let t = t.trim_start();
    let mut chars = t.chars();
    let c = chars.next()?;
    if BULLETS.contains(&c) {
        let rest = chars.as_str();
        if rest.starts_with(|c: char| c.is_whitespace()) && rest.trim().chars().next().is_some() {
            return Some((Kind::Bullet, rest.trim_start().to_string()));
        }
        return None;
    }
    // 1. 1) (1) a. a)
    let body = t.strip_prefix('(').unwrap_or(t);
    let digits: String = body.chars().take_while(|c| c.is_ascii_digit()).collect();
    let after = if !digits.is_empty() && digits.len() <= 3 {
        &body[digits.len()..]
    } else {
        let mut cs = body.chars();
        match cs.next() {
            Some(l) if l.is_ascii_lowercase() && matches!(cs.clone().next(), Some('.') | Some(')')) => &body[1..],
            _ => return None,
        }
    };
    let mut rest = after.chars();
    match rest.next() {
        Some('.') | Some(')') => {
            let r = rest.as_str();
            if r.starts_with(|c: char| c.is_whitespace()) && r.trim().chars().next().is_some() {
                return Some((Kind::Number, r.trim_start().to_string()));
            }
            None
        }
        _ => None,
    }
}

fn strip_marker(runs: &mut Vec<Run>, rest: &str) {
    // Remove characters from the front until what is left is `rest`.
    let full: String = runs.iter().map(|r| r.text.as_str()).collect();
    let cut = full.chars().count().saturating_sub(rest.chars().count());
    let mut left = cut;
    for r in runs.iter_mut() {
        let n = r.text.chars().count();
        if left == 0 {
            break;
        }
        if n <= left {
            left -= n;
            r.text.clear();
        } else {
            r.text = r.text.chars().skip(left).collect();
            left = 0;
        }
    }
    runs.retain(|r| !r.text.is_empty());
}

fn bold_line(l: &Line) -> bool {
    let mut any = false;
    for r in &l.runs {
        if r.text.trim().is_empty() {
            continue;
        }
        if !r.bold {
            return false;
        }
        any = true;
    }
    any
}

fn median(mut v: Vec<f64>) -> Option<f64> {
    if v.is_empty() {
        return None;
    }
    v.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    Some(v[v.len() / 2])
}

fn join_runs(into: &mut Vec<Run>, next: &[Run]) {
    let prev_text: String = into.iter().map(|r| r.text.as_str()).collect();
    let next_text: String = next.iter().map(|r| r.text.as_str()).collect();
    let hyphen = prev_text.ends_with('-') && !prev_text.ends_with(" -") && next_text.starts_with(|c: char| c.is_lowercase());
    if hyphen {
        if let Some(l) = into.last_mut() {
            l.text.pop();
        }
    } else if !prev_text.is_empty() && !prev_text.ends_with(char::is_whitespace) {
        let (b, i) = next.first().map(|r| (r.bold, r.italic)).unwrap_or((false, false));
        let lb = into.last().map(|r| r.bold).unwrap_or(false);
        let li = into.last().map(|r| r.italic).unwrap_or(false);
        push_text(into, " ", b && lb, i && li);
    }
    for r in next {
        push_text(into, &r.text, r.bold, r.italic);
    }
}

pub struct Layout {
    pub blocks: Vec<Block>,
    pub body_size: f64,
    pub dropped: usize,
    pub column_pages: usize,
}

pub fn layout(pages: &[PageIn], opts: &Opts) -> Layout {
    let mut per_page: Vec<Vec<Line>> = vec![];
    let mut column_pages = 0;
    for (i, p) in pages.iter().enumerate() {
        let (lines, cols) = page_lines(p, i as u32 + 1);
        if cols {
            column_pages += 1;
        }
        per_page.push(lines);
    }
    let heights: Vec<f64> = pages.iter().map(|p| if p.h > 0.0 { p.h } else { 792.0 }).collect();
    let dropped = if opts.drop_headers { drop_running_lines(&mut per_page, &heights) } else { 0 };
    let lines: Vec<Line> = per_page.into_iter().flatten().filter(|l| !l.runs.is_empty()).collect();

    // Body size: the size most of the text is set in.
    let mut hist: HashMap<i64, usize> = HashMap::new();
    for l in &lines {
        *hist.entry((l.size * 2.0).round() as i64).or_default() += l.text().chars().count();
    }
    let body = hist.iter().max_by_key(|(k, n)| (**n, -**k)).map(|(k, _)| *k as f64 / 2.0).unwrap_or(11.0).max(4.0);
    // Normal line spacing of body text.
    let mut gaps = vec![];
    for p in lines.windows(2) {
        let (a, b) = (&p[0], &p[1]);
        if a.page == b.page && !b.col_start && (a.size - body).abs() < body * 0.1 && (b.size - body).abs() < body * 0.1 && b.y > a.y {
            gaps.push(b.y - a.y);
        }
    }
    let spacing = median(gaps).unwrap_or(body * 1.2).clamp(body * 0.9, body * 2.2);

    let level = |size: f64| -> Option<u8> {
        let r = size / body;
        if r >= 1.6 {
            Some(1)
        } else if r >= 1.3 {
            Some(2)
        } else if r >= 1.12 {
            Some(3)
        } else {
            None
        }
    };

    let mut blocks: Vec<Block> = vec![];
    let mut list_no = 0u32;
    let mut prev: Option<&Line> = None;
    for line in &lines {
        let text = line.text();
        let marker = list_marker(&text);
        let lvl = level(line.size);
        let kind = match (&marker, lvl) {
            (_, Some(h)) => Kind::H(h),
            (Some((k, _)), None) => *k,
            (None, None) => Kind::P,
        };
        let mut runs = line.runs.clone();
        if let (Some((_, rest)), None) = (&marker, lvl) {
            strip_marker(&mut runs, rest);
        }
        let col_w = (line.right - line.left).max(1.0);
        let start_new = match (prev, blocks.last()) {
            (Some(p), Some(b)) => {
                let dy = line.y - p.y;
                let same_page = p.page == line.page;
                let prev_text = p.text();
                let ends_sentence = prev_text.trim_end().ends_with(['.', '!', '?', ':', '"', '”', ')', ';']);
                let short_prev = p.x1 < p.right - col_w * 0.12;
                let continues = !ends_sentence && text.starts_with(|c: char| c.is_lowercase());
                if marker.is_some() && lvl.is_none() {
                    true
                } else if lvl != level(p.size) || (line.size - p.size).abs() > body * 0.12 {
                    true
                } else if !same_page {
                    // A paragraph can run on to the next page; join only an unfinished sentence.
                    !continues
                } else if line.col_start {
                    !continues
                } else if dy > spacing * 1.4 || dy < -spacing * 0.2 {
                    true
                } else if bold_line(p) != bold_line(line) && (short_prev || bold_line(p)) && p.x1 - p.x0 < col_w * 0.7 {
                    // A short line all in bold (a run-in heading) and the text after it.
                    true
                } else if matches!(b.kind, Kind::Bullet | Kind::Number) {
                    // A list item's second line is indented past its marker.
                    line.x0 < p.x0 - line.size * 0.5 || (short_prev && ends_sentence && line.x0 < p.x0 - 1.0)
                } else if matches!(b.kind, Kind::H(_)) {
                    false
                } else {
                    (short_prev && ends_sentence) || line.x0 > p.x0 + line.size * 1.2 && line.x0 > line.left + line.size
                }
            }
            _ => true,
        };
        // Centred: clearly away from the left edge, with matching space both sides.
        let mid = (line.left + line.right) / 2.0;
        let centred_line = line.x0 > line.left + col_w * 0.08 && ((line.x0 + line.x1) / 2.0 - mid).abs() < col_w * 0.04 && (line.x1 - line.x0) < col_w * 0.85;
        if start_new {
            if kind == Kind::Number && !matches!(blocks.last().map(|b| b.kind), Some(Kind::Number)) {
                list_no += 1;
            }
            blocks.push(Block { kind, runs, center: centred_line, page: line.page, list: list_no });
        } else if let Some(b) = blocks.last_mut() {
            join_runs(&mut b.runs, &runs);
            b.center = b.center && centred_line;
        }
        prev = Some(line);
    }
    // A short paragraph set entirely in bold, at body size, that is not a sentence: a heading.
    for b in blocks.iter_mut() {
        if b.kind != Kind::P {
            continue;
        }
        let t = b.text();
        let words = t.split_whitespace().count();
        let bold = b.runs.iter().filter(|r| !r.text.trim().is_empty()).all(|r| r.bold);
        if bold && (1..=12).contains(&words) && !t.trim_end().ends_with(['.', ',', ';']) {
            b.kind = Kind::H(3);
        }
    }
    Layout { blocks, body_size: body, dropped, column_pages }
}

// ---------- Writing the .docx ----------

fn esc(s: &str) -> String {
    let mut o = String::with_capacity(s.len());
    for c in s.chars() {
        match c {
            '&' => o.push_str("&amp;"),
            '<' => o.push_str("&lt;"),
            '>' => o.push_str("&gt;"),
            '"' => o.push_str("&quot;"),
            // XML 1.0 allows tab, newline and carriage return; other control characters are left out.
            c if (c as u32) < 0x20 && !matches!(c, '\t' | '\n' | '\r') => {}
            '\u{FFFE}' | '\u{FFFF}' => {}
            c => o.push(c),
        }
    }
    o
}

fn run_xml(r: &Run) -> String {
    let mut x = String::from("<w:r>");
    if r.bold || r.italic {
        x.push_str("<w:rPr>");
        if r.bold {
            x.push_str("<w:b/>");
        }
        if r.italic {
            x.push_str("<w:i/>");
        }
        x.push_str("</w:rPr>");
    }
    for (k, part) in r.text.split('\t').enumerate() {
        if k > 0 {
            x.push_str("<w:tab/>");
        }
        if !part.is_empty() {
            x.push_str(&format!("<w:t xml:space=\"preserve\">{}</w:t>", esc(part)));
        }
    }
    x.push_str("</w:r>");
    x
}

const NS: &str = r#"xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture""#;

#[derive(Debug, Default, Clone, serde::Serialize)]
pub struct Report {
    pub pages: usize,
    pub paragraphs: usize,
    pub headings: usize,
    pub list_items: usize,
    pub pictures: usize,
    pub words: usize,
    pub dropped_lines: usize,
    pub column_pages: usize,
    pub body_size: f64,
    pub preview: Vec<Value>,
}

/// The Word document (.docx bytes) and a summary of what went into it.
pub fn build(pages: &[PageIn], pictures: &[Picture], opts: &Opts) -> Result<(Vec<u8>, Report), String> {
    if pages.is_empty() {
        return Err("The PDF has no pages.".into());
    }
    let lay = layout(pages, opts);
    let first = &pages[0];
    let (pw, ph) = (if first.w > 0.0 { first.w } else { 612.0 }, if first.h > 0.0 { first.h } else { 792.0 });
    // Word page in twentieths of a point; one-inch margins, smaller on small pages.
    let (tw, th) = ((pw * 20.0).round() as i64, (ph * 20.0).round() as i64);
    let margin = ((pw.min(ph) * 20.0 * 0.12).round() as i64).clamp(360, 1440);
    let text_w_emu = ((tw - 2 * margin).max(1440) as f64 / 20.0 * 12700.0) as i64;

    let mut body = String::new();
    let mut rels = String::new();
    let mut media: Vec<(String, Vec<u8>)> = vec![];
    let mut rep = Report { pages: pages.len(), dropped_lines: lay.dropped, column_pages: lay.column_pages, body_size: lay.body_size, ..Default::default() };
    let mut nums: Vec<u32> = vec![];
    let mut pic_id = 0u32;
    let mut last_page = 0u32;
    let mut page_has_content = false;
    let pictures_of = |p: u32| pictures.iter().filter(move |x| x.page == p);

    let emit_pictures = |p: u32, body: &mut String, rels: &mut String, media: &mut Vec<(String, Vec<u8>)>, rep: &mut Report, pic_id: &mut u32| {
        for pic in pictures_of(p) {
            *pic_id += 1;
            let ext = if pic.png { "png" } else { "jpeg" };
            let name = format!("image{}.{}", pic_id, ext);
            media.push((format!("word/media/{}", name), pic.bytes.clone()));
            let rid = format!("rIdImg{}", pic_id);
            rels.push_str(&format!("<Relationship Id=\"{}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/image\" Target=\"media/{}\"/>", rid, name));
            // Pictures at 150 dpi, never wider than the text.
            let (w, h) = (pic.w.max(1) as f64, pic.h.max(1) as f64);
            let mut cx = (w / 150.0 * 914_400.0) as i64;
            let mut cy = (h / 150.0 * 914_400.0) as i64;
            if cx > text_w_emu {
                cy = (cy as f64 * text_w_emu as f64 / cx as f64) as i64;
                cx = text_w_emu;
            }
            body.push_str(&format!(
                "<w:p><w:pPr><w:jc w:val=\"center\"/></w:pPr><w:r><w:drawing><wp:inline distT=\"0\" distB=\"0\" distL=\"0\" distR=\"0\"><wp:extent cx=\"{cx}\" cy=\"{cy}\"/><wp:docPr id=\"{id}\" name=\"Picture {id}\"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect=\"1\"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri=\"http://schemas.openxmlformats.org/drawingml/2006/picture\"><pic:pic><pic:nvPicPr><pic:cNvPr id=\"{id}\" name=\"{name}\"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed=\"{rid}\"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"{cx}\" cy=\"{cy}\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>",
                cx = cx, cy = cy, id = pic_id, name = name, rid = rid
            ));
            rep.pictures += 1;
        }
    };

    for b in &lay.blocks {
        // Close earlier pages: their pictures, then (optionally) a page break.
        while last_page < b.page {
            if last_page > 0 {
                emit_pictures(last_page, &mut body, &mut rels, &mut media, &mut rep, &mut pic_id);
            }
            last_page += 1;
            if last_page > 1 && opts.page_breaks && (page_has_content || pictures_of(last_page - 1).count() > 0) {
                body.push_str("<w:p><w:r><w:br w:type=\"page\"/></w:r></w:p>");
            }
            page_has_content = false;
        }
        page_has_content = true;
        let mut ppr = String::new();
        match b.kind {
            Kind::H(l) => {
                ppr.push_str(&format!("<w:pStyle w:val=\"Heading{}\"/>", l));
                rep.headings += 1;
            }
            Kind::Bullet => {
                ppr.push_str("<w:pStyle w:val=\"ListParagraph\"/><w:numPr><w:ilvl w:val=\"0\"/><w:numId w:val=\"1\"/></w:numPr>");
                rep.list_items += 1;
            }
            Kind::Number => {
                let id = 2 + b.list;
                if !nums.contains(&b.list) {
                    nums.push(b.list);
                }
                ppr.push_str(&format!("<w:pStyle w:val=\"ListParagraph\"/><w:numPr><w:ilvl w:val=\"0\"/><w:numId w:val=\"{}\"/></w:numPr>", id));
                rep.list_items += 1;
            }
            Kind::P => rep.paragraphs += 1,
        }
        if b.center {
            ppr.push_str("<w:jc w:val=\"center\"/>");
        }
        let runs: String = b.runs.iter().map(run_xml).collect();
        let text = b.text();
        rep.words += text.split_whitespace().count();
        if ppr.is_empty() {
            body.push_str(&format!("<w:p>{}</w:p>", runs));
        } else {
            body.push_str(&format!("<w:p><w:pPr>{}</w:pPr>{}</w:p>", ppr, runs));
        }
        if rep.preview.len() < 80 {
            let k = match b.kind {
                Kind::H(l) => format!("h{}", l),
                Kind::Bullet => "li".into(),
                Kind::Number => "ol".into(),
                Kind::P => "p".into(),
            };
            let t: String = text.chars().take(400).collect();
            rep.preview.push(json!({ "k": k, "t": t }));
        }
    }
    // Pages after the last text (picture-only pages) and the last page's pictures.
    while last_page < pages.len() as u32 {
        if last_page > 0 {
            emit_pictures(last_page, &mut body, &mut rels, &mut media, &mut rep, &mut pic_id);
        }
        last_page += 1;
        if last_page > 1 && opts.page_breaks && (page_has_content || pictures_of(last_page - 1).count() > 0) && pictures_of(last_page).count() > 0 {
            body.push_str("<w:p><w:r><w:br w:type=\"page\"/></w:r></w:p>");
        }
        page_has_content = false;
    }
    emit_pictures(last_page, &mut body, &mut rels, &mut media, &mut rep, &mut pic_id);
    if body.is_empty() {
        body.push_str("<w:p/>");
    }
    let orient = if tw > th { " w:orient=\"landscape\"" } else { "" };
    let document = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<w:document {ns}><w:body>{body}<w:sectPr><w:pgSz w:w=\"{tw}\" w:h=\"{th}\"{orient}/><w:pgMar w:top=\"{m}\" w:right=\"{m}\" w:bottom=\"{m}\" w:left=\"{m}\" w:header=\"708\" w:footer=\"708\" w:gutter=\"0\"/></w:sectPr></w:body></w:document>",
        ns = NS, body = body, tw = tw, th = th, orient = orient, m = margin
    );
    // Body text size, as Word sets it: half-points, within ordinary sizes.
    let hp = ((lay.body_size * 2.0).round() as i64).clamp(16, 28);
    let styles = format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="{hp}"/><w:szCs w:val="{hp}"/><w:lang w:val="en-CA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="36"/><w:szCs w:val="36"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="280" w:after="100"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="30"/><w:szCs w:val="30"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:sz w:val="{h3}"/><w:szCs w:val="{h3}"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="60"/><w:ind w:left="720"/><w:contextualSpacing/></w:pPr></w:style></w:styles>"#,
        hp = hp,
        h3 = hp + 2
    );
    let mut num_xml = String::from(r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>"#);
    for l in &nums {
        num_xml.push_str(&format!("<w:num w:numId=\"{}\"><w:abstractNumId w:val=\"1\"/><w:lvlOverride w:ilvl=\"0\"><w:startOverride w:val=\"1\"/></w:lvlOverride></w:num>", 2 + l));
    }
    num_xml.push_str("</w:numbering>");
    let doc_rels = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rIdStyles\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/><Relationship Id=\"rIdNumbering\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering\" Target=\"numbering.xml\"/>{}</Relationships>",
        rels
    );
    let content_types = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>"#;
    let root_rels = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>"#;
    let core = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<cp:coreProperties xmlns:cp=\"http://schemas.openxmlformats.org/package/2006/metadata/core-properties\" xmlns:dc=\"http://purl.org/dc/elements/1.1/\" xmlns:dcterms=\"http://purl.org/dc/terms/\" xmlns:xsi=\"http://www.w3.org/2001/XMLSchema-instance\"><dc:title>{}</dc:title></cp:coreProperties>",
        esc(&opts.title)
    );
    let app = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>StayInTab</Application></Properties>"#;
    let mut files: Vec<(String, Vec<u8>)> = vec![
        ("[Content_Types].xml".into(), content_types.as_bytes().to_vec()),
        ("_rels/.rels".into(), root_rels.as_bytes().to_vec()),
        ("word/document.xml".into(), document.into_bytes()),
        ("word/styles.xml".into(), styles.into_bytes()),
        ("word/numbering.xml".into(), num_xml.into_bytes()),
        ("word/_rels/document.xml.rels".into(), doc_rels.into_bytes()),
        ("docProps/core.xml".into(), core.into_bytes()),
        ("docProps/app.xml".into(), app.as_bytes().to_vec()),
    ];
    files.extend(media);
    Ok((sit_zip::zip_store(&files), rep))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn it(s: &str, x: f64, y: f64, size: f64) -> Item {
        // Width at about half the size per character, like a proportional font.
        Item { s: s.into(), x, y, w: s.chars().count() as f64 * size * 0.5, size, ..Default::default() }
    }

    fn page(items: Vec<Item>) -> PageIn {
        PageIn { w: 612.0, h: 792.0, items }
    }

    #[test]
    fn markers() {
        assert_eq!(list_marker("• Apples"), Some((Kind::Bullet, "Apples".into())));
        assert_eq!(list_marker("12. Twelve"), Some((Kind::Number, "Twelve".into())));
        assert_eq!(list_marker("(3) Three"), Some((Kind::Number, "Three".into())));
        assert_eq!(list_marker("b) Bee"), Some((Kind::Number, "Bee".into())));
        assert_eq!(list_marker("2026 was a year"), None);
        assert_eq!(list_marker("-5 degrees"), None);
        assert!(is_page_number("Page 3 of 12") && is_page_number("- 4 -") && is_page_number("iv") && !is_page_number("Chapter 2"));
    }

    #[test]
    fn headings_paragraphs_lists_and_hyphens() {
        let mut items = vec![it("Annual garden report", 72.0, 90.0, 24.0)];
        // A paragraph of three lines, the second ending in a broken word.
        items.push(it("The garden had its best season yet, with more", 72.0, 140.0, 11.0));
        items.push(it("members and longer evenings than ever. Volun-", 72.0, 153.5, 11.0));
        items.push(it("teers built two new beds.", 72.0, 167.0, 11.0));
        // A second paragraph after a gap.
        items.push(it("Next year we plan three changes.", 72.0, 195.0, 11.0));
        items.push(it("• Repair the shed roof", 90.0, 215.0, 11.0));
        items.push(it("• Add a compost bay", 90.0, 228.5, 11.0));
        items.push(it("1. Order seeds", 90.0, 255.0, 11.0));
        items.push(it("2. Plan the beds", 90.0, 268.5, 11.0));
        let mut bold = it("Contact", 72.0, 300.0, 11.0);
        bold.bold = true;
        items.push(bold);
        items.push(it("Write to the office.", 72.0, 318.0, 11.0));
        items.push(it("3", 300.0, 760.0, 9.0));
        let lay = layout(&[page(items)], &Opts::default());
        let got: Vec<(Kind, String)> = lay.blocks.iter().map(|b| (b.kind, b.text())).collect();
        assert_eq!(got[0], (Kind::H(1), "Annual garden report".into()));
        assert_eq!(got[1], (Kind::P, "The garden had its best season yet, with more members and longer evenings than ever. Volunteers built two new beds.".into()));
        assert_eq!(got[2], (Kind::P, "Next year we plan three changes.".into()));
        assert_eq!(got[3], (Kind::Bullet, "Repair the shed roof".into()));
        assert_eq!(got[4], (Kind::Bullet, "Add a compost bay".into()));
        assert_eq!(got[5], (Kind::Number, "Order seeds".into()));
        assert_eq!(got[6], (Kind::Number, "Plan the beds".into()));
        assert_eq!(got[7], (Kind::H(3), "Contact".into()));
        assert_eq!(got[8], (Kind::P, "Write to the office.".into()));
        assert_eq!(got.len(), 9, "{:?}", got);
        assert_eq!(lay.dropped, 1);
    }

    #[test]
    fn two_columns_are_read_in_order() {
        let mut items = vec![it("Two columns", 200.0, 80.0, 20.0)];
        for i in 0..8 {
            let y = 130.0 + i as f64 * 13.0;
            items.push(it(&format!("Left column line {} here", i), 72.0, y, 10.0));
            items.push(it(&format!("Right column line {} here", i), 330.0, y, 10.0));
        }
        let lay = layout(&[page(items)], &Opts::default());
        let text: Vec<String> = lay.blocks.iter().map(|b| b.text()).collect();
        let all = text.join(" | ");
        let l7 = all.find("Left column line 7").unwrap();
        let r0 = all.find("Right column line 0").unwrap();
        assert!(l7 < r0, "{}", all);
        assert_eq!(lay.column_pages, 1);
    }

    #[test]
    fn repeated_footers_go() {
        let mut pages = vec![];
        for p in 1..=4 {
            pages.push(page(vec![
                it("Garden report 2026", 72.0, 40.0, 9.0),
                it(&format!("Body text on page {}.", p), 72.0, 300.0, 11.0),
                it(&format!("Page {} of 4", p), 280.0, 760.0, 9.0),
            ]));
        }
        let lay = layout(&pages, &Opts::default());
        assert_eq!(lay.blocks.len(), 4);
        assert_eq!(lay.dropped, 8);
        let keep = layout(&pages, &Opts { drop_headers: false, ..Opts::default() });
        assert!(keep.blocks.len() > 4);
    }

    #[test]
    fn writes_a_valid_package() {
        let pages = vec![page(vec![it("Title & <more>", 72.0, 90.0, 24.0), it("Body\u{1}text", 72.0, 140.0, 11.0)]), page(vec![it("Second page.", 72.0, 140.0, 11.0)])];
        let pic = Picture { page: 1, w: 300, h: 150, png: true, bytes: vec![0x89, b'P', b'N', b'G'] };
        let (zip, rep) = build(&pages, &[pic], &Opts { title: "Report".into(), ..Opts::default() }).unwrap();
        assert_eq!(&zip[..2], b"PK");
        let s = String::from_utf8_lossy(&zip);
        for part in ["[Content_Types].xml", "word/document.xml", "word/media/image1.png", "word/_rels/document.xml.rels", "word/numbering.xml"] {
            assert!(s.contains(part), "{}", part);
        }
        assert!(s.contains("Title &amp; &lt;more&gt;"));
        assert!(s.contains("Bodytext"));
        assert!(s.contains("<w:br w:type=\"page\"/>"));
        assert_eq!(rep.pictures, 1);
        assert_eq!(rep.headings, 1);
    }
}
