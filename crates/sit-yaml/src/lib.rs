//! YAML to JSON and JSON to YAML, following YAML 1.2.
//!
//! Anchors and aliases are expanded. A file with several YAML documents becomes a JSON array.
//! Values JSON cannot hold (infinity, NaN, non-string keys) are converted with a warning.

use serde_json::{json, Map, Number, Value};
use wasm_bindgen::prelude::*;
use yaml_rust2::{Yaml, YamlEmitter, YamlLoader};

fn to_json(y: &Yaml, warn: &mut Vec<String>, path: &str) -> Value {
    match y {
        Yaml::Null | Yaml::BadValue => Value::Null,
        Yaml::Boolean(b) => Value::Bool(*b),
        Yaml::Integer(i) => Value::from(*i),
        Yaml::Real(s) => match s.parse::<f64>().ok().and_then(Number::from_f64) {
            Some(n) => Value::Number(n),
            None => {
                warn.push(format!("{path}: {s} has no JSON equivalent and was written as a string"));
                Value::String(s.clone())
            }
        },
        Yaml::String(s) => Value::String(s.clone()),
        Yaml::Array(a) => Value::Array(a.iter().enumerate().map(|(i, v)| to_json(v, warn, &format!("{path}[{i}]"))).collect()),
        Yaml::Hash(h) => {
            let mut m = Map::new();
            let merge_key = Yaml::String("<<".into());
            for (k, v) in h {
                // Merge key (<<: *anchor or a list of them): copy in keys this mapping does not set itself.
                if *k == merge_key {
                    let sources: Vec<&Yaml> = match v {
                        Yaml::Array(a) => a.iter().collect(),
                        other => vec![other],
                    };
                    if sources.iter().all(|x| matches!(x, Yaml::Hash(_))) {
                        for src in sources {
                            if let Value::Object(sm) = to_json(src, warn, path) {
                                for (sk, sv) in sm {
                                    if !m.contains_key(&sk) && !h.contains_key(&Yaml::String(sk.clone())) {
                                        m.insert(sk, sv);
                                    }
                                }
                            }
                        }
                        continue;
                    }
                }
                let key = match k {
                    Yaml::String(s) => s.clone(),
                    Yaml::Integer(i) => i.to_string(),
                    Yaml::Real(s) => s.clone(),
                    Yaml::Boolean(b) => b.to_string(),
                    Yaml::Null => "null".into(),
                    other => {
                        let mut s = String::new();
                        let _ = YamlEmitter::new(&mut s).dump(other);
                        let s = s.trim_start_matches("---").trim().replace('\n', " ");
                        warn.push(format!("{path}: a complex key was turned into the string {s:?}"));
                        s
                    }
                };
                if !matches!(k, Yaml::String(_)) && !matches!(k, Yaml::Hash(_) | Yaml::Array(_)) {
                    warn.push(format!("{path}: key {key} is not a string in YAML; JSON keys are always strings"));
                }
                if m.contains_key(&key) {
                    warn.push(format!("{path}: key {key:?} appears twice; the last value is kept"));
                }
                let child = format!("{path}.{key}");
                m.insert(key, to_json(v, warn, &child));
            }
            Value::Object(m)
        }
        Yaml::Alias(_) => Value::Null,
    }
}

fn to_yaml(v: &Value) -> Yaml {
    match v {
        Value::Null => Yaml::Null,
        Value::Bool(b) => Yaml::Boolean(*b),
        Value::Number(n) => match n.as_i64() {
            Some(i) => Yaml::Integer(i),
            None => Yaml::Real(n.to_string()),
        },
        Value::String(s) => Yaml::String(s.clone()),
        Value::Array(a) => Yaml::Array(a.iter().map(to_yaml).collect()),
        Value::Object(m) => Yaml::Hash(m.iter().map(|(k, v)| (Yaml::String(k.clone()), to_yaml(v))).collect()),
    }
}

pub fn yaml_to_json_str(input: &str, indent: usize) -> Value {
    let docs = match YamlLoader::load_from_str(input) {
        Ok(d) => d,
        Err(e) => {
            let m = e.marker();
            return json!({ "ok": false, "error": e.info(), "line": m.line(), "column": m.col() + 1 });
        }
    };
    let mut warnings = vec![];
    let value = match docs.len() {
        0 => Value::Null,
        1 => to_json(&docs[0], &mut warnings, "$"),
        n => {
            warnings.push(format!("the file holds {n} YAML documents, so the JSON is an array with one item per document"));
            Value::Array(docs.iter().enumerate().map(|(i, d)| to_json(d, &mut warnings, &format!("$[{i}]"))).collect())
        }
    };
    let out = if indent == 0 {
        value.to_string()
    } else {
        let ind = vec![b' '; indent.min(8)];
        let mut buf = Vec::new();
        let mut ser = serde_json::Serializer::with_formatter(&mut buf, serde_json::ser::PrettyFormatter::with_indent(&ind));
        serde::Serialize::serialize(&value, &mut ser).expect("serialising a Value cannot fail");
        String::from_utf8(buf).expect("UTF-8")
    };
    warnings.truncate(50);
    json!({ "ok": true, "output": out, "documents": docs.len(), "warnings": warnings })
}

pub fn json_to_yaml_str(input: &str) -> Value {
    let v: Value = match serde_json::from_str(input) {
        Ok(v) => v,
        Err(e) => {
            let m = e.to_string();
            return json!({ "ok": false, "error": m.split(" at line ").next().unwrap_or(&m), "line": e.line(), "column": e.column() });
        }
    };
    let mut out = String::new();
    let mut em = YamlEmitter::new(&mut out);
    em.multiline_strings(true);
    if let Err(e) = em.dump(&to_yaml(&v)) {
        return json!({ "ok": false, "error": format!("{e:?}") });
    }
    let out = out.strip_prefix("---\n").or_else(|| out.strip_prefix("--- ")).unwrap_or(&out).to_string();
    json!({ "ok": true, "output": out + "\n", "warnings": [] })
}

#[wasm_bindgen]
pub fn yaml_to_json(input: &str, indent: u32) -> String {
    yaml_to_json_str(input, indent as usize).to_string()
}

#[wasm_bindgen]
pub fn json_to_yaml(input: &str) -> String {
    json_to_yaml_str(input).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn y2j(s: &str) -> Value {
        let r = yaml_to_json_str(s, 0);
        assert_eq!(r["ok"], true, "{r}");
        serde_json::from_str(r["output"].as_str().unwrap()).unwrap()
    }

    #[test]
    fn basic_types_and_order() {
        let v = y2j("name: app\nreplicas: 3\nratio: 0.5\nenabled: true\nnothing: ~\nports:\n  - 80\n  - 443\n");
        assert_eq!(v, json!({"name":"app","replicas":3,"ratio":0.5,"enabled":true,"nothing":null,"ports":[80,443]}));
        assert!(yaml_to_json_str("b: 1\na: 2", 0)["output"].as_str().unwrap().starts_with("{\"b\""));
    }

    #[test]
    fn yaml_12_keeps_yes_no_as_strings() {
        let v = y2j("country: NO\nanswer: yes\nversion: 1.10\nzip: 01234");
        assert_eq!(v["country"], "NO");
        assert_eq!(v["answer"], "yes");
        assert_eq!(v["version"], 1.1);
        // YAML 1.2 core schema: an unquoted 01234 is the integer 1234. Quote IDs and ZIP codes.
        assert_eq!(v["zip"], 1234);
        assert_eq!(y2j("zip: '01234'")["zip"], "01234");
    }

    #[test]
    fn anchors_and_multi_docs() {
        let v = y2j("base: &b {x: 1}\nother: *b\n");
        assert_eq!(v["other"]["x"], 1);
        let r = yaml_to_json_str("a: 1\n---\na: 2\n", 0);
        assert_eq!(r["documents"], 2);
        assert!(r["output"].as_str().unwrap().starts_with('['));
    }

    #[test]
    fn merge_keys() {
        let v = y2j("d: &d {t: 1, n: 0}\ne:\n  <<: *d\n  n: 2\nf:\n  <<: [*d, {z: 9}]\n");
        assert_eq!(v["e"], json!({"t": 1, "n": 2}), "explicit keys win: {v}");
        assert_eq!(v["f"], json!({"t": 1, "n": 0, "z": 9}));
    }

    #[test]
    fn non_string_keys_and_inf_warn() {
        let r = yaml_to_json_str("1: one\nbig: .inf\n", 0);
        assert!(r["warnings"].to_string().contains("not a string"));
        assert!(r["warnings"].to_string().contains("no JSON equivalent"));
    }

    #[test]
    fn errors_have_position() {
        let r = yaml_to_json_str("a: 1\nb: [1, 2\n", 0);
        assert_eq!(r["ok"], false);
        assert!(r["line"].as_u64().unwrap() >= 2, "{r}");
    }

    #[test]
    fn json_to_yaml_round_trip() {
        let src = r#"{"name":"app","on":"yes","n":"123","list":[1,{"a":null}],"pi":3.14,"text":"line1\nline2"}"#;
        let r = json_to_yaml_str(src);
        assert_eq!(r["ok"], true, "{r}");
        let yaml = r["output"].as_str().unwrap();
        assert!(!yaml.starts_with("---"));
        let back = yaml_to_json_str(yaml, 0);
        let a: Value = serde_json::from_str(src).unwrap();
        let b: Value = serde_json::from_str(back["output"].as_str().unwrap()).unwrap();
        assert_eq!(a, b, "{yaml}");
    }
}
