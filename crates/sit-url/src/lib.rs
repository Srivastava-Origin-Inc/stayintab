//! URL encoder, decoder and parser.
//!
//! Parsing follows the WHATWG URL Standard (what browsers do), via the `url` crate. Encoding
//! offers the three sets developers usually mean: encodeURIComponent, encodeURI, and HTML
//! form encoding (application/x-www-form-urlencoded, space as +).

use percent_encoding::{utf8_percent_encode, AsciiSet, NON_ALPHANUMERIC};
use serde_json::{json, Value};
use url::{form_urlencoded, Url};
use wasm_bindgen::prelude::*;

/// encodeURIComponent leaves A–Z a–z 0–9 - _ . ! ~ * ' ( ) alone.
const COMPONENT: &AsciiSet = &NON_ALPHANUMERIC.remove(b'-').remove(b'_').remove(b'.').remove(b'!').remove(b'~').remove(b'*').remove(b'\'').remove(b'(').remove(b')');
/// encodeURI also leaves the URL delimiters ; , / ? : @ & = + $ # alone.
const URI: &AsciiSet = &COMPONENT.remove(b';').remove(b',').remove(b'/').remove(b'?').remove(b':').remove(b'@').remove(b'&').remove(b'=').remove(b'+').remove(b'$').remove(b'#');

/// Query parameters that only track clicks and campaigns.
const TRACKING: &[&str] = &[
    "fbclid", "gclid", "gclsrc", "dclid", "gbraid", "wbraid", "msclkid", "mc_cid", "mc_eid", "yclid", "twclid", "ttclid", "li_fat_id",
    "igshid", "_hsenc", "_hsmi", "mkt_tok", "oly_anon_id", "oly_enc_id", "vero_id", "_openstat", "srsltid", "si",
];

fn is_tracking(k: &str) -> bool {
    let l = k.to_ascii_lowercase();
    l.starts_with("utm_") || l.starts_with("pk_") && l != "pk" || TRACKING.contains(&l.as_str())
}

pub fn encode_str(text: &str, mode: &str) -> String {
    match mode {
        "uri" => utf8_percent_encode(text, URI).to_string(),
        "form" => form_urlencoded::byte_serialize(text.as_bytes()).collect(),
        _ => utf8_percent_encode(text, COMPONENT).to_string(),
    }
}

pub fn decode_json(text: &str, plus_as_space: bool) -> Value {
    let src: String = if plus_as_space { text.replace('+', " ") } else { text.to_string() };
    let b = src.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut bad = vec![];
    let mut i = 0;
    let hex = |c: u8| (c as char).to_digit(16).map(|d| d as u8);
    while i < b.len() {
        if b[i] == b'%' {
            match (b.get(i + 1).and_then(|&c| hex(c)), b.get(i + 2).and_then(|&c| hex(c))) {
                (Some(h), Some(l)) => {
                    out.push(h * 16 + l);
                    i += 3;
                    continue;
                }
                _ => bad.push(src[..i].chars().count() + 1),
            }
        }
        out.push(b[i]);
        i += 1;
    }
    let (result, utf8) = match String::from_utf8(out) {
        Ok(s) => (s, true),
        Err(e) => (String::from_utf8_lossy(e.as_bytes()).into_owned(), false),
    };
    let mut warnings = vec![];
    if !bad.is_empty() {
        warnings.push(format!("A % not followed by two hex digits was left as it is (character {}{}).", bad.iter().take(5).map(|n| n.to_string()).collect::<Vec<_>>().join(", "), if bad.len() > 5 { ", …" } else { "" }));
    }
    if !utf8 {
        warnings.push("The decoded bytes are not valid UTF-8; unreadable bytes are shown as �. The text may use another encoding such as Latin-1.".into());
    }
    let looks_double = result.as_bytes().windows(3).any(|w| w[0] == b'%' && hex(w[1]).is_some() && hex(w[2]).is_some());
    if looks_double {
        warnings.push("The result still contains %XX sequences, so the text was probably encoded twice. Decode it again.".into());
    }
    if !plus_as_space && text.contains('+') && !text.contains("%20") {
        warnings.push("The text has + signs. In a query string or form data + means a space; switch on “+ as space” if so.".into());
    }
    json!({ "ok": true, "result": result, "changed": result != text, "double_encoded": looks_double, "warnings": warnings })
}

fn param_rows(u: &Url) -> Vec<Value> {
    u.query_pairs().map(|(k, v)| json!({ "key": k, "value": v, "tracking": is_tracking(&k) })).collect()
}

pub fn parse_json(input: &str) -> Value {
    let s = input.trim();
    if s.is_empty() {
        return json!({ "ok": false, "error": "Paste a URL or a query string." });
    }
    let mut notes: Vec<String> = vec![];
    // A bare query string: a=1&b=2 or ?a=1
    let bare_query = s.starts_with('?') || !s.contains("://") && !s.contains('/') && s.contains('=') && !s.contains(' ');
    if bare_query {
        let q = s.trim_start_matches('?');
        let params: Vec<Value> = form_urlencoded::parse(q.as_bytes()).map(|(k, v)| json!({ "key": k, "value": v, "tracking": is_tracking(&k) })).collect();
        return json!({ "ok": true, "kind": "query", "params": params, "parts": [], "notes": ["Read as a query string on its own."], "href": null });
    }
    let (u, assumed) = match Url::parse(s) {
        Ok(u) => (u, false),
        Err(url::ParseError::RelativeUrlWithoutBase) => match Url::parse(&format!("https://{}", s)) {
            Ok(u) => (u, true),
            Err(e) => return json!({ "ok": false, "error": format!("Not a valid URL: {}", e) }),
        },
        Err(e) => return json!({ "ok": false, "error": format!("Not a valid URL: {}", e) }),
    };
    if assumed {
        notes.push("No scheme was given, so https:// was assumed.".into());
    }
    if u.scheme() == "http" {
        notes.push("Plain http: anything sent over this link can be read and changed on the way.".into());
    }
    if !u.username().is_empty() || u.password().is_some() {
        notes.push("The URL contains a user name or password. Browsers hide or refuse these, and they end up in logs and history.".into());
    }
    let host = u.host_str().unwrap_or("").to_string();
    let host_unicode = if host.contains("xn--") {
        let (uni, _) = idna_to_unicode(&host);
        Some(uni)
    } else {
        None
    };
    if let Some(h) = &host_unicode {
        notes.push(format!("The host is an internationalised domain; it reads as {}. Check it is the site you expect, since look-alike letters are a phishing trick.", h));
    }
    let params = param_rows(&u);
    let mut seen = std::collections::HashSet::new();
    let dups: Vec<String> = params.iter().filter_map(|p| {
        let k = p["key"].as_str().unwrap().to_string();
        if !seen.insert(k.clone()) { Some(k) } else { None }
    }).collect();
    if !dups.is_empty() {
        let mut d = dups.clone();
        d.dedup();
        notes.push(format!("Repeated parameter{}: {}. Servers differ: some take the first, some the last, some all.", if d.len() == 1 { "" } else { "s" }, d.join(", ")));
    }
    let tracking = params.iter().filter(|p| p["tracking"] == true).count();
    if tracking > 0 {
        notes.push(format!("{} tracking parameter{} (marked). Remove tracking gives a clean link.", tracking, if tracking == 1 { "" } else { "s" }));
    }
    let segments: Vec<String> = u.path_segments().map(|s| s.map(|x| decode_lossy(x)).filter(|x| !x.is_empty()).collect()).unwrap_or_default();
    let mut parts = vec![json!(["Scheme", u.scheme()])];
    if !u.username().is_empty() {
        parts.push(json!(["User", decode_lossy(u.username())]));
    }
    if let Some(p) = u.password() {
        parts.push(json!(["Password", decode_lossy(p)]));
    }
    if !host.is_empty() {
        parts.push(json!(["Host", host]));
    }
    if let Some(h) = &host_unicode {
        parts.push(json!(["Host (Unicode)", h]));
    }
    match (u.port(), u.port_or_known_default()) {
        (Some(p), _) => parts.push(json!(["Port", p.to_string()])),
        (None, Some(p)) => parts.push(json!(["Port", format!("{} (default)", p)])),
        _ => {}
    }
    parts.push(json!(["Path", u.path()]));
    if !segments.is_empty() && u.path() != format!("/{}", segments.join("/")) {
        parts.push(json!(["Path (decoded)", format!("/{}", segments.join("/"))]));
    }
    if let Some(q) = u.query() {
        parts.push(json!(["Query", format!("?{}", q)]));
    }
    if let Some(f) = u.fragment() {
        parts.push(json!(["Fragment", format!("#{}", decode_lossy(f))]));
    }
    parts.push(json!(["Origin", u.origin().ascii_serialization()]));
    json!({ "ok": true, "kind": "url", "href": u.as_str(), "parts": parts, "params": params, "segments": segments, "notes": notes })
}

fn decode_lossy(s: &str) -> String {
    percent_encoding::percent_decode_str(s).decode_utf8_lossy().into_owned()
}

fn idna_to_unicode(host: &str) -> (String, bool) {
    // The url crate does not expose ToUnicode, so decode each xn-- label with Punycode here.
    let mut ok = true;
    let labels: Vec<String> = host.split('.').map(|l| {
        if let Some(rest) = l.strip_prefix("xn--") {
            match punycode_decode(rest) {
                Some(s) => s,
                None => { ok = false; l.to_string() }
            }
        } else {
            l.to_string()
        }
    }).collect();
    (labels.join("."), ok)
}

/// RFC 3492 Punycode decoder.
fn punycode_decode(input: &str) -> Option<String> {
    const BASE: u32 = 36;
    const TMIN: u32 = 1;
    const TMAX: u32 = 26;
    const SKEW: u32 = 38;
    const DAMP: u32 = 700;
    let (basic, ext) = match input.rfind('-') {
        Some(p) => (&input[..p], &input[p + 1..]),
        None => ("", input),
    };
    let mut out: Vec<char> = basic.chars().collect();
    let (mut n, mut i, mut bias) = (128u32, 0u32, 72u32);
    let digits: Vec<u8> = ext.bytes().collect();
    let mut pos = 0;
    while pos < digits.len() {
        let old_i = i;
        let mut w = 1u32;
        let mut k = BASE;
        loop {
            let c = *digits.get(pos)?;
            pos += 1;
            let d = match c {
                b'a'..=b'z' => c - b'a',
                b'A'..=b'Z' => c - b'A',
                b'0'..=b'9' => c - b'0' + 26,
                _ => return None,
            } as u32;
            i = i.checked_add(d.checked_mul(w)?)?;
            let t = if k <= bias { TMIN } else if k >= bias + TMAX { TMAX } else { k - bias };
            if d < t {
                break;
            }
            w = w.checked_mul(BASE - t)?;
            k += BASE;
        }
        let len = out.len() as u32 + 1;
        let mut delta = if old_i == 0 { (i - old_i) / DAMP } else { (i - old_i) / 2 };
        delta += delta / len;
        let mut k = 0;
        while delta > ((BASE - TMIN) * TMAX) / 2 {
            delta /= BASE - TMIN;
            k += BASE;
        }
        bias = k + (BASE - TMIN + 1) * delta / (delta + SKEW);
        n = n.checked_add(i / len)?;
        i %= len;
        out.insert(i as usize, char::from_u32(n)?);
        i += 1;
    }
    Some(out.into_iter().collect())
}

/// Rebuild a URL with the given parameters (JSON array of [key, value]) replacing its query.
pub fn with_params(input: &str, params_json: &str) -> Value {
    let pairs: Vec<(String, String)> = match serde_json::from_str(params_json) {
        Ok(p) => p,
        Err(e) => return json!({ "ok": false, "error": e.to_string() }),
    };
    let s = input.trim();
    let mut u = match Url::parse(s).or_else(|_| Url::parse(&format!("https://{}", s))) {
        Ok(u) => u,
        Err(_) => {
            // Bare query string.
            let q: String = form_urlencoded::Serializer::new(String::new()).extend_pairs(pairs.iter()).finish();
            return json!({ "ok": true, "href": q });
        }
    };
    if pairs.is_empty() {
        u.set_query(None);
    } else {
        u.query_pairs_mut().clear().extend_pairs(pairs.iter());
    }
    json!({ "ok": true, "href": u.as_str() })
}

pub fn strip_tracking_json(input: &str) -> Value {
    let p = parse_json(input);
    if p["ok"] != true {
        return p;
    }
    let keep: Vec<(String, String)> = p["params"].as_array().unwrap().iter().filter(|x| x["tracking"] != true).map(|x| (x["key"].as_str().unwrap().to_string(), x["value"].as_str().unwrap().to_string())).collect();
    let removed = p["params"].as_array().unwrap().len() - keep.len();
    let mut r = with_params(input, &serde_json::to_string(&keep).unwrap());
    r["removed"] = json!(removed);
    r
}

#[wasm_bindgen]
pub fn encode(text: &str, mode: &str) -> String {
    encode_str(text, mode)
}

#[wasm_bindgen]
pub fn decode(text: &str, plus_as_space: bool) -> String {
    decode_json(text, plus_as_space).to_string()
}

#[wasm_bindgen]
pub fn parse(input: &str) -> String {
    parse_json(input).to_string()
}

#[wasm_bindgen]
pub fn rebuild(input: &str, params_json: &str) -> String {
    with_params(input, params_json).to_string()
}

#[wasm_bindgen]
pub fn strip_tracking(input: &str) -> String {
    strip_tracking_json(input).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encoding_modes() {
        let s = "a b&c=d/é?#~*'()!";
        assert_eq!(encode_str(s, "component"), "a%20b%26c%3Dd%2F%C3%A9%3F%23~*'()!");
        assert_eq!(encode_str(s, "uri"), "a%20b&c=d/%C3%A9?#~*'()!");
        assert_eq!(encode_str(s, "form"), "a+b%26c%3Dd%2F%C3%A9%3F%23%7E*%27%28%29%21");
    }

    #[test]
    fn decoding() {
        let v = decode_json("caf%C3%A9%20au%2Blait", false);
        assert_eq!(v["result"], "café au+lait");
        assert_eq!(decode_json("a+b", true)["result"], "a b");
        assert!(decode_json("a+b", false)["warnings"][0].as_str().unwrap().contains("+ as space"));
        let v = decode_json("100%", false);
        assert_eq!(v["result"], "100%");
        assert!(v["warnings"][0].as_str().unwrap().contains("character 4"));
        let v = decode_json("%2520", false);
        assert_eq!(v["result"], "%20");
        assert_eq!(v["double_encoded"], true);
        assert!(decode_json("%E9t%E9", false)["warnings"][0].as_str().unwrap().contains("UTF-8"));
    }

    #[test]
    fn parsing() {
        let v = parse_json("https://user:pw@example.com:8443/a%20b/c?q=caf%C3%A9&x=1&x=2&utm_source=news#top");
        assert_eq!(v["ok"], true);
        let parts = v["parts"].as_array().unwrap();
        assert!(parts.contains(&json!(["Port", "8443"])));
        assert!(parts.contains(&json!(["Path (decoded)", "/a b/c"])));
        assert_eq!(v["params"][0]["value"], "café");
        assert_eq!(v["params"][3]["tracking"], true);
        let notes = v["notes"].to_string();
        assert!(notes.contains("password"));
        assert!(notes.contains("Repeated parameter: x"));
        assert!(notes.contains("1 tracking parameter"));
        let v = parse_json("example.com/path?a=1");
        assert!(v["notes"][0].as_str().unwrap().contains("https:// was assumed"));
        let v = parse_json("?a=1&b=two+words");
        assert_eq!(v["kind"], "query");
        assert_eq!(v["params"][1]["value"], "two words");
        assert_eq!(parse_json("http://[::1")["ok"], false);
    }

    #[test]
    fn idn() {
        let v = parse_json("https://xn--bcher-kva.example/");
        assert!(v["parts"].as_array().unwrap().contains(&json!(["Host (Unicode)", "bücher.example"])));
        assert_eq!(punycode_decode("mnchen-3ya").as_deref(), Some("münchen"));
    }

    #[test]
    fn rebuild_and_strip() {
        let v = strip_tracking_json("https://shop.example/item?id=42&utm_source=mail&utm_medium=x&fbclid=abc#r");
        assert_eq!(v["href"], "https://shop.example/item?id=42#r");
        assert_eq!(v["removed"], 3);
        let v = strip_tracking_json("https://shop.example/?utm_source=a");
        assert_eq!(v["href"], "https://shop.example/");
        let v = with_params("https://a.example/p", r#"[["q","a b&c"],["n","1"]]"#);
        assert_eq!(v["href"], "https://a.example/p?q=a+b%26c&n=1");
    }
}
