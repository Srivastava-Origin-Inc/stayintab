//! HTML: a tokenizer (tags with attributes, text, comments, doctype, and the raw text of
//! <script>, <style>, <textarea> and friends), a minifier and a formatter. Whitespace is only
//! added or removed next to block-level tags (where browsers do not render it) and inside <head>;
//! elsewhere runs of whitespace become one space, which renders the same. <pre> and <textarea>
//! keep their text exactly. Inline <script> and <style> go through the JavaScript and CSS tools.

use crate::{css, js};

#[derive(Clone, Debug, PartialEq)]
pub enum T {
    Text(String),
    Comment(String),
    /// <!doctype …>, <?…>, <![CDATA[…]]>: kept exactly.
    Other(String),
    Start { name: String, attrs: Vec<String>, self_close: bool, raw: String },
    End { name: String, raw: String },
    /// Content of script/style/textarea/title/xmp/iframe/noembed/noframes/plaintext.
    Raw { parent: String, text: String },
}

const RAW: [&str; 8] = ["script", "style", "textarea", "title", "xmp", "iframe", "noembed", "noframes"];
const VOID: [&str; 14] = ["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr", "param"];
/// Elements whose surrounding whitespace is not rendered (display: block or similar by default).
const BLOCK: [&str; 61] = [
    "pre",
    "html", "head", "body", "address", "article", "aside", "blockquote", "caption", "center", "col", "colgroup", "dd", "details", "dialog", "dir", "div", "dl", "dt",
    "fieldset", "figcaption", "figure", "footer", "form", "frameset", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hgroup", "hr", "legend", "li", "link", "main",
    "menu", "meta", "nav", "noscript", "ol", "optgroup", "option", "p", "section", "summary", "table", "tbody", "td", "template", "tfoot", "th", "thead", "title",
    "tr", "ul", "base", "datalist", "search",
];
const PRE: [&str; 4] = ["pre", "textarea", "listing", "plaintext"];

fn is_ws(c: char) -> bool {
    matches!(c, ' ' | '\t' | '\n' | '\r' | '\u{000C}')
}

pub fn lex(src: &str) -> Vec<T> {
    let mut out = vec![];
    let b = src.as_bytes();
    let mut i = 0;
    let mut text_start = 0;
    let n = src.len();
    let flush = |out: &mut Vec<T>, a: usize, z: usize| {
        if z > a {
            out.push(T::Text(src[a..z].to_string()));
        }
    };
    while i < n {
        if b[i] != b'<' {
            i += 1;
            continue;
        }
        let rest = &src[i..];
        if rest.starts_with("<!--") {
            flush(&mut out, text_start, i);
            let end = rest[4..].find("-->").map(|j| i + 4 + j + 3).unwrap_or(n);
            out.push(T::Comment(src[i..end].to_string()));
            i = end;
            text_start = i;
            continue;
        }
        if rest.starts_with("<![CDATA[") {
            flush(&mut out, text_start, i);
            let end = rest.find("]]>").map(|j| i + j + 3).unwrap_or(n);
            out.push(T::Other(src[i..end].to_string()));
            i = end;
            text_start = i;
            continue;
        }
        if rest.starts_with("<!") || rest.starts_with("<?") {
            flush(&mut out, text_start, i);
            let end = rest.find('>').map(|j| i + j + 1).unwrap_or(n);
            out.push(T::Other(src[i..end].to_string()));
            i = end;
            text_start = i;
            continue;
        }
        let close = rest.starts_with("</");
        let name_at = if close { i + 2 } else { i + 1 };
        if name_at >= n || !(b[name_at] as char).is_ascii_alphabetic() {
            i += 1;
            continue;
        }
        flush(&mut out, text_start, i);
        // Tag name
        let mut j = name_at;
        while j < n && !is_ws(b[j] as char) && b[j] != b'/' && b[j] != b'>' {
            j += 1;
        }
        let name = src[name_at..j].to_string();
        // Attributes
        let mut attrs = vec![];
        let mut self_close = false;
        loop {
            while j < n && is_ws(b[j] as char) {
                j += 1;
            }
            if j >= n {
                break;
            }
            if b[j] == b'>' {
                j += 1;
                break;
            }
            if b[j] == b'/' && j + 1 < n && b[j + 1] == b'>' {
                self_close = true;
                j += 2;
                break;
            }
            if b[j] == b'/' {
                j += 1;
                continue;
            }
            // name
            let a0 = j;
            j += 1;
            while j < n && !is_ws(b[j] as char) && b[j] != b'/' && b[j] != b'>' && b[j] != b'=' {
                j += 1;
            }
            let aname = &src[a0..j];
            let mut k = j;
            while k < n && is_ws(b[k] as char) {
                k += 1;
            }
            if k < n && b[k] == b'=' {
                k += 1;
                while k < n && is_ws(b[k] as char) {
                    k += 1;
                }
                let v0 = k;
                if k < n && (b[k] == b'"' || b[k] == b'\'') {
                    let q = b[k];
                    k += 1;
                    while k < n && b[k] != q {
                        k += 1;
                    }
                    k = (k + 1).min(n);
                } else {
                    while k < n && !is_ws(b[k] as char) && b[k] != b'>' {
                        k += 1;
                    }
                }
                attrs.push(format!("{}={}", aname, &src[v0..k]));
                j = k;
            } else {
                attrs.push(aname.to_string());
            }
        }
        let raw = src[i..j].to_string();
        i = j;
        text_start = i;
        let lname = name.to_ascii_lowercase();
        if close {
            out.push(T::End { name: lname, raw });
        } else {
            out.push(T::Start { name: lname.clone(), attrs, self_close, raw });
            if RAW.contains(&lname.as_str()) && !self_close {
                // Raw text until </name
                let lower = src[i..].to_ascii_lowercase();
                let pat = format!("</{}", lname);
                let mut at = None;
                let mut from = 0;
                while let Some(p) = lower[from..].find(&pat) {
                    let q = from + p + pat.len();
                    let after = lower[q..].chars().next();
                    if after.map(|c| is_ws(c) || c == '>' || c == '/').unwrap_or(true) {
                        at = Some(i + from + p);
                        break;
                    }
                    from = q;
                }
                let end = at.unwrap_or(n);
                out.push(T::Raw { parent: lname, text: src[i..end].to_string() });
                i = end;
                text_start = i;
            }
        }
    }
    flush(&mut out, text_start, n);
    out
}

fn tag_text(name_raw: &str, attrs: &[String], self_close: bool) -> String {
    let mut s = String::from("<");
    s.push_str(name_raw);
    for a in attrs {
        s.push(' ');
        s.push_str(a);
    }
    if self_close {
        s.push_str("/>");
    } else {
        s.push('>');
    }
    s
}

fn raw_name(raw: &str, close: bool) -> &str {
    let r = if close { &raw[2..] } else { &raw[1..] };
    let e = r.find(|c: char| is_ws(c) || c == '/' || c == '>').unwrap_or(r.len());
    &r[..e]
}

fn script_kind(attrs: &[String]) -> &'static str {
    for a in attrs {
        let l = a.to_ascii_lowercase();
        if let Some(v) = l.strip_prefix("type=") {
            let v = v.trim_matches(|c| c == '"' || c == '\'').trim();
            return if v.is_empty() || v == "text/javascript" || v == "module" || v == "application/javascript" {
                "js"
            } else if v.contains("json") {
                "json"
            } else {
                "other"
            };
        }
    }
    "js"
}

/// Whitespace next to this token is not rendered. Of the "other" tokens only <!doctype …> is
/// a boundary: a <?…?> template tag or CDATA sits inside text, so the spaces around it show.
fn quiet(t: &T) -> bool {
    match t {
        T::Start { name, .. } | T::End { name, .. } => BLOCK.contains(&name.as_str()),
        T::Other(c) => c.starts_with("<!") && !c.starts_with("<![CDATA["),
        _ => false,
    }
}

/// What may appear in <head>; anything else (or visible text) starts the body, as in a browser.
const HEAD_OK: [&str; 8] = ["title", "meta", "link", "style", "script", "base", "noscript", "template"];

struct Ctx {
    stack: Vec<String>,
}
impl Ctx {
    fn in_pre(&self) -> bool {
        self.stack.iter().any(|n| PRE.contains(&n.as_str()))
    }
    fn in_head(&self) -> bool {
        self.stack.iter().any(|n| n == "head")
    }
    fn open(&mut self, name: &str) {
        // </head> may be left out: <body>, or any element that cannot be in <head>, ends it.
        if self.in_head() && !HEAD_OK.contains(&name) {
            self.close("head");
        }
        self.implicit_close(name);
        if !VOID.contains(&name) {
            self.stack.push(name.to_string());
        }
    }
    fn implicit_close(&mut self, name: &str) {
        // Elements closed implicitly by a new one of the same kind.
        let closes: &[&str] = match name {
            "li" => &["li"],
            "dt" | "dd" => &["dt", "dd"],
            "td" | "th" => &["td", "th"],
            "tr" => &["tr", "td", "th"],
            "option" => &["option"],
            "p" | "div" | "ul" | "ol" | "table" | "section" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "pre" | "blockquote" | "form" | "header" | "footer" | "nav" | "article" | "aside" | "dl" | "hr" | "main" | "figure" => &["p"],
            _ => &[],
        };
        while self.stack.last().map(|t| closes.contains(&t.as_str())).unwrap_or(false) {
            self.stack.pop();
        }
    }
    /// Visible text also ends an unclosed <head>.
    fn text(&mut self, s: &str) {
        if self.in_head() && !s.chars().all(is_ws) {
            self.close("head");
        }
    }
    fn close(&mut self, name: &str) {
        if let Some(p) = self.stack.iter().rposition(|n| n == name) {
            self.stack.truncate(p);
        }
    }
}

fn collapse(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut ws = false;
    for c in s.chars() {
        if is_ws(c) {
            ws = true;
        } else {
            if ws {
                out.push(' ');
            }
            ws = false;
            out.push(c);
        }
    }
    if ws {
        out.push(' ');
    }
    out
}

pub struct Opts {
    /// Remove comments (conditional comments and <!--! … --> are always kept).
    pub remove_comments: bool,
    /// Minify or format the code inside <script> and <style>.
    pub inline_code: bool,
}

/// Tokens with comments dropped (unless conditional or kept), and adjacent text merged.
fn prepared(src: &str, keep_comments: bool) -> Vec<T> {
    let mut out: Vec<T> = vec![];
    for t in lex(src) {
        if let T::Comment(c) = &t {
            let keep = keep_comments || c.starts_with("<!--[if") || c.starts_with("<!--<![endif") || c.starts_with("<!--!");
            if !keep {
                // A comment between two pieces of text: the text joins up.
                continue;
            }
        }
        if let (Some(T::Text(a)), T::Text(b)) = (out.last_mut(), &t) {
            a.push_str(b);
            continue;
        }
        out.push(t);
    }
    out
}

fn minify_raw(parent: &str, attrs: &[String], text: &str, o: &Opts) -> String {
    if !o.inline_code || text.trim().is_empty() {
        return if parent == "script" || parent == "style" { text.trim().to_string() } else { text.to_string() };
    }
    match parent {
        "script" if script_kind(attrs) == "js" => js::minify(text).unwrap_or_else(|_| text.to_string()),
        "style" => css::minify(text).unwrap_or_else(|_| text.to_string()),
        _ => text.to_string(),
    }
}

pub fn minify(src: &str, o: &Opts) -> Result<String, String> {
    minify_inner(src, o, false)
}

fn minify_inner(src: &str, o: &Opts, blank_code: bool) -> Result<String, String> {
    let toks = prepared(src, !o.remove_comments);
    let mut out = String::with_capacity(src.len());
    let mut cx = Ctx { stack: vec![] };
    let mut last_attrs: Vec<String> = vec![];
    for (i, t) in toks.iter().enumerate() {
        match t {
            T::Text(s) => {
                cx.text(s);
                if cx.in_pre() {
                    out.push_str(s);
                    continue;
                }
                let mut c = collapse(s);
                let before_quiet = i == 0 || quiet(&toks[i - 1]) || cx.in_head();
                let after_quiet = i + 1 == toks.len() || quiet(&toks[i + 1]) || cx.in_head();
                if before_quiet {
                    c = c.trim_start_matches(' ').to_string();
                }
                if after_quiet {
                    c = c.trim_end_matches(' ').to_string();
                }
                out.push_str(&c);
            }
            T::Comment(c) | T::Other(c) => out.push_str(c),
            T::Start { name, attrs, self_close, raw } => {
                out.push_str(&tag_text(raw_name(raw, false), attrs, *self_close));
                cx.open(name);
                if *self_close {
                    cx.close(name);
                }
                last_attrs = attrs.clone();
            }
            T::End { name, raw } => {
                out.push_str(&format!("</{}>", raw_name(raw, true)));
                cx.close(name);
            }
            T::Raw { parent, text } => {
                if blank_code && (parent == "script" || parent == "style") {
                    continue;
                }
                out.push_str(&minify_raw(parent, &last_attrs, text, o))
            }
        }
    }
    let out = out.trim().to_string();
    if !blank_code {
        check(src, &out)?;
    }
    Ok(out)
}

/// The visible structure is unchanged: the same tags (attributes as written), the same text once
/// whitespace runs are read as single spaces, and pre/textarea text exactly.
pub fn check(src: &str, out: &str) -> Result<(), String> {
    let fail = || Err("The result could not be checked against your HTML, so it is not shown. Please report the file to us.".to_string());
    let norm = |s: &str| -> Vec<String> {
        let mut v = vec![];
        let mut cx = Ctx { stack: vec![] };
        for t in prepared(s, false) {
            match t {
                T::Text(x) => {
                    cx.text(&x);
                    if cx.in_pre() {
                        v.push(format!("P{}", x));
                    } else {
                        let words: Vec<&str> = x.split(is_ws).filter(|w| !w.is_empty()).collect();
                        if !words.is_empty() {
                            v.push(format!("T{}", words.join(" ")));
                        }
                    }
                }
                T::Comment(c) => v.push(format!("C{}", c)),
                T::Other(c) => v.push(format!("O{}", c)),
                T::Start { name, attrs, self_close, .. } => {
                    v.push(format!("S{} {} {}", name, attrs.join(" "), self_close));
                    cx.open(&name);
                    if self_close {
                        cx.close(&name);
                    }
                }
                T::End { name, .. } => {
                    v.push(format!("E{}", name));
                    cx.close(&name);
                }
                T::Raw { parent, text } => {
                    if parent == "script" || parent == "style" {
                        // Compared by the language's own tokens; here only that it is there.
                        v.push(format!("R{}{}", parent, if text.trim().is_empty() { "" } else { "…" }));
                    } else {
                        v.push(format!("R{}{}", parent, text));
                    }
                }
            }
        }
        v
    };
    if norm(src) != norm(out) {
        return fail();
    }
    Ok(())
}

/// Readable HTML: block-level elements on their own lines and indented; text and inline elements
/// stay on their line, so nothing visible changes.
pub fn format(src: &str, indent: &str, o: &Opts) -> Result<String, String> {
    let out = build(src, indent, o);
    check(src, &out)?;
    // The formatter must not change what the minifier would make of the page.
    let quiet_opts = Opts { remove_comments: false, inline_code: false };
    if minify_inner(src, &quiet_opts, true).ok() != minify_inner(&out, &quiet_opts, true).ok() {
        return Err("The result could not be checked against your HTML, so it is not shown. Please report the file to us.".into());
    }
    Ok(out)
}

pub(crate) fn build(src: &str, indent: &str, o: &Opts) -> String {
    let toks = prepared(src, true);
    let mut out = String::with_capacity(src.len() * 2);
    let mut cx = Ctx { stack: vec![] };
    let mut last_attrs: Vec<String> = vec![];
    let pad = |out: &mut String, lv: usize| {
        if !out.is_empty() {
            out.push('\n');
        }
        for _ in 0..lv {
            out.push_str(indent);
        }
    };
    let depth = |cx: &Ctx| cx.stack.iter().filter(|n| n.as_str() != "html").count();
    let blank = |t: &T| matches!(t, T::Text(x) if x.chars().all(is_ws));
    let mut after_code = false;
    // A block element holding only short inline content stays on one line: <p>Hi <b>you</b></p>.
    let mut inline_until: Option<usize> = None;
    let inline_end = |i: usize, name: &str| -> Option<usize> {
        let mut d = 0;
        let mut len = 0;
        for k in i + 1..toks.len() {
            match &toks[k] {
                T::Start { name: n, .. } if n == name => d += 1,
                T::End { name: n, .. } if n == name => {
                    if d == 0 {
                        return Some(k);
                    }
                    d -= 1;
                }
                T::Raw { .. } | T::Comment(_) | T::Other(_) => return None,
                T::Text(x) => len += x.len(),
                T::Start { raw, .. } | T::End { raw, .. } => len += raw.len(),
            }
            if quiet(&toks[k]) && !matches!(&toks[k], T::End { name: n, .. } if n == name) || len > 90 {
                return None;
            }
        }
        None
    };
    for (i, t) in toks.iter().enumerate() {
        let inline = inline_until.map(|j| i <= j).unwrap_or(false);
        if inline_until.map(|j| i > j).unwrap_or(false) {
            inline_until = None;
        }
        if let T::Text(s) = t {
            cx.text(s);
        }
        // The token before, skipping whitespace-only text (which is dropped or kept as one space).
        let before = (0..i).rev().find(|&j| !blank(&toks[j]) || cx.in_pre());
        let prev_quiet = before.map(|j| quiet(&toks[j])).unwrap_or(true) || cx.in_head();
        let prev_raw = i > 0 && matches!(toks[i - 1], T::Raw { .. });
        match t {
            T::Text(s) => {
                if cx.in_pre() {
                    out.push_str(s);
                    continue;
                }
                let next_quiet = i + 1 == toks.len() || quiet(&toks[i + 1]) || cx.in_head();
                let mut c = collapse(s);
                if prev_quiet {
                    c = c.trim_start_matches(' ').to_string();
                }
                if next_quiet {
                    c = c.trim_end_matches(' ').to_string();
                }
                if c.is_empty() {
                    continue;
                }
                if prev_quiet && !inline {
                    pad(&mut out, depth(&cx));
                }
                out.push_str(&c);
            }
            T::Comment(c) | T::Other(c) => {
                let next_quiet = i + 1 == toks.len() || quiet(&toks[i + 1]) || cx.in_head();
                if (prev_quiet || quiet(t)) && !cx.in_pre() {
                    pad(&mut out, depth(&cx));
                } else if !cx.in_pre() && toks.get(i.wrapping_sub(1)).map(|p| matches!(p, T::Text(x) if x.ends_with(is_ws))).unwrap_or(false) {
                    // keep the space that was there (already in the text)
                }
                let _ = next_quiet;
                out.push_str(c);
            }
            T::Start { name, attrs, self_close, raw } => {
                cx.implicit_close(name);
                if !cx.in_pre() && (prev_quiet || quiet(t)) && !inline {
                    pad(&mut out, depth(&cx));
                }
                out.push_str(&tag_text(raw_name(raw, false), attrs, *self_close));
                if inline_until.is_none() && quiet(t) && !*self_close && !VOID.contains(&name.as_str()) && !PRE.contains(&name.as_str()) && !cx.in_pre() && !cx.in_head() {
                    inline_until = inline_end(i, name);
                }
                cx.open(name);
                if *self_close {
                    cx.close(name);
                }
                last_attrs = attrs.clone();
            }
            T::End { name, raw } => {
                let was_pre = cx.in_pre();
                let start_line = if prev_raw { after_code } else { !was_pre && (prev_quiet || quiet(t)) };
                after_code = false;
                // Dedent: close first, then pad at the new depth.
                cx.close(name);
                if start_line && !(PRE.contains(&name.as_str())) && !inline {
                    pad(&mut out, depth(&cx));
                }
                out.push_str(&format!("</{}>", raw_name(raw, true)));
            }
            T::Raw { parent, text } => {
                let lv = depth(&cx);
                let code = if o.inline_code && !text.trim().is_empty() {
                    match parent.as_str() {
                        "script" if script_kind(&last_attrs) == "js" => js::format(text.trim(), indent, lv).ok(),
                        "style" => css::format(text.trim(), indent, lv).ok(),
                        _ => None,
                    }
                } else {
                    None
                };
                match code {
                    Some(c) => {
                        out.push('\n');
                        out.push_str(c.trim_end());
                        // The closing tag goes on its own line at the parent's level.
                        after_code = true;
                    }
                    None => out.push_str(text),
                }
            }
        }
    }
    let mut out = out.trim().to_string();
    out.push('\n');
    out
}
