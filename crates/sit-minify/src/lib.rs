//! Formatting and minification for HTML, CSS and JavaScript. Every result is checked against the
//! input before it is returned: tokens are never changed, only whitespace (and removable
//! comments), and only where it cannot change what the code does or how the page looks.

pub mod css;
pub mod html;
pub mod js;

use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

fn indent_str(indent: u32) -> String {
    if indent == 0 { "\t".to_string() } else { " ".repeat(indent.min(8) as usize) }
}

fn result(lang: &str, input: &str, r: Result<String, String>) -> Value {
    match r {
        Ok(out) => json!({ "ok": true, "output": out, "before": input.len(), "after": out.len(), "lang": lang }),
        Err(e) => json!({ "ok": false, "error": e }),
    }
}

fn empty(lang: &str) -> Value {
    let what = match lang { "html" => "HTML", "css" => "CSS", _ => "JavaScript" };
    json!({ "ok": false, "error": format!("Paste some {} first.", what) })
}

pub fn format_value(lang: &str, input: &str, indent: u32, inline_code: bool) -> Value {
    if input.trim().is_empty() {
        return empty(lang);
    }
    let ind = indent_str(indent);
    let r = match lang {
        "html" => html::format(input, &ind, &html::Opts { remove_comments: false, inline_code }),
        "css" => css::format(input, &ind, 0),
        _ => js::format(input, &ind, 0),
    };
    result(lang, input, r)
}

pub fn minify_value(lang: &str, input: &str, remove_comments: bool, inline_code: bool) -> Value {
    if input.trim().is_empty() {
        return empty(lang);
    }
    let r = match lang {
        "html" => html::minify(input, &html::Opts { remove_comments, inline_code }),
        "css" => css::minify(input),
        _ => js::minify(input),
    };
    result(lang, input, r)
}

/// lang: "html", "css" or "js". indent: spaces per level, 0 for tabs.
#[wasm_bindgen]
pub fn format(lang: &str, input: &str, indent: u32, inline_code: bool) -> String {
    format_value(lang, input, indent, inline_code).to_string()
}

#[wasm_bindgen]
pub fn minify(lang: &str, input: &str, remove_comments: bool, inline_code: bool) -> String {
    minify_value(lang, input, remove_comments, inline_code).to_string()
}

#[cfg(test)]
mod tests;
