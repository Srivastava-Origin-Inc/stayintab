//! CSS: a lexer (strings, url(), comments, words and punctuation), a whitespace minifier and a
//! formatter. Whitespace is removed only where CSS says it cannot matter for that context
//! (selector, declaration or at-rule prelude); tokens are never changed.

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum K {
    Word,
    Str,
    Url,
    Punct,
    Comment,
}

#[derive(Clone, Debug)]
pub struct Tok {
    pub k: K,
    pub s: usize,
    pub e: usize,
    pub ws: bool,
    pub nl: bool,
    pub nls: u32,
}

impl Tok {
    pub fn text<'a>(&self, src: &'a str) -> &'a str {
        &src[self.s..self.e]
    }
}

fn is_ws(c: char) -> bool {
    matches!(c, ' ' | '\t' | '\n' | '\r' | '\u{000C}')
}
const DELIMS: &str = "{}();:,>+~[]=\"'/*!^$|";

fn line_col(src: &str, at: usize) -> String {
    let before = &src[..at.min(src.len())];
    format!("line {}, column {}", before.matches('\n').count() + 1, before.rsplit('\n').next().map(|l| l.chars().count()).unwrap_or(0) + 1)
}

pub fn lex(src: &str) -> Result<Vec<Tok>, String> {
    let b = src;
    let mut i = 0;
    let mut out = vec![];
    let mut ws = false;
    let mut nls = 0u32;
    let chars = |i: usize| b[i..].chars().next();
    while i < b.len() {
        let c = chars(i).unwrap();
        if is_ws(c) {
            ws = true;
            if c == '\n' {
                nls += 1;
            }
            i += c.len_utf8();
            continue;
        }
        let s = i;
        let k;
        if b[i..].starts_with("/*") {
            match b[i + 2..].find("*/") {
                Some(j) => i += 2 + j + 2,
                None => return Err(format!("A /* comment is not closed ({}).", line_col(src, s))),
            }
            k = K::Comment;
        } else if c == '"' || c == '\'' {
            i += 1;
            loop {
                match chars(i) {
                    None => return Err(format!("A string is not closed ({}).", line_col(src, s))),
                    Some('\\') => {
                        i += 1;
                        if let Some(n) = chars(i) {
                            i += n.len_utf8();
                        }
                    }
                    Some('\n') => return Err(format!("A string is not closed before the end of the line ({}).", line_col(src, s))),
                    Some(q) if q == c => {
                        i += 1;
                        break;
                    }
                    Some(o) => i += o.len_utf8(),
                }
            }
            k = K::Str;
        } else if b.get(i..i + 4).map(|x| x.eq_ignore_ascii_case("url(")).unwrap_or(false) && {
            // url( followed by optional whitespace and not a quote: an unquoted URL token.
            let rest = b[i + 4..].trim_start_matches(is_ws);
            !rest.starts_with('"') && !rest.starts_with('\'')
        } && (out.last().map(|t: &Tok| t.k != K::Word || ws).unwrap_or(true))
        {
            match b[i + 4..].find(')') {
                Some(j) => i += 4 + j + 1,
                None => return Err(format!("A url( is not closed ({}).", line_col(src, s))),
            }
            k = K::Url;
        } else if DELIMS.contains(c) && !(c == '/' && false) {
            i += c.len_utf8();
            // Attribute operators: ~= |= ^= $= *= as one token.
            if matches!(c, '~' | '|' | '^' | '$' | '*') && chars(i) == Some('=') {
                i += 1;
            }
            k = K::Punct;
        } else {
            while let Some(c) = chars(i) {
                if c == '\\' {
                    i += 1;
                    if let Some(n) = chars(i) {
                        i += n.len_utf8();
                    }
                } else if is_ws(c) || DELIMS.contains(c) {
                    break;
                } else {
                    i += c.len_utf8();
                }
            }
            k = K::Word;
        }
        out.push(Tok { k, s, e: i, ws, nl: nls > 0, nls });
        ws = false;
        nls = 0;
    }
    Ok(out)
}

pub fn keep_comment(t: &str) -> bool {
    t.starts_with("/*!") || t.contains("@license") || t.contains("@preserve")
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Ctx {
    Selector,
    AtPrelude,
    Decl,
}

/// The context of every token: the segment it is in ends with `{` (selector or at-rule prelude)
/// or with `;` / `}` (a declaration, or a block-less at-rule).
pub fn contexts(toks: &[Tok], src: &str) -> Vec<(Ctx, usize)> {
    let n = toks.len();
    let mut ctx = vec![(Ctx::Decl, 0usize); n];
    let mut start = 0;
    let mut depth: i32 = 0; // ( and [
    let mut i = 0;
    let mut paren_at = vec![0usize; n];
    while i <= n {
        let end = i == n;
        let t = if end { "" } else { toks[i].text(src) };
        let is_p = !end && toks[i].k == K::Punct;
        if !end {
            paren_at[i] = depth.max(0) as usize;
            if is_p && (t == "(" || t == "[") {
                depth += 1;
            } else if is_p && (t == ")" || t == "]") {
                depth -= 1;
            }
        }
        let boundary = end || (is_p && depth <= 0 && matches!(t, "{" | "}" | ";"));
        if boundary {
            let first = (start..i).find(|&j| toks[j].k != K::Comment);
            let c = if !end && t == "{" {
                if first.map(|j| toks[j].text(src).starts_with('@')).unwrap_or(false) {
                    Ctx::AtPrelude
                } else {
                    Ctx::Selector
                }
            } else if first.map(|j| toks[j].text(src).starts_with('@')).unwrap_or(false) {
                Ctx::AtPrelude
            } else {
                Ctx::Decl
            };
            for j in start..i {
                ctx[j] = (c, paren_at[j]);
            }
            if !end {
                ctx[i] = (c, 0);
            }
            start = i + 1;
            if depth < 0 {
                depth = 0;
            }
        }
        i += 1;
    }
    ctx
}

/// Whether whitespace between a and b can be removed without changing the CSS.
fn optional(a: &str, ak: K, b: &str, bk: K, ctx: Ctx, depth: usize, in_custom: bool) -> bool {
    let ap = ak == K::Punct;
    let bp = bk == K::Punct;
    if (ap && matches!(a, "{" | "}" | ";" | ",")) || (bp && matches!(b, "{" | "}" | ";" | ",")) {
        return true;
    }
    if ap && a == "(" || bp && b == ")" {
        return true;
    }
    if ap && a == "[" || bp && b == "]" {
        return true;
    }
    if in_custom {
        return false;
    }
    match ctx {
        Ctx::Selector => {
            if (ap && matches!(a, ">" | "+" | "~")) || (bp && matches!(b, ">" | "+" | "~")) {
                return true;
            }
            if depth > 0 && ((ap && matches!(a, "=" | "~=" | "|=" | "^=" | "$=" | "*=")) || (bp && matches!(b, "=" | "~=" | "|=" | "^=" | "$=" | "*="))) {
                return true;
            }
            false
        }
        Ctx::AtPrelude => {
            if depth > 0 && ((ap && a == ":") || (bp && b == ":")) {
                return true;
            }
            false
        }
        Ctx::Decl => {
            if (ap && matches!(a, ":" | "!" | "/")) || (bp && matches!(b, ":" | "!" | "/")) {
                return true;
            }
            if (ap && a == "*") || (bp && b == "*") {
                return true;
            }
            false
        }
    }
}

/// Whether a and b, written together, still read as two tokens.
fn joinable(a: &str, ak: K, b: &str, bk: K) -> bool {
    if ak == K::Punct || bk == K::Punct || ak == K::Str || bk == K::Str || ak == K::Url {
        // Two punctuation marks can fuse: ~ = is not ~=, / * starts a comment.
        if ak == K::Punct && bk == K::Punct {
            let j = format!("{}{}", a, b);
            return lex(&j).map(|t| t.len() == 2).unwrap_or(false) && !j.contains("/*");
        }
        if a.ends_with('/') && b.starts_with('*') {
            return false;
        }
        if bk == K::Url {
            return ak != K::Word;
        }
        return true;
    }
    false
}

/// Tokens with comments dropped (except kept ones), each marked with whitespace/line flags of its gap.
struct Item {
    i: usize,
    ws: bool,
    nl: bool,
    nls: u32,
    /// A comment was dropped right here, with no whitespace around it.
    bare_comment: bool,
}

fn items(toks: &[Tok], src: &str, keep_all: bool) -> Vec<Item> {
    let mut out = vec![];
    let mut ws = false;
    let mut nl = false;
    let mut nls = 0;
    let mut bare = false;
    for (i, t) in toks.iter().enumerate() {
        ws |= t.ws;
        nl |= t.nl;
        nls += t.nls;
        if t.k == K::Comment && !keep_all && !keep_comment(t.text(src)) {
            if !t.ws {
                bare = true;
            }
            ws |= false;
            continue;
        }
        out.push(Item { i, ws, nl, nls, bare_comment: bare && !ws });
        ws = false;
        nl = false;
        nls = 0;
        bare = false;
    }
    out
}

fn custom_prop(toks: &[Tok], src: &str, ctx: &[(Ctx, usize)], i: usize) -> bool {
    // Inside the value of a --custom-property declaration.
    if ctx[i].0 != Ctx::Decl {
        return false;
    }
    let mut j = i;
    while j > 0 {
        j -= 1;
        let t = toks[j].text(src);
        if toks[j].k == K::Punct && matches!(t, ";" | "{" | "}") {
            break;
        }
        if toks[j].k == K::Word && t.starts_with("--") {
            return toks.get(j + 1).map(|n| n.text(src) == ":").unwrap_or(false) && j + 2 < i;
        }
    }
    false
}

pub fn minify(src: &str) -> Result<String, String> {
    let toks = lex(src)?;
    let ctx = contexts(&toks, src);
    let its = items(&toks, src, false);
    let mut out = String::with_capacity(src.len());
    let mut prev: Option<usize> = None;
    for (n, it) in its.iter().enumerate() {
        let t = &toks[it.i];
        let tx = t.text(src);
        // A ; right before } (or another ;) is not needed.
        if t.k == K::Punct && tx == ";" {
            let next = its.get(n + 1).map(|x| (&toks[x.i], toks[x.i].text(src)));
            if next.map(|(nt, s)| nt.k == K::Punct && (s == "}" || s == ";")).unwrap_or(true) && ctx[it.i].0 == Ctx::Decl {
                // keep the ; if the next item is a kept comment? harmless to drop either way
                continue;
            }
        }
        if let Some(p) = prev {
            let pt = &toks[p];
            let ptx = pt.text(src);
            let c = if t.k == K::Punct && tx == "{" { ctx[p] } else { ctx[it.i] };
            let custom = custom_prop(&toks, src, &ctx, it.i);
            if pt.k == K::Comment || t.k == K::Comment {
                if it.ws {
                    out.push(if it.nl { '\n' } else { ' ' });
                }
            } else if it.ws {
                if !optional(ptx, pt.k, tx, t.k, c.0, c.1, custom) {
                    out.push(' ');
                }
            } else if it.bare_comment && !joinable(ptx, pt.k, tx, t.k) {
                out.push_str("/**/");
            }
        }
        out.push_str(tx);
        prev = Some(it.i);
    }
    let out = out.trim().to_string();
    check(src, &out, false)?;
    Ok(out)
}

/// The output keeps every token (apart from dropped comments and unneeded semicolons) and
/// whitespace wherever it could matter.
pub fn check(src: &str, out: &str, all_comments: bool) -> Result<(), String> {
    let a = lex(src)?;
    let b = lex(out).map_err(|_| "The result could not be checked, so it is not shown.".to_string())?;
    let fail = || Err("The result could not be checked against your CSS, so it is not shown. Please report the file to us.".to_string());
    let ca = contexts(&a, src);
    // Significant tokens without optional semicolons.
    let sig = |v: &[Tok], s: &str| -> Vec<(K, String, bool, usize)> {
        let mut r: Vec<(K, String, bool, usize)> = vec![];
        let mut ws = false;
        for (i, t) in v.iter().enumerate() {
            ws |= t.ws;
            if t.k == K::Comment {
                ws = true;
                continue;
            }
            r.push((t.k, t.text(s).to_string(), ws, i));
            ws = false;
        }
        // drop ; before } or ; (or at the end)
        let mut out: Vec<(K, String, bool, usize)> = vec![];
        for j in 0..r.len() {
            if r[j].0 == K::Punct && r[j].1 == ";" {
                let nx = r.get(j + 1);
                if nx.map(|x| x.0 == K::Punct && (x.1 == "}" || x.1 == ";")).unwrap_or(true) {
                    continue;
                }
            }
            out.push(r[j].clone());
        }
        out
    };
    let sa = sig(&a, src);
    let sb = sig(&b, out);
    if sa.len() != sb.len() {
        return fail();
    }
    for j in 0..sa.len() {
        if sa[j].0 != sb[j].0 || sa[j].1 != sb[j].1 {
            return fail();
        }
        if j > 0 && sa[j].2 != sb[j].2 {
            let (pk, pt, _, _) = &sa[j - 1];
            let (k, t, _, i) = &sa[j];
            let c = if *k == K::Punct && t == "{" { ca[sa[j - 1].3] } else { ca[*i] };
            if !optional(pt, *pk, t, *k, c.0, c.1, custom_prop(&a, src, &ca, *i)) {
                return fail();
            }
        }
    }
    let com = |v: &[Tok], s: &str| v.iter().filter(|t| t.k == K::Comment && t.text(s) != "/**/").map(|t| t.text(s).to_string()).collect::<Vec<_>>();
    let ka = com(&a, src);
    let kb = com(&b, out);
    if all_comments {
        if ka != kb {
            return fail();
        }
    } else if ka.into_iter().filter(|c| keep_comment(c)).collect::<Vec<_>>() != kb {
        return fail();
    }
    Ok(())
}

/// Readable CSS: one declaration per line, selectors in a list one per line, nested blocks indented.
pub fn format(src: &str, indent: &str, base: usize) -> Result<String, String> {
    let toks = lex(src)?;
    let ctx = contexts(&toks, src);
    let its = items(&toks, src, true);
    let mut out = String::with_capacity(src.len() * 2);
    let mut level = 0usize;
    let pad = |out: &mut String, lv: usize| {
        out.push('\n');
        for _ in 0..(lv + base) {
            out.push_str(indent);
        }
    };
    let mut prev: Option<usize> = None;
    let mut line_start = true;
    let n = its.len();
    for (x, it) in its.iter().enumerate() {
        let t = &toks[it.i];
        let tx = t.text(src);
        let p = t.k == K::Punct;
        if p && tx == "}" {
            level = level.saturating_sub(1);
        }
        if let Some(pi) = prev {
            let pt = &toks[pi];
            let ptx = pt.text(src);
            let pp = pt.k == K::Punct;
            let c = ctx[it.i];
            let custom = custom_prop(&toks, src, &ctx, it.i);
            let newline = (pp && matches!(ptx, "{" | "}" | ";") && !(p && tx == "}" && pp && ptx == "{"))
                || (p && tx == "}" && !(pp && ptx == "{"))
                || (pt.k == K::Comment && it.nl)
                || (t.k == K::Comment && it.nl)
                || (pp && ptx == "," && c.0 == Ctx::Selector && c.1 == 0);
            if newline {
                // A blank line between top-level rules, and where the author left one.
                let blank = (pp && ptx == "}" && level == 0 && !(p && tx == "}")) || (it.nls >= 2 && !(p && tx == "}"));
                if blank {
                    out.push('\n');
                }
                pad(&mut out, level);
                line_start = true;
            } else {
                let space = if pt.k == K::Comment || t.k == K::Comment {
                    it.ws
                } else if p && tx == "{" {
                    true
                } else if p && matches!(tx, ";" | ",") {
                    false
                } else if pp && ptx == "," {
                    true
                } else if pp && ptx == ":" && c.0 == Ctx::Decl && !custom_value_ws_only(&toks, src, &ctx, it.i, it.ws) {
                    true
                } else if p && tx == ":" && (c.0 == Ctx::Decl || (c.0 == Ctx::AtPrelude && c.1 > 0)) {
                    false
                } else if pp && ptx == ":" && c.0 == Ctx::AtPrelude && c.1 > 0 {
                    true
                } else if it.ws {
                    // Keep a single space where there was whitespace, unless it is optional and tight
                    // around brackets.
                    !((pp && matches!(ptx, "(" | "[")) || (p && matches!(tx, ")" | "]")))
                } else if c.0 == Ctx::Selector && c.1 == 0 && ((p && matches!(tx, ">" | "+" | "~")) || (pp && matches!(ptx, ">" | "+" | "~"))) {
                    true
                } else {
                    false
                };
                if space {
                    out.push(' ');
                }
                let _ = custom;
                line_start = false;
            }
        } else {
            for _ in 0..base {
                out.push_str(indent);
            }
        }
        let _ = line_start;
        out.push_str(tx);
        if p && tx == "{" {
            level += 1;
        }
        // Add a ; after the last declaration of a block if it has none.
        if !(p && matches!(tx, ";" | "{" | "}")) && t.k != K::Comment && ctx[it.i].0 == Ctx::Decl {
            let next = (x + 1..n).map(|y| &toks[its[y].i]).find(|q| q.k != K::Comment);
            if next.map(|q| q.k == K::Punct && q.text(src) == "}").unwrap_or(false) && level > 0 {
                out.push(';');
            }
        }
        prev = Some(it.i);
    }
    let mut out = out.trim_start_matches('\n').trim_end().to_string();
    out.push('\n');
    check(src, &out, true)?;
    Ok(out)
}

fn custom_value_ws_only(_toks: &[Tok], _src: &str, _ctx: &[(Ctx, usize)], _i: usize, _ws: bool) -> bool {
    false
}
