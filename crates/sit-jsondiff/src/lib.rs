//! Structural JSON compare.
//!
//! Objects are compared by key, so key order never matters. Numbers compare by value (1 equals
//! 1.0). Arrays compare by position by default; options compare them ignoring order, or match
//! objects inside arrays by a key field such as "id". Each difference has a JSONPath-style path.

use serde::Deserialize;
use serde_json::{json, Map, Value};
use wasm_bindgen::prelude::*;

#[derive(Deserialize, Default)]
#[serde(default)]
pub struct Opts {
    pub ignore_array_order: bool,
    /// Match array elements that are objects by this field.
    pub array_key: Option<String>,
    pub limit: Option<usize>,
}

fn kind(v: &Value) -> &'static str {
    match v {
        Value::Null => "null",
        Value::Bool(_) => "boolean",
        Value::Number(_) => "number",
        Value::String(_) => "string",
        Value::Array(_) => "array",
        Value::Object(_) => "object",
    }
}

fn key_path(base: &str, k: &str) -> String {
    let simple = !k.is_empty() && k.chars().next().is_some_and(|c| c.is_ascii_alphabetic() || c == '_') && k.chars().all(|c| c.is_ascii_alphanumeric() || c == '_');
    if simple { format!("{base}.{k}") } else { format!("{base}[{}]", Value::String(k.to_string())) }
}

fn num_eq(a: &serde_json::Number, b: &serde_json::Number) -> bool {
    if a == b {
        return true;
    }
    match (a.as_f64(), b.as_f64()) {
        (Some(x), Some(y)) => x == y,
        _ => false,
    }
}

/// Canonical text with sorted keys, used to compare array elements regardless of order.
fn canon(v: &Value) -> String {
    match v {
        Value::Object(m) => {
            let mut keys: Vec<&String> = m.keys().collect();
            keys.sort();
            let inner: Vec<String> = keys.iter().map(|k| format!("{}:{}", Value::String((*k).clone()), canon(&m[*k]))).collect();
            format!("{{{}}}", inner.join(","))
        }
        Value::Array(a) => format!("[{}]", a.iter().map(canon).collect::<Vec<_>>().join(",")),
        Value::Number(n) => n.as_f64().map(|f| f.to_string()).unwrap_or_else(|| n.to_string()),
        other => other.to_string(),
    }
}

struct Ctx<'a> {
    o: &'a Opts,
    out: Vec<Value>,
}

impl Ctx<'_> {
    fn push(&mut self, path: &str, kind_: &str, left: Option<&Value>, right: Option<&Value>) {
        self.out.push(json!({ "path": path, "kind": kind_, "left": left, "right": right }));
    }

    fn diff(&mut self, path: &str, a: &Value, b: &Value) {
        match (a, b) {
            (Value::Object(x), Value::Object(y)) => self.objects(path, x, y),
            (Value::Array(x), Value::Array(y)) => self.arrays(path, x, y),
            (Value::Number(x), Value::Number(y)) => {
                if !num_eq(x, y) {
                    self.push(path, "changed", Some(a), Some(b));
                }
            }
            _ if kind(a) != kind(b) => self.push(path, "type", Some(a), Some(b)),
            _ => {
                if a != b {
                    self.push(path, "changed", Some(a), Some(b));
                }
            }
        }
    }

    fn objects(&mut self, path: &str, x: &Map<String, Value>, y: &Map<String, Value>) {
        for (k, va) in x {
            match y.get(k) {
                Some(vb) => self.diff(&key_path(path, k), va, vb),
                None => self.push(&key_path(path, k), "removed", Some(va), None),
            }
        }
        for (k, vb) in y {
            if !x.contains_key(k) {
                self.push(&key_path(path, k), "added", None, Some(vb));
            }
        }
    }

    fn arrays(&mut self, path: &str, x: &[Value], y: &[Value]) {
        if let Some(key) = &self.o.array_key {
            let id = |v: &Value| v.get(key.as_str()).map(canon);
            if x.iter().chain(y).all(|v| id(v).is_some()) {
                for va in x {
                    let k = id(va).unwrap();
                    let label = format!("{path}[?(@.{key}=={})]", va[key.as_str()]);
                    match y.iter().find(|vb| id(vb).as_deref() == Some(k.as_str())) {
                        Some(vb) => self.diff(&label, va, vb),
                        None => self.push(&label, "removed", Some(va), None),
                    }
                }
                for vb in y {
                    let k = id(vb).unwrap();
                    if !x.iter().any(|va| id(va).as_deref() == Some(k.as_str())) {
                        self.push(&format!("{path}[?(@.{key}=={})]", vb[key.as_str()]), "added", None, Some(vb));
                    }
                }
                return;
            }
        }
        if self.o.ignore_array_order {
            let mut right: Vec<(String, &Value, bool)> = y.iter().map(|v| (canon(v), v, false)).collect();
            let mut only_left = vec![];
            for va in x {
                let c = canon(va);
                match right.iter_mut().find(|(rc, _, used)| !*used && *rc == c) {
                    Some(r) => r.2 = true,
                    None => only_left.push(va),
                }
            }
            for va in only_left {
                self.push(&format!("{path}[*]"), "removed", Some(va), None);
            }
            for (_, vb, used) in right {
                if !used {
                    self.push(&format!("{path}[*]"), "added", None, Some(vb));
                }
            }
            return;
        }
        for i in 0..x.len().max(y.len()) {
            let p = format!("{path}[{i}]");
            match (x.get(i), y.get(i)) {
                (Some(a), Some(b)) => self.diff(&p, a, b),
                (Some(a), None) => self.push(&p, "removed", Some(a), None),
                (None, Some(b)) => self.push(&p, "added", None, Some(b)),
                _ => {}
            }
        }
    }
}

fn parse(side: &str, s: &str) -> Result<Value, Value> {
    serde_json::from_str(s).map_err(|e| {
        let m = e.to_string();
        json!({ "ok": false, "side": side, "error": m.split(" at line ").next().unwrap_or(&m), "line": e.line(), "column": e.column() })
    })
}

pub fn compare_str(left: &str, right: &str, o: &Opts) -> Value {
    let a = match parse("left", left) { Ok(v) => v, Err(e) => return e };
    let b = match parse("right", right) { Ok(v) => v, Err(e) => return e };
    let mut c = Ctx { o, out: vec![] };
    c.diff("$", &a, &b);
    let total = c.out.len();
    let count = |k: &str| c.out.iter().filter(|d| d["kind"] == k).count();
    let summary = json!({ "added": count("added"), "removed": count("removed"), "changed": count("changed"), "type": count("type") });
    let limit = o.limit.unwrap_or(2000);
    c.out.truncate(limit);
    json!({ "ok": true, "equal": total == 0, "total": total, "summary": summary, "truncated": total > limit, "diffs": c.out })
}

#[wasm_bindgen]
pub fn compare(left: &str, right: &str, opts_json: &str) -> String {
    let o: Opts = serde_json::from_str(opts_json).unwrap_or_default();
    compare_str(left, right, &o).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn d(a: &str, b: &str) -> Value {
        compare_str(a, b, &Opts::default())
    }

    #[test]
    fn key_order_and_numbers_ignored() {
        assert_eq!(d(r#"{"a":1,"b":[1,2]}"#, r#"{"b":[1.0,2],"a":1.0}"#)["equal"], true);
    }

    #[test]
    fn finds_paths() {
        let r = d(r#"{"user":{"name":"A","tags":["x"]},"n":1}"#, r#"{"user":{"name":"B","tags":["x","y"]},"m":2}"#);
        let paths: Vec<String> = r["diffs"].as_array().unwrap().iter().map(|x| format!("{} {}", x["kind"].as_str().unwrap(), x["path"].as_str().unwrap())).collect();
        assert!(paths.contains(&"changed $.user.name".to_string()), "{paths:?}");
        assert!(paths.contains(&"added $.user.tags[1]".to_string()));
        assert!(paths.contains(&"removed $.n".to_string()));
        assert!(paths.contains(&"added $.m".to_string()));
    }

    #[test]
    fn type_change_and_odd_keys() {
        let r = d(r#"{"a b":1}"#, r#"{"a b":"1"}"#);
        assert_eq!(r["diffs"][0]["kind"], "type");
        assert_eq!(r["diffs"][0]["path"], r#"$["a b"]"#);
    }

    #[test]
    fn ignore_order() {
        let o = Opts { ignore_array_order: true, ..Default::default() };
        assert_eq!(compare_str("[1,2,3]", "[3,1,2]", &o)["equal"], true);
        let r = compare_str("[1,2,2]", "[2,1,4]", &o);
        assert_eq!(r["summary"]["removed"], 1);
        assert_eq!(r["summary"]["added"], 1);
    }

    #[test]
    fn match_by_key() {
        let o = Opts { array_key: Some("id".into()), ..Default::default() };
        let r = compare_str(r#"[{"id":1,"q":2},{"id":2,"q":1}]"#, r#"[{"id":2,"q":1},{"id":1,"q":3},{"id":9}]"#, &o);
        assert_eq!(r["summary"]["changed"], 1, "{r}");
        assert_eq!(r["summary"]["added"], 1);
        assert_eq!(r["diffs"][0]["path"], "$[?(@.id==1)].q");
    }

    #[test]
    fn parse_error_names_side() {
        let r = d("{}", "{,}");
        assert_eq!(r["side"], "right");
        assert_eq!(r["line"], 1);
    }
}
