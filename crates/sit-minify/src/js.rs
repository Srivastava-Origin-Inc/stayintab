//! JavaScript: a lexer that knows strings, template literals, regular expressions (told apart
//! from division by the token before), comments and numbers; a whitespace minifier; and a
//! formatter. Neither ever touches a token: they only change the whitespace between tokens, and
//! keep a line break wherever automatic semicolon insertion could depend on it. Every result is
//! checked against the input before it is returned.

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum K {
    Word,
    Private,
    Num,
    Str,
    Template,
    Regex,
    Punct,
    LineComment,
    BlockComment,
    Hashbang,
}

#[derive(Clone, Debug)]
pub struct Tok {
    pub k: K,
    pub s: usize,
    pub e: usize,
    /// Whitespace or a comment came before this token.
    pub ws: bool,
    /// A line break (in whitespace or inside a comment) came before this token.
    pub nl: bool,
    /// Line breaks before this token (for keeping blank lines when formatting).
    pub nls: u32,
    /// Whether a `/` here would start a regular expression (the lexer state before the token).
    pub re: bool,
}

impl Tok {
    pub fn text<'a>(&self, src: &'a str) -> &'a str {
        &src[self.s..self.e]
    }
    pub fn is_comment(&self) -> bool {
        matches!(self.k, K::LineComment | K::BlockComment)
    }
}

const PUNCT: [&str; 52] = [
    ">>>=", "...", "===", "!==", "**=", "<<=", ">>=", ">>>", "&&=", "||=", "??=", "=>", "==", "!=", "<=", ">=", "&&", "||", "??", "?.", "++", "--", "+=", "-=",
    "*=", "%=", "&=", "|=", "^=", "**", "<<", ">>", "{", "}", "(", ")", "[", "]", ";", ",", "<", ">", "+", "-", "*", "%", "&", "|", "^", "!", "~", "?",
];
const PUNCT2: [&str; 4] = [":", "=", ".", "@"];

fn is_lt(c: char) -> bool {
    matches!(c, '\n' | '\r' | '\u{2028}' | '\u{2029}')
}
fn is_ws(c: char) -> bool {
    matches!(c, ' ' | '\t' | '\u{000B}' | '\u{000C}' | '\u{00A0}' | '\u{FEFF}') || (c.is_whitespace() && !is_lt(c))
}
fn id_start(c: char) -> bool {
    c == '$' || c == '_' || c == '\\' || c.is_alphabetic()
}
fn id_part(c: char) -> bool {
    id_start(c) || c.is_alphanumeric() || c == '\u{200C}' || c == '\u{200D}'
}

/// Words after which a `/` starts a regular expression rather than a division.
const RE_AFTER_WORD: [&str; 15] = ["return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else", "yield", "await", "extends"];

pub fn regex_ok_after(k: K, t: &str) -> bool {
    match k {
        K::Word => RE_AFTER_WORD.contains(&t),
        K::Num | K::Str | K::Template | K::Regex | K::Private => false,
        K::Punct => !matches!(t, ")" | "]" | "++" | "--"),
        _ => true,
    }
}

struct Lexer<'a> {
    src: &'a str,
    pos: usize,
}

impl<'a> Lexer<'a> {
    fn peek(&self) -> Option<char> {
        self.src[self.pos..].chars().next()
    }
    fn peek_at(&self, n: usize) -> Option<char> {
        self.src[self.pos..].chars().nth(n)
    }
    fn bump(&mut self) -> Option<char> {
        let c = self.peek()?;
        self.pos += c.len_utf8();
        Some(c)
    }
    fn rest(&self) -> &str {
        &self.src[self.pos..]
    }
    fn line_col(&self, at: usize) -> String {
        let before = &self.src[..at.min(self.src.len())];
        let line = before.matches('\n').count() + 1;
        let col = before.rsplit('\n').next().map(|l| l.chars().count()).unwrap_or(0) + 1;
        format!("line {}, column {}", line, col)
    }

    fn string(&mut self, q: char) -> Result<(), String> {
        let start = self.pos;
        self.bump();
        loop {
            match self.bump() {
                None => return Err(format!("A string is not closed ({}).", self.line_col(start))),
                Some('\\') => {
                    self.bump();
                }
                Some(c) if c == q => return Ok(()),
                Some('\n') | Some('\r') => return Err(format!("A string is not closed before the end of the line ({}).", self.line_col(start))),
                _ => {}
            }
        }
    }

    fn template(&mut self) -> Result<(), String> {
        let start = self.pos;
        self.bump(); // `
        loop {
            match self.bump() {
                None => return Err(format!("A template literal is not closed ({}).", self.line_col(start))),
                Some('\\') => {
                    self.bump();
                }
                Some('`') => return Ok(()),
                Some('$') if self.peek() == Some('{') => {
                    self.bump();
                    // Code inside ${ }: lex it until the matching }.
                    let mut depth = 1usize;
                    let mut re = true;
                    loop {
                        self.skip_trivia()?;
                        if self.pos >= self.src.len() {
                            return Err(format!("A ${{…}} in a template literal is not closed ({}).", self.line_col(start)));
                        }
                        let (k, s, e) = self.token(re)?;
                        let t = &self.src[s..e];
                        if k == K::Punct && t == "{" {
                            depth += 1;
                        } else if k == K::Punct && t == "}" {
                            depth -= 1;
                            if depth == 0 {
                                break;
                            }
                        }
                        re = regex_ok_after(k, t);
                    }
                }
                _ => {}
            }
        }
    }

    fn regex(&mut self) -> Result<bool, String> {
        let save = self.pos;
        self.bump(); // /
        let mut class = false;
        loop {
            match self.bump() {
                None => break,
                Some(c) if is_lt(c) => break,
                Some('\\') => {
                    if let Some(c) = self.peek() {
                        if is_lt(c) {
                            break;
                        }
                    }
                    self.bump();
                }
                Some('[') => class = true,
                Some(']') => class = false,
                Some('/') if !class => {
                    while let Some(c) = self.peek() {
                        if id_part(c) {
                            self.bump();
                        } else {
                            break;
                        }
                    }
                    return Ok(true);
                }
                _ => {}
            }
        }
        self.pos = save;
        Ok(false)
    }

    fn number(&mut self) {
        let r = self.rest();
        let b = r.as_bytes();
        if b.len() > 1 && b[0] == b'0' && matches!(b[1], b'x' | b'X' | b'o' | b'O' | b'b' | b'B') {
            self.pos += 2;
            while let Some(c) = self.peek() {
                if c.is_ascii_hexdigit() || c == '_' {
                    self.bump();
                } else {
                    break;
                }
            }
        } else {
            let digits = |l: &mut Self| {
                while let Some(c) = l.peek() {
                    if c.is_ascii_digit() || c == '_' {
                        l.bump();
                    } else {
                        break;
                    }
                }
            };
            digits(self);
            if self.peek() == Some('.') {
                self.bump();
                digits(self);
            }
            if matches!(self.peek(), Some('e') | Some('E')) {
                let n1 = self.peek_at(1);
                let n2 = self.peek_at(2);
                if n1.map(|c| c.is_ascii_digit()).unwrap_or(false) || (matches!(n1, Some('+') | Some('-')) && n2.map(|c| c.is_ascii_digit()).unwrap_or(false)) {
                    self.bump();
                    self.bump();
                    digits(self);
                }
            }
        }
        if self.peek() == Some('n') {
            self.bump();
        }
        // Lenient: letters glued to a number stay part of it.
        while let Some(c) = self.peek() {
            if id_part(c) {
                self.bump();
            } else {
                break;
            }
        }
    }

    /// Skips whitespace; returns (whitespace seen, line breaks seen). Comments are tokens.
    fn skip_ws(&mut self) -> (bool, u32) {
        let mut ws = false;
        let mut nls = 0;
        while let Some(c) = self.peek() {
            if is_lt(c) {
                if c == '\r' && self.peek_at(1) == Some('\n') {
                    self.bump();
                }
                nls += 1;
                ws = true;
                self.bump();
            } else if is_ws(c) {
                ws = true;
                self.bump();
            } else {
                break;
            }
        }
        (ws, nls)
    }

    /// Skips whitespace and comments (used only inside template ${ }).
    fn skip_trivia(&mut self) -> Result<(), String> {
        loop {
            self.skip_ws();
            if self.rest().starts_with("//") {
                while let Some(c) = self.peek() {
                    if is_lt(c) {
                        break;
                    }
                    self.bump();
                }
            } else if self.rest().starts_with("/*") {
                let start = self.pos;
                match self.rest()[2..].find("*/") {
                    Some(i) => self.pos += 2 + i + 2,
                    None => return Err(format!("A /* comment is not closed ({}).", self.line_col(start))),
                }
            } else {
                return Ok(());
            }
        }
    }

    /// One token at the current position (no leading whitespace).
    fn token(&mut self, re: bool) -> Result<(K, usize, usize), String> {
        let s = self.pos;
        let c = self.peek().unwrap();
        let r = self.rest();
        let k = if s == 0 && r.starts_with("#!") {
            while let Some(c) = self.peek() {
                if is_lt(c) {
                    break;
                }
                self.bump();
            }
            K::Hashbang
        } else if r.starts_with("//") {
            while let Some(c) = self.peek() {
                if is_lt(c) {
                    break;
                }
                self.bump();
            }
            K::LineComment
        } else if r.starts_with("/*") {
            match r[2..].find("*/") {
                Some(i) => self.pos += 2 + i + 2,
                None => return Err(format!("A /* comment is not closed ({}).", self.line_col(s))),
            }
            K::BlockComment
        } else if c == '"' || c == '\'' {
            self.string(c)?;
            K::Str
        } else if c == '`' {
            self.template()?;
            K::Template
        } else if c.is_ascii_digit() || (c == '.' && self.peek_at(1).map(|d| d.is_ascii_digit()).unwrap_or(false)) {
            self.number();
            K::Num
        } else if id_start(c) {
            while let Some(c) = self.peek() {
                if c == '\\' {
                    // \u escape inside an identifier
                    self.bump();
                    self.bump();
                } else if id_part(c) {
                    self.bump();
                } else {
                    break;
                }
            }
            K::Word
        } else if c == '#' && self.peek_at(1).map(id_start).unwrap_or(false) {
            self.bump();
            while let Some(c) = self.peek() {
                if id_part(c) {
                    self.bump();
                } else {
                    break;
                }
            }
            K::Private
        } else if c == '/' {
            if re && self.regex()? {
                K::Regex
            } else {
                self.bump();
                if self.peek() == Some('=') {
                    self.bump();
                }
                K::Punct
            }
        } else {
            let mut found = None;
            for p in PUNCT.iter().chain(PUNCT2.iter()) {
                if r.starts_with(p) {
                    // `?.` followed by a digit is `?` and a number (a ? .5 : 0).
                    if *p == "?." && r[2..].chars().next().map(|d| d.is_ascii_digit()).unwrap_or(false) {
                        continue;
                    }
                    found = Some(p.len());
                    break;
                }
            }
            match found {
                Some(n) => self.pos += n,
                None => {
                    self.bump();
                }
            }
            K::Punct
        };
        Ok((k, s, self.pos))
    }
}

/// All tokens, comments included.
pub fn lex(src: &str) -> Result<Vec<Tok>, String> {
    lex_from(src, true)
}

pub fn lex_from(src: &str, re_start: bool) -> Result<Vec<Tok>, String> {
    let mut l = Lexer { src, pos: 0 };
    let mut out = vec![];
    let mut re = re_start;
    // For each open "(": does it start the condition of if, while, for or with? After the
    // matching ")" a statement begins, so a "/" there starts a regular expression, not a division:
    // `if (ok) / +/.test(s)`.
    let mut parens: Vec<bool> = vec![];
    let mut last: Option<(K, &str)> = None;
    let (mut ws, mut nls) = l.skip_ws();
    while l.pos < src.len() {
        let (k, s, e) = l.token(re)?;
        let t = &src[s..e];
        let comment = matches!(k, K::LineComment | K::BlockComment);
        out.push(Tok { k, s, e, ws, nl: nls > 0, nls, re });
        if !comment {
            re = regex_ok_after(k, t);
            if k == K::Punct && t == "(" {
                parens.push(matches!(last, Some((K::Word, w)) if matches!(w, "if" | "while" | "for" | "with")));
            } else if k == K::Punct && t == ")" && parens.pop().unwrap_or(false) {
                re = true;
            }
            last = Some((k, t));
        }
        let (w, n) = l.skip_ws();
        ws = w;
        nls = n;
        if comment && k == K::BlockComment && t.chars().any(is_lt) {
            // A multi-line comment counts as a line break for the next token.
            nls = nls.max(1);
            ws = true;
        }
    }
    Ok(out)
}

/// Comments worth keeping in minified code: licences and /*! … */ banners.
pub fn keep_comment(t: &str) -> bool {
    t.starts_with("/*!") || t.starts_with("//!") || t.contains("@license") || t.contains("@preserve") || t.contains("@cc_on")
}

/// Significant tokens, with each one's whitespace/line-break flags covering any comments before it.
pub struct Sig {
    pub k: K,
    pub s: usize,
    pub e: usize,
    pub ws: bool,
    pub nl: bool,
    pub nls: u32,
    pub re: bool,
    /// Comments in the gap before this token (indexes into the token list).
    pub comments: Vec<usize>,
}

pub fn significant(toks: &[Tok]) -> Vec<Sig> {
    let mut out: Vec<Sig> = vec![];
    let mut pend_ws = false;
    let mut pend_nl = false;
    let mut pend_nls = 0;
    let mut comments = vec![];
    for (i, t) in toks.iter().enumerate() {
        pend_ws |= t.ws;
        pend_nl |= t.nl;
        pend_nls += t.nls;
        if t.is_comment() {
            pend_ws = true;
            if t.k == K::LineComment {
                // A line comment always ends at a line break (or the end of the file).
                pend_nl = true;
            }
            comments.push(i);
            continue;
        }
        out.push(Sig { k: t.k, s: t.s, e: t.e, ws: pend_ws, nl: pend_nl, nls: pend_nls, re: t.re, comments: std::mem::take(&mut comments) });
        pend_ws = false;
        pend_nl = false;
        pend_nls = 0;
    }
    if !comments.is_empty() {
        // Trailing comments: a sentinel with no text.
        let end = toks.last().map(|t| t.e).unwrap_or(0);
        out.push(Sig { k: K::Punct, s: end, e: end, ws: pend_ws, nl: pend_nl, nls: pend_nls, re: true, comments });
    }
    out
}

fn ends_stmt(k: K, t: &str) -> bool {
    match k {
        K::Word | K::Private | K::Num | K::Str | K::Template | K::Regex => true,
        K::Punct => matches!(t, ")" | "]" | "}" | "++" | "--"),
        _ => false,
    }
}
fn starts_stmt(k: K, t: &str) -> bool {
    match k {
        K::Word | K::Private | K::Num | K::Str | K::Template | K::Regex | K::Hashbang => true,
        K::Punct => matches!(t, "(" | "[" | "{" | "+" | "-" | "++" | "--" | "!" | "~" | "@" | "#" | "<" | "/" | "/="),
        _ => false,
    }
}
const RESTRICTED: [&str; 7] = ["return", "throw", "break", "continue", "yield", "async", "await"];

/// Whether a line break between two tokens can change how the code is read (automatic semicolon
/// insertion, or a restricted production such as `return` / postfix `++`). Over-cautious on purpose.
pub fn newline_matters(a: (K, &str), b: (K, &str)) -> bool {
    if a.0 == K::Hashbang {
        return true;
    }
    (ends_stmt(a.0, a.1) && starts_stmt(b.0, b.1)) || (a.0 == K::Word && RESTRICTED.contains(&a.1)) || matches!(b.1, "++" | "--" | "=>") && b.0 == K::Punct
}

const RESTRICTED_ADD: [&str; 11] = ["return", "throw", "break", "continue", "yield", "async", "await", "get", "set", "static", "let"];

/// Whether adding a line break between two tokens that were on one line could change the code.
/// Automatic semicolon insertion only happens where the next token would otherwise be an error,
/// so a new line break matters only in the restricted productions (after `return` and the like,
/// before postfix `++`/`--` and before `=>`).
pub fn nl_add_matters(a: (K, &str), b: (K, &str)) -> bool {
    a.0 == K::Hashbang || (a.0 == K::Word && RESTRICTED_ADD.contains(&a.1)) || (b.0 == K::Punct && matches!(b.1, "++" | "--" | "=>"))
}

/// Whether two tokens can be written with nothing between them and still read as the same two.
pub fn joinable(a: &str, b: &str, re_before_a: bool) -> bool {
    if a.is_empty() || b.is_empty() {
        return true;
    }
    // Never create <!-- or --> (HTML-like comments in scripts), nor </script.
    if (a.ends_with('<') && b.starts_with('!')) || (a.ends_with('-') && b.starts_with('>')) || (a.ends_with('<') && b.starts_with('/')) {
        return false;
    }
    let joined = format!("{}{}", a, b);
    match lex_from(&joined, re_before_a) {
        Ok(t) => t.len() == 2 && t[0].text(&joined) == a && t[1].text(&joined) == b && !t[1].ws,
        Err(_) => false,
    }
}

fn word_like(k: K) -> bool {
    matches!(k, K::Word | K::Private | K::Num)
}

/// Whitespace minification.
pub fn minify(src: &str) -> Result<String, String> {
    let toks = lex(src)?;
    let sig = significant(&toks);
    let mut out = String::with_capacity(src.len());
    let mut prev: Option<(K, &str, bool)> = None;
    for g in &sig {
        let t = &src[g.s..g.e];
        let kept: Vec<&Tok> = g.comments.iter().map(|&i| &toks[i]).filter(|c| keep_comment(c.text(src))).collect();
        if !kept.is_empty() {
            // Licence comments stay where they were, with their line breaks.
            let mut first = true;
            for c in &kept {
                if prev.is_some() || !first {
                    out.push_str(if c.nl { "\n" } else if c.ws { " " } else { "" });
                }
                out.push_str(c.text(src));
                if c.k == K::LineComment {
                    out.push('\n');
                }
                first = false;
            }
            if !t.is_empty() && !out.ends_with('\n') {
                // Keep a line break after the comment if there was one (it may matter); otherwise a space.
                let after_nl = g.nl && !kept.iter().any(|c| c.k == K::LineComment);
                out.push_str(if after_nl { "\n" } else { " " });
            }
            out.push_str(t);
            prev = Some((g.k, t, g.re));
            continue;
        }
        if t.is_empty() {
            continue;
        }
        if let Some((pk, pt, pre)) = prev {
            if g.nl && newline_matters((pk, pt), (g.k, t)) {
                out.push('\n');
            } else if (g.ws || !g.comments.is_empty()) && !joinable(pt, t, pre) {
                out.push(' ');
            } else if g.ws && word_like(pk) && word_like(g.k) {
                out.push(' ');
            }
        }
        out.push_str(t);
        prev = Some((g.k, t, g.re));
    }
    check(src, &out, false)?;
    Ok(out)
}

/// The output has exactly the input's tokens (comments optional for the minifier), and a line
/// break wherever one could matter, exactly as in the input.
pub fn check(src: &str, out: &str, all_comments: bool) -> Result<(), String> {
    let a = lex(src)?;
    let b = lex(out).map_err(|e| format!("Internal check failed ({}). Nothing was changed.", e))?;
    let sa = significant(&a);
    let sb = significant(&b);
    let fail = || Err("The result could not be checked against your code, so it is not shown. Please report the file to us.".to_string());
    let real = |v: &[Sig], s: &str| v.iter().filter(|g| g.e > g.s).map(|g| (g.k, s[g.s..g.e].to_string(), g.nl)).collect::<Vec<_>>();
    let ra = real(&sa, src);
    let rb = real(&sb, out);
    if ra.len() != rb.len() {
        return fail();
    }
    for i in 0..ra.len() {
        if ra[i].0 != rb[i].0 || ra[i].1 != rb[i].1 {
            return fail();
        }
        if i > 0 {
            let (pa, cu) = ((ra[i - 1].0, ra[i - 1].1.as_str()), (ra[i].0, ra[i].1.as_str()));
            if (ra[i].2 && !rb[i].2 && newline_matters(pa, cu)) || (!ra[i].2 && rb[i].2 && nl_add_matters(pa, cu)) {
                return fail();
            }
        }
    }
    let comments = |v: &[Tok], s: &str| v.iter().filter(|t| t.is_comment()).map(|t| t.text(s).to_string()).collect::<Vec<_>>();
    let ca = comments(&a, src);
    let cb = comments(&b, out);
    if all_comments {
        if ca != cb {
            return fail();
        }
    } else {
        let keep: Vec<String> = ca.into_iter().filter(|c| keep_comment(c)).collect();
        if keep != cb {
            return fail();
        }
    }
    Ok(())
}

// ---------- Formatter ----------

const BIN_WORDS: [&str; 3] = ["instanceof", "in", "of"];
const KW_PAREN: [&str; 14] = ["if", "for", "while", "switch", "catch", "with", "return", "typeof", "void", "delete", "await", "yield", "function", "async"];

fn expr_end(k: K, t: &str) -> bool {
    match k {
        K::Word => !matches!(
            t,
            "return" | "typeof" | "instanceof" | "in" | "of" | "new" | "delete" | "void" | "throw" | "case" | "do" | "else" | "yield" | "await" | "extends" | "if" | "while" | "for" | "switch" | "catch" | "with" | "var" | "let" | "const" | "export" | "import" | "default"
        ),
        K::Private | K::Num | K::Str | K::Template | K::Regex => true,
        K::Punct => matches!(t, ")" | "]" | "}"),
        _ => false,
    }
}

fn is_binary_punct(t: &str) -> bool {
    matches!(
        t,
        "=" | "==" | "===" | "!=" | "!==" | "<" | ">" | "<=" | ">=" | "+" | "-" | "*" | "/" | "%" | "**" | "&" | "|" | "^" | "<<" | ">>" | ">>>" | "&&" | "||" | "??" | "+=" | "-=" | "*=" | "/=" | "%=" | "**=" | "<<=" | ">>=" | ">>>=" | "&=" | "|=" | "^=" | "&&=" | "||=" | "??=" | "=>"
    )
}

#[derive(Clone, Copy, PartialEq)]
enum Sep {
    None,
    Space,
    Line,
}

/// Format with `indent` per level and `base` levels added to every line (for <script> in HTML).
pub fn format(src: &str, indent: &str, base: usize) -> Result<String, String> {
    let toks = lex(src)?;
    // Items: every token, comments included, in order.
    let n = toks.len();
    // Matching braces, for keeping short { a, b } on one line.
    let mut matching = vec![usize::MAX; n];
    {
        let mut st = vec![];
        for (i, t) in toks.iter().enumerate() {
            if t.k == K::Punct {
                match t.text(src) {
                    "{" => st.push(i),
                    "}" => {
                        if let Some(o) = st.pop() {
                            matching[o] = i;
                            matching[i] = o;
                        }
                    }
                    _ => {}
                }
            }
        }
    }
    let inline_brace = |i: usize| -> bool {
        // Only object literals and destructuring stay on one line; blocks always open.
        let before = (0..i).rev().find(|&q| !toks[q].is_comment()).map(|q| (toks[q].k, toks[q].text(src)));
        let object_like = match before {
            Some((K::Punct, p)) => matches!(p, "=" | "(" | "," | ":" | "[" | "?" | "||" | "&&" | "??" | "..."),
            Some((K::Word, w)) => matches!(w, "return" | "const" | "let" | "var" | "import" | "export" | "yield" | "await"),
            _ => false,
        };
        if !object_like {
            return false;
        }
        let j = matching[i];
        if j == usize::MAX || j <= i + 1 {
            return j == i + 1;
        }
        let mut len = 0;
        for t in &toks[i + 1..j] {
            let tx = t.text(src);
            if t.is_comment() || t.nl || matches!(tx, ";" | "{") || t.k == K::Template && tx.contains('\n') {
                return false;
            }
            len += tx.len() + 1;
        }
        len <= 50
    };

    let mut out = String::with_capacity(src.len() * 2);
    let mut level: usize = 0;
    // Per brace: (was inline, is a do-block, has open case)
    let mut braces: Vec<(bool, bool, bool)> = vec![];
    let mut parens: Vec<bool> = vec![]; // true for a `for (` header
    let mut ternary: Vec<usize> = vec![]; // paren depth at each pending `?`
    let mut prev: Option<usize> = None; // index of previous emitted token
    let mut prev_sig: Option<usize> = None;
    let mut prev_unary = false;
    let mut prev_ends = false; // the previous token ends an expression (postfix ++ included)
    let mut case_label = false; // between `case`/`default` and its `:`
    let mut last_kw_for = false;
    let mut last_closed_do = false;
    let mut last_closed_inline = false;
    let mut case_label_closed = false;

    let pad = |out: &mut String, lv: usize| {
        out.push('\n');
        for _ in 0..(lv + base) {
            out.push_str(indent);
        }
    };

    for i in 0..n {
        let t = &toks[i];
        let tx = t.text(src);
        let k = t.k;
        let comment = t.is_comment();
        // Level for a line starting with this token.
        let mut line_level = level;
        let case_open = braces.last().map(|b| b.2).unwrap_or(false);
        if k == K::Punct && tx == "}" && !braces.last().map(|b| b.0).unwrap_or(false) {
            line_level = level.saturating_sub(if case_open { 2 } else { 1 });
        } else if case_open && k == K::Word && (tx == "case" || tx == "default") && !case_label {
            // `default` as an export or object key is rare inside a switch; accept the risk of indent only.
            line_level = level.saturating_sub(1);
        }

        let mut sep: Sep;
        if let Some(p) = prev {
            let pt = &toks[p];
            let ptx = pt.text(src);
            let pk = pt.k;
            if comment {
                sep = if t.nl { Sep::Line } else { Sep::Space };
            } else if pt.is_comment() {
                sep = if pk == K::LineComment || t.nl { Sep::Line } else { Sep::Space };
            } else if pk == K::Hashbang {
                sep = Sep::Line;
            } else {
                let (pinline, pdo, _) = braces.last().copied().unwrap_or((false, false, false));
                let _ = pdo;
                sep = if k == K::Punct && tx == "}" {
                    if ptx == "{" && pk == K::Punct {
                        Sep::None
                    } else if pinline {
                        Sep::Space
                    } else {
                        Sep::Line
                    }
                } else if pk == K::Punct && ptx == "{" {
                    // the brace just opened
                    if braces.last().map(|b| b.0).unwrap_or(false) {
                        Sep::Space
                    } else {
                        Sep::Line
                    }
                } else if pk == K::Punct && ptx == "}" {
                    let closed_do = last_closed_do;
                    if matches!(tx, ")" | "]" | "," | ";" | "." | "?." | "(" | ":") && k == K::Punct {
                        Sep::None
                    } else if k == K::Word && (matches!(tx, "else" | "catch" | "finally") || (tx == "while" && closed_do)) {
                        Sep::Space
                    } else if k == K::Punct && (is_binary_punct(tx) || tx == "?") || (k == K::Word && BIN_WORDS.contains(&tx)) {
                        Sep::Space
                    } else if k == K::Template {
                        Sep::None
                    } else if last_closed_inline || !parens.is_empty() {
                        Sep::Space
                    } else {
                        Sep::Line
                    }
                } else if pk == K::Punct && ptx == ";" {
                    if parens.last().copied().unwrap_or(false) {
                        if k == K::Punct && matches!(tx, ";" | ")") {
                            Sep::None
                        } else {
                            Sep::Space
                        }
                    } else if !parens.is_empty() {
                        Sep::Space
                    } else {
                        Sep::Line
                    }
                } else if k == K::Punct && matches!(tx, ";" | ",") {
                    Sep::None
                } else if k == K::Punct && tx == "{" {
                    if pk == K::Punct && matches!(ptx, "(" | "[") {
                        Sep::None
                    } else {
                        Sep::Space
                    }
                } else if pk == K::Punct && ptx == "," {
                    Sep::Space
                } else if (pk == K::Punct && matches!(ptx, "(" | "[" | "." | "?." | "..." | "!" | "~" | "@")) || (k == K::Punct && matches!(tx, ")" | "]" | "." | "?.")) {
                    Sep::None
                } else if pk == K::Punct && matches!(ptx, "+" | "-" | "++" | "--") && prev_unary {
                    Sep::None
                } else if k == K::Punct && matches!(tx, "++" | "--") && prev_ends && !t.nl {
                    Sep::None
                } else if k == K::Punct && tx == "(" {
                    if pk == K::Word && KW_PAREN.contains(&ptx) {
                        Sep::Space
                    } else if pk == K::Word && !expr_end(pk, ptx) {
                        Sep::Space
                    } else if expr_end(pk, ptx) || pk == K::Template {
                        Sep::None
                    } else {
                        Sep::Space
                    }
                } else if k == K::Punct && tx == "[" {
                    if expr_end(pk, ptx) {
                        Sep::None
                    } else {
                        Sep::Space
                    }
                } else if k == K::Template && (expr_end(pk, ptx) && pk != K::Str) {
                    // tagged template: tag`…`
                    Sep::None
                } else if k == K::Punct && tx == ":" {
                    if ternary.last().map(|&d| d == parens.len()).unwrap_or(false) {
                        Sep::Space
                    } else {
                        Sep::None
                    }
                } else if pk == K::Punct && ptx == ":" {
                    if case_label_closed {
                        Sep::Line
                    } else {
                        Sep::Space
                    }
                } else if (k == K::Punct && (is_binary_punct(tx) || tx == "?")) || (pk == K::Punct && (is_binary_punct(ptx) || ptx == "?")) {
                    Sep::Space
                } else if k == K::Punct || pk == K::Punct {
                    // remaining punctuation (e.g. unary ! after a word: return !x)
                    if pk == K::Word || k == K::Word || pk == K::Num || k == K::Num {
                        Sep::Space
                    } else {
                        Sep::None
                    }
                } else {
                    Sep::Space
                };
            }
            // Never change a line break that could matter.
            if !comment && !pt.is_comment() {
                let ps = prev_sig.unwrap();
                let pst = &toks[ps];
                let had = sig_nl(&toks, ps, i);
                let pair = ((pst.k, pst.text(src)), (k, tx));
                if had && sep != Sep::Line && newline_matters(pair.0, pair.1) {
                    sep = Sep::Line;
                } else if !had && sep == Sep::Line && nl_add_matters(pair.0, pair.1) {
                    sep = Sep::Space;
                }
            } else if !comment && pt.is_comment() {
                // After a comment: a line comment forces a line; otherwise keep the original line-ness
                // when it matters for the tokens around the comment.
                if let Some(ps) = prev_sig {
                    let pst = &toks[ps];
                    let had = sig_nl(&toks, ps, i);
                    if !had && sep == Sep::Line && pk != K::LineComment && nl_add_matters((pst.k, pst.text(src)), (k, tx)) {
                        sep = Sep::Space;
                    }
                }
            } else if comment && t.k == K::BlockComment && !t.nl {
                sep = Sep::Space;
            }
            if comment && sep == Sep::Line {
                // A comment starting a line: does it break a line that matters? Only if the code
                // around had no line break; then keep it on the same line.
                if let Some(ps) = prev_sig {
                    if let Some(nx) = (i..n).find(|&j| !toks[j].is_comment()) {
                        let pst = &toks[ps];
                        if nl_add_matters((pst.k, pst.text(src)), (toks[nx].k, toks[nx].text(src))) && !sig_nl(&toks, ps, nx) && t.k == K::BlockComment {
                            sep = Sep::Space;
                        }
                    }
                }
            }
            match sep {
                Sep::Line => {
                    if t.nls >= 2 || (comment && t.nls >= 2) {
                        out.push('\n');
                    }
                    pad(&mut out, line_level);
                }
                Sep::Space => out.push(' '),
                Sep::None => {
                    if !comment && !pt.is_comment() && !joinable(ptx, tx, pt.re) {
                        out.push(' ');
                    }
                }
            }
        } else {
            for _ in 0..base {
                out.push_str(indent);
            }
        }
        out.push_str(tx);

        // Update state after emitting.
        let mut closed_do = false;
        let mut closed_inline = false;
        if !comment {
            if k == K::Punct {
                match tx {
                    "{" => {
                        let inl = inline_brace(i);
                        let is_do = prev_sig.map(|q| toks[q].text(src) == "do").unwrap_or(false);
                        braces.push((inl, is_do, false));
                        if !inl {
                            level += 1;
                        }
                    }
                    "}" => {
                        if let Some((inl, d, case)) = braces.pop() {
                            if !inl {
                                level = level.saturating_sub(1);
                            }
                            if case {
                                level = level.saturating_sub(1);
                            }
                            closed_do = d;
                            closed_inline = inl;
                        }
                    }
                    "(" => parens.push(last_kw_for),
                    ")" => {
                        parens.pop();
                    }
                    "?" => ternary.push(parens.len()),
                    ":" => {
                        if ternary.last().map(|&d| d == parens.len()).unwrap_or(false) {
                            ternary.pop();
                        }
                    }
                    _ => {}
                }
            }
            // `case x:` opens an indented block inside the switch.
            case_label_closed = false;
            if k == K::Word && (tx == "case" || tx == "default") && braces.last().is_some() && !case_label {
                let next_sig = (i + 1..n).find(|&j| !toks[j].is_comment());
                let looks_label = tx == "case" || next_sig.map(|j| toks[j].text(src) == ":").unwrap_or(false);
                if looks_label {
                    case_label = true;
                    if let Some(b) = braces.last_mut() {
                        if b.2 {
                            level = level.saturating_sub(1);
                        }
                        b.2 = false;
                    }
                }
            } else if case_label && k == K::Punct && tx == ":" && ternary.last().map(|&d| d != parens.len()).unwrap_or(true) {
                case_label = false;
                case_label_closed = true;
                if let Some(b) = braces.last_mut() {
                    b.2 = true;
                }
                level += 1;
            }
            // `a\n++b` is `a; ++b`: after a line break ++ and -- are always prefix.
            let incdec = k == K::Punct && matches!(tx, "++" | "--");
            let postfix = incdec && prev_ends && !t.nl;
            prev_unary = k == K::Punct && matches!(tx, "+" | "-" | "++" | "--" | "!" | "~") && !postfix && !(prev_ends && !incdec);
            prev_ends = if incdec { postfix } else { expr_end(k, tx) };
            let was_for = last_kw_for;
            last_kw_for = k == K::Word && (tx == "for" || (tx == "await" && was_for));
            prev_sig = Some(i);
            last_closed_do = closed_do;
            last_closed_inline = closed_inline;
        }
        prev = Some(i);
    }
    out.push('\n');
    let out = out.trim_start_matches('\n').to_string();
    check(src, &out, true)?;
    Ok(out)
}

/// Whether there was a line break between token `a` and token `b` (comments in between included).
fn sig_nl(toks: &[Tok], a: usize, b: usize) -> bool {
    // The lexer marks a token after a line comment or a multi-line comment as following a line break.
    toks[a + 1..=b].iter().any(|t| t.nl)
}
