//! XML format, minify and well-formedness check. No DTDs or external entities are ever loaded.
//!
//! Exported functions return a JSON envelope string:
//! `{"ok":true,"output":"..."}` or `{"ok":false,"error":"...","line":2,"column":5}`.

use quick_xml::events::Event;
use quick_xml::{Reader, Writer};
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

fn line_col(input: &str, byte: usize) -> (usize, usize) {
    let byte = byte.min(input.len());
    let before = &input.as_bytes()[..byte];
    let line = before.iter().filter(|&&b| b == b'\n').count() + 1;
    let col = before.iter().rev().take_while(|&&b| b != b'\n').count() + 1;
    (line, col)
}

fn err(input: &str, pos: usize, msg: impl ToString) -> Value {
    let (line, column) = line_col(input, pos);
    json!({ "ok": false, "error": msg.to_string(), "line": line, "column": column })
}

/// Re-emit the document. `indent` = None minifies (drops whitespace-only text).
fn rewrite(input: &str, indent: Option<usize>) -> Value {
    let mut reader = Reader::from_str(input);
    let cfg = reader.config_mut();
    cfg.trim_text(true);
    cfg.check_end_names = true;
    cfg.check_comments = true;
    let mut writer = match indent {
        Some(n) => Writer::new_with_indent(Vec::new(), b' ', n),
        None => Writer::new(Vec::new()),
    };
    let mut depth: i64 = 0;
    let mut roots = 0;
    loop {
        let pos = reader.buffer_position() as usize;
        match reader.read_event() {
            Ok(Event::Eof) => break,
            Ok(ev) => {
                match &ev {
                    Event::Start(_) => {
                        if depth == 0 {
                            roots += 1;
                        }
                        depth += 1;
                    }
                    Event::Empty(_) if depth == 0 => roots += 1,
                    Event::End(_) => depth -= 1,
                    Event::Text(t) if depth == 0 && !t.iter().all(u8::is_ascii_whitespace) => {
                        return err(input, pos, "text outside the root element");
                    }
                    Event::DocType(_) => {
                        // Kept verbatim, never resolved.
                    }
                    _ => {}
                }
                if roots > 1 {
                    return err(input, pos, "more than one root element");
                }
                if let Err(e) = writer.write_event(ev) {
                    return err(input, pos, e);
                }
            }
            Err(e) => return err(input, reader.error_position() as usize, e),
        }
    }
    if depth != 0 {
        return err(input, input.len(), "document ended before all elements were closed");
    }
    if roots == 0 {
        return err(input, 0, "no root element");
    }
    json!({ "ok": true, "output": String::from_utf8_lossy(&writer.into_inner()).into_owned() })
}

pub fn format_str(input: &str, indent: u32) -> Value {
    rewrite(input, Some(indent.clamp(1, 8) as usize))
}

pub fn minify_str(input: &str) -> Value {
    rewrite(input, None)
}

pub fn validate_str(input: &str) -> Value {
    match rewrite(input, None) {
        Value::Object(m) if m.get("ok") == Some(&Value::Bool(true)) => json!({ "ok": true }),
        other => other,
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
    fn formats() {
        let r = format_str("<a><b x=\"1\">t</b><c/></a>", 2);
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(r["output"], "<a>\n  <b x=\"1\">t</b>\n  <c/>\n</a>");
    }

    #[test]
    fn minifies() {
        let r = minify_str("<a>\n  <b>t</b>\n</a>\n");
        assert_eq!(r["output"], "<a><b>t</b></a>");
    }

    #[test]
    fn mismatched_end_tag_has_position() {
        let r = validate_str("<a>\n<b></c>\n</a>");
        assert_eq!(r["ok"], false);
        assert_eq!(r["line"], 2);
    }

    #[test]
    fn unclosed_root() {
        assert_eq!(validate_str("<a><b></b>")["ok"], false);
    }

    #[test]
    fn two_roots() {
        assert_eq!(validate_str("<a/><b/>")["ok"], false);
    }

    #[test]
    fn declaration_kept() {
        let r = format_str("<?xml version=\"1.0\"?><a/>", 2);
        assert!(r["output"].as_str().unwrap().starts_with("<?xml version=\"1.0\"?>"));
    }
}
