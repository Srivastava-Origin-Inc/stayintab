//! JSON format, minify and validate.
//!
//! A formatter must not change the data, so this does not parse into a value tree and print it
//! back (that drops duplicate keys, rewrites numbers such as `0.1000` and rejects valid ones
//! such as `1e400`). It checks the text against the JSON grammar (RFC 8259) and re-emits every
//! token exactly as written; only whitespace changes. Duplicate keys are kept and reported.
//!
//! Every exported function returns a JSON envelope string:
//! `{"ok":true,"output":"...","duplicates":[...]}` or
//! `{"ok":false,"error":"...","line":3,"column":14}`.
//! Columns count UTF-16 code units from 1, as JavaScript strings do, so the page can select the
//! exact character.

use serde_json::{json, Value};
use std::collections::HashSet;
use wasm_bindgen::prelude::*;

struct Error {
    msg: String,
    line: usize,
    column: usize,
}

/// A key that appears more than once in the same object.
struct Duplicate {
    key: String,
    path: String,
    line: usize,
}

/// One step of a JSONPath: an object key or an array index. Kept apart so a key that looks like
/// an index ("[0]") is not printed as one.
enum Seg {
    Key(String),
    Index(usize),
}

#[derive(Clone, Copy)]
enum Style {
    /// Pretty-print with this indent string.
    Pretty(&'static str),
    Minify,
}

struct Parser<'a> {
    src: &'a str,
    bytes: &'a [u8],
    pos: usize,
    line: usize,
    /// UTF-16 units already consumed on the current line.
    col: usize,
    out: String,
    style: Style,
    dups: Vec<Duplicate>,
    path: Vec<Seg>,
    kind: &'static str,
    size: usize,
    max_depth: usize,
}

const MAX_DEPTH: usize = 512;

impl<'a> Parser<'a> {
    fn new(src: &'a str, style: Style) -> Self {
        // A byte order mark at the start of a file is not part of the JSON text.
        let src = src.strip_prefix('\u{feff}').unwrap_or(src);
        Parser {
            src,
            bytes: src.as_bytes(),
            pos: 0,
            line: 1,
            col: 0,
            out: String::with_capacity(src.len() + src.len() / 4),
            style,
            dups: Vec::new(),
            path: Vec::new(),
            kind: "",
            size: 0,
            max_depth: 0,
        }
    }

    /// Error at the character about to be read (or just past the end).
    fn err<T>(&self, msg: &str) -> Result<T, Error> {
        Err(Error { msg: msg.to_string(), line: self.line, column: self.col + 1 })
    }

    fn peek(&self) -> Option<u8> {
        self.bytes.get(self.pos).copied()
    }

    /// Advance past one character, keeping line and column.
    fn bump(&mut self) {
        let ch = self.src[self.pos..].chars().next().expect("bump at end");
        self.pos += ch.len_utf8();
        if ch == '\n' {
            self.line += 1;
            self.col = 0;
        } else {
            self.col += ch.len_utf16();
        }
    }

    fn skip_ws(&mut self) {
        while let Some(b' ' | b'\t' | b'\n' | b'\r') = self.peek() {
            self.bump();
        }
    }

    fn newline(&mut self, depth: usize) {
        if let Style::Pretty(ind) = self.style {
            self.out.push('\n');
            for _ in 0..depth {
                self.out.push_str(ind);
            }
        }
    }

    fn document(&mut self) -> Result<(), Error> {
        self.skip_ws();
        if self.peek().is_none() {
            return self.err("EOF while parsing a value");
        }
        self.kind = match self.peek() {
            Some(b'{') => "object",
            Some(b'[') => "array",
            Some(b'"') => "string",
            Some(b't' | b'f') => "boolean",
            Some(b'n') => "null",
            _ => "number",
        };
        self.value(0)?;
        self.skip_ws();
        if self.peek().is_some() {
            return self.err("trailing characters");
        }
        Ok(())
    }

    fn value(&mut self, depth: usize) -> Result<(), Error> {
        match self.peek() {
            None => self.err("EOF while parsing a value"),
            Some(b'{') => self.object(depth),
            Some(b'[') => self.array(depth),
            Some(b'"') => {
                self.string()?;
                Ok(())
            }
            Some(b't') => self.literal("true"),
            Some(b'f') => self.literal("false"),
            Some(b'n') => self.literal("null"),
            Some(b'-' | b'0'..=b'9') => self.number(),
            Some(_) => self.err("expected value"),
        }
    }

    fn literal(&mut self, word: &str) -> Result<(), Error> {
        for expected in word.bytes() {
            match self.peek() {
                None => return self.err("EOF while parsing a value"),
                Some(b) if b == expected => self.bump(),
                Some(_) => return self.err("expected value"),
            }
        }
        self.out.push_str(word);
        Ok(())
    }

    /// Four hex digits after \\u.
    fn hex4(&mut self) -> Result<u32, Error> {
        let mut v: u32 = 0;
        for _ in 0..4 {
            match self.peek() {
                None => return self.err("EOF while parsing a string"),
                Some(h) if h.is_ascii_hexdigit() => {
                    v = v * 16 + (h as char).to_digit(16).unwrap();
                    self.bump();
                }
                Some(_) => return self.err("invalid escape: \\u needs four hex digits"),
            }
        }
        Ok(v)
    }

    fn digits(&mut self) -> usize {
        let mut n = 0;
        while let Some(b'0'..=b'9') = self.peek() {
            self.bump();
            n += 1;
        }
        n
    }

    fn number(&mut self) -> Result<(), Error> {
        let start = self.pos;
        if self.peek() == Some(b'-') {
            self.bump();
        }
        match self.peek() {
            Some(b'0') => {
                self.bump();
                if let Some(b'0'..=b'9') = self.peek() {
                    return self.err("invalid number: leading zero");
                }
            }
            Some(b'1'..=b'9') => {
                self.digits();
            }
            None => return self.err("EOF while parsing a value"),
            Some(_) => return self.err("invalid number"),
        }
        if self.peek() == Some(b'.') {
            self.bump();
            if self.digits() == 0 {
                return if self.peek().is_none() { self.err("EOF while parsing a value") } else { self.err("invalid number") };
            }
        }
        if let Some(b'e' | b'E') = self.peek() {
            self.bump();
            if let Some(b'+' | b'-') = self.peek() {
                self.bump();
            }
            if self.digits() == 0 {
                return if self.peek().is_none() { self.err("EOF while parsing a value") } else { self.err("invalid number") };
            }
        }
        self.out.push_str(&self.src[start..self.pos]);
        Ok(())
    }

    /// Copy a string token verbatim; return its decoded value (used for keys).
    fn string(&mut self) -> Result<String, Error> {
        let start = self.pos;
        self.bump(); // opening quote
        let mut decoded = String::new();
        loop {
            match self.peek() {
                None => return self.err("EOF while parsing a string"),
                Some(b'"') => {
                    self.bump();
                    break;
                }
                Some(b'\\') => {
                    self.bump();
                    let c = match self.peek() {
                        None => return self.err("EOF while parsing a string"),
                        Some(c) => c,
                    };
                    match c {
                        b'"' | b'\\' | b'/' => decoded.push(c as char),
                        b'b' => decoded.push('\u{8}'),
                        b'f' => decoded.push('\u{c}'),
                        b'n' => decoded.push('\n'),
                        b'r' => decoded.push('\r'),
                        b't' => decoded.push('\t'),
                        b'u' => {
                            self.bump();
                            let v = self.hex4()?;
                            // An escaped character outside the BMP (emoji) is a surrogate pair:
                            // \ud83d\ude00 is one character, so decode the two halves together.
                            if (0xD800..0xDC00).contains(&v) && self.bytes[self.pos..].starts_with(b"\\u") {
                                let low = self.bytes.get(self.pos + 2..self.pos + 6).and_then(|h| std::str::from_utf8(h).ok()).and_then(|h| u32::from_str_radix(h, 16).ok());
                                if let Some(lo @ 0xDC00..=0xDFFF) = low {
                                    self.bump();
                                    self.bump();
                                    self.hex4()?;
                                    decoded.push(char::from_u32(0x10000 + ((v - 0xD800) << 10) + (lo - 0xDC00)).unwrap_or('\u{fffd}'));
                                    continue;
                                }
                            }
                            // Lone surrogates are valid JSON text; for duplicate detection a
                            // replacement character is close enough.
                            decoded.push(char::from_u32(v).unwrap_or('\u{fffd}'));
                            continue;
                        }
                        _ => return self.err("invalid escape"),
                    }
                    self.bump();
                }
                Some(c) if c < 0x20 => return self.err("control character (\\u0000-\\u001F) found while parsing a string"),
                Some(_) => {
                    let ch = self.src[self.pos..].chars().next().unwrap();
                    decoded.push(ch);
                    self.bump();
                }
            }
        }
        self.out.push_str(&self.src[start..self.pos]);
        Ok(decoded)
    }

    fn enter(&mut self, depth: usize) -> Result<(), Error> {
        if depth + 1 > MAX_DEPTH {
            return self.err("recursion limit exceeded");
        }
        self.max_depth = self.max_depth.max(depth + 1);
        Ok(())
    }

    fn object(&mut self, depth: usize) -> Result<(), Error> {
        self.enter(depth)?;
        self.bump(); // {
        self.out.push('{');
        self.skip_ws();
        if self.peek() == Some(b'}') {
            self.bump();
            self.out.push('}');
            return Ok(());
        }
        let mut seen: HashSet<String> = HashSet::new();
        let mut count = 0;
        loop {
            self.skip_ws();
            match self.peek() {
                None => return self.err("EOF while parsing an object"),
                Some(b'"') => {}
                Some(b'}') if count > 0 => return self.err("trailing comma"),
                Some(_) => return self.err("key must be a string"),
            }
            self.newline(depth + 1);
            let key_line = self.line;
            let key = self.string()?;
            if !seen.insert(key.clone()) {
                self.dups.push(Duplicate { path: self.path_str(), key: key.clone(), line: key_line });
            }
            self.skip_ws();
            match self.peek() {
                Some(b':') => self.bump(),
                None => return self.err("EOF while parsing an object"),
                Some(_) => return self.err("expected `:`"),
            }
            self.out.push(':');
            if let Style::Pretty(_) = self.style {
                self.out.push(' ');
            }
            self.skip_ws();
            self.path.push(Seg::Key(key));
            self.value(depth + 1)?;
            self.path.pop();
            count += 1;
            self.skip_ws();
            match self.peek() {
                Some(b',') => {
                    self.bump();
                    self.out.push(',');
                }
                Some(b'}') => {
                    self.bump();
                    self.newline(depth);
                    self.out.push('}');
                    break;
                }
                None => return self.err("EOF while parsing an object"),
                Some(_) => return self.err("expected `,` or `}`"),
            }
        }
        if depth == 0 {
            self.size = count;
        }
        Ok(())
    }

    fn array(&mut self, depth: usize) -> Result<(), Error> {
        self.enter(depth)?;
        self.bump(); // [
        self.out.push('[');
        self.skip_ws();
        if self.peek() == Some(b']') {
            self.bump();
            self.out.push(']');
            return Ok(());
        }
        let mut count = 0;
        loop {
            self.skip_ws();
            match self.peek() {
                Some(b']') if count > 0 => return self.err("trailing comma"),
                None => return self.err("EOF while parsing a list"),
                _ => {}
            }
            self.newline(depth + 1);
            self.path.push(Seg::Index(count));
            self.value(depth + 1)?;
            self.path.pop();
            count += 1;
            self.skip_ws();
            match self.peek() {
                Some(b',') => {
                    self.bump();
                    self.out.push(',');
                }
                Some(b']') => {
                    self.bump();
                    self.newline(depth);
                    self.out.push(']');
                    break;
                }
                None => return self.err("EOF while parsing a list"),
                Some(_) => return self.err("expected `,` or `]`"),
            }
        }
        if depth == 0 {
            self.size = count;
        }
        Ok(())
    }

    /// JSONPath-style location of the object being read, for duplicate-key reports.
    fn path_str(&self) -> String {
        let mut s = String::from("$");
        for p in &self.path {
            match p {
                Seg::Index(i) => s.push_str(&format!("[{i}]")),
                Seg::Key(k) if !k.is_empty() && k.chars().all(|c| c.is_ascii_alphanumeric() || c == '_') && !k.starts_with(|c: char| c.is_ascii_digit()) => {
                    s.push('.');
                    s.push_str(k);
                }
                Seg::Key(k) => s.push_str(&format!("[{}]", Value::String(k.clone()))),
            }
        }
        s
    }
}

fn run(input: &str, style: Style) -> Result<Parser<'_>, Value> {
    let mut p = Parser::new(input, style);
    match p.document() {
        Ok(()) => Ok(p),
        Err(e) => Err(json!({ "ok": false, "error": e.msg, "line": e.line, "column": e.column })),
    }
}

fn dups_json(p: &Parser) -> Value {
    Value::Array(p.dups.iter().map(|d| json!({ "key": d.key, "path": d.path, "line": d.line })).collect())
}

fn indent_str(indent: u32) -> &'static str {
    const SPACES: &str = "        ";
    if indent == 0 {
        "\t"
    } else {
        &SPACES[..indent.min(8) as usize]
    }
}

/// Pretty-print with `indent` spaces (0 means tab).
pub fn format_str(input: &str, indent: u32) -> Value {
    match run(input, Style::Pretty(indent_str(indent))) {
        Err(e) => e,
        Ok(p) => json!({ "ok": true, "output": p.out, "duplicates": dups_json(&p) }),
    }
}

pub fn minify_str(input: &str) -> Value {
    match run(input, Style::Minify) {
        Err(e) => e,
        Ok(p) => json!({ "ok": true, "output": p.out, "duplicates": dups_json(&p) }),
    }
}

/// Validate and describe the top-level value.
pub fn validate_str(input: &str) -> Value {
    match run(input, Style::Minify) {
        Err(e) => e,
        Ok(p) => json!({ "ok": true, "kind": p.kind, "size": p.size, "depth": p.max_depth, "duplicates": dups_json(&p) }),
    }
}

#[wasm_bindgen]
pub fn format(input: &str, indent: u32) -> String {
    format_str(input, indent).to_string()
}

#[wasm_bindgen]
pub fn minify(input: &str) -> String {
    minify_str(input).to_string()
}

#[wasm_bindgen]
pub fn validate(input: &str) -> String {
    validate_str(input).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_and_keeps_key_order() {
        let r = format_str(r#"{"b":1,"a":[1,2]}"#, 2);
        assert_eq!(r["ok"], true);
        assert_eq!(r["output"], "{\n  \"b\": 1,\n  \"a\": [\n    1,\n    2\n  ]\n}");
    }

    #[test]
    fn tab_indent() {
        let r = format_str(r#"{"a":1}"#, 0);
        assert_eq!(r["output"], "{\n\t\"a\": 1\n}");
    }

    #[test]
    fn empty_containers_stay_on_one_line() {
        assert_eq!(format_str(r#"{"a":{},"b":[ ]}"#, 2)["output"], "{\n  \"a\": {},\n  \"b\": []\n}");
    }

    #[test]
    fn minifies() {
        assert_eq!(minify_str("{ \"a\" : [ 1 , 2 ] }")["output"], r#"{"a":[1,2]}"#);
    }

    #[test]
    fn reports_trailing_comma_position() {
        let r = format_str("{\n  \"a\": 1,\n}", 2);
        assert_eq!(r["ok"], false);
        assert_eq!(r["line"], 3);
        assert_eq!(r["column"], 1);
        assert!(r["error"].as_str().unwrap().contains("trailing comma"));
        let r = format_str("[1,]", 2);
        assert_eq!((r["error"].as_str().unwrap(), r["column"].as_u64().unwrap()), ("trailing comma", 4));
    }

    #[test]
    fn validate_describes_shape() {
        let r = validate_str(r#"[{"a":{"b":1}},2]"#);
        assert_eq!(r["kind"], "array");
        assert_eq!(r["size"], 2);
        assert_eq!(r["depth"], 3);
    }

    #[test]
    fn numbers_are_copied_exactly() {
        let src = r#"[18446744073709551615,123456789012345678901234567890,0.1000,1.0,1e400,-0,2E-5]"#;
        assert_eq!(minify_str(src)["output"], src);
    }

    #[test]
    fn strings_are_copied_exactly() {
        let src = r#"{"u":"\u00e9 😀","s":"a\/b"}"#;
        assert_eq!(minify_str(src)["output"], src);
    }

    #[test]
    fn duplicate_keys_are_kept_and_reported() {
        let r = format_str("{\"a\":{\"x\":1,\"x\":2},\n\"a\":3}", 2);
        assert_eq!(r["ok"], true);
        assert_eq!(r["output"], "{\n  \"a\": {\n    \"x\": 1,\n    \"x\": 2\n  },\n  \"a\": 3\n}");
        let d = r["duplicates"].as_array().unwrap();
        assert_eq!(d.len(), 2);
        assert_eq!((d[0]["key"].as_str().unwrap(), d[0]["path"].as_str().unwrap()), ("x", "$.a"));
        assert_eq!((d[1]["key"].as_str().unwrap(), d[1]["path"].as_str().unwrap(), d[1]["line"].as_u64().unwrap()), ("a", "$", 2));
        // The same key escaped differently is still the same key.
        assert_eq!(validate_str(r#"{"é":1,"\u00e9":2}"#)["duplicates"].as_array().unwrap().len(), 1);
        // Two different emoji, escaped as surrogate pairs, are two different keys.
        assert_eq!(validate_str(r#"{"\ud83d\ude00":1,"\ud83d\ude01":2}"#)["duplicates"].as_array().unwrap().len(), 0);
        assert_eq!(validate_str(r#"{"😀":1,"\ud83d\ude00":2}"#)["duplicates"].as_array().unwrap().len(), 1);
        // A key that looks like an index is quoted; a real index is not.
        assert_eq!(validate_str(r#"{"[0]":{"a":1,"a":2}}"#)["duplicates"][0]["path"], r#"$["[0]"]"#);
        assert_eq!(validate_str(r#"[{"a":1,"a":2}]"#)["duplicates"][0]["path"], "$[0]");
    }

    #[test]
    fn rejects_invalid_grammar() {
        for bad in ["", "01", "1.", "-", ".5", "+1", "[1 2]", "{\"a\" 1}", "{a:1}", "\"a\nb\"", "\"\\x\"", "tru", "NaN", "[1]x", "'a'", "\"\\u12G4\""] {
            assert_eq!(validate_str(bad)["ok"], false, "{bad:?} should be rejected");
        }
    }

    #[test]
    fn columns_count_utf16_units() {
        // 😀 is two UTF-16 units, as in a JavaScript string.
        let r = validate_str("[\"😀\" x]");
        assert_eq!(r["column"], 7);
    }

    #[test]
    fn accepts_bom_and_scalars() {
        assert_eq!(validate_str("\u{feff}{}")["ok"], true);
        assert_eq!(validate_str(" 42 ")["kind"], "number");
    }

    #[test]
    fn deep_nesting_is_an_error_not_a_crash() {
        let deep = "[".repeat(10_000);
        assert_eq!(validate_str(&deep)["error"], "recursion limit exceeded");
    }
}
