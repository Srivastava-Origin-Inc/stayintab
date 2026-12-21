//! QR code generator: builds the payload for links, text, Wi-Fi, contacts, email, phone and
//! SMS, encodes it, and returns the module grid plus a ready SVG. The page draws PNGs from
//! the grid itself.

use qrcode::{Color, EcLevel, QrCode, Version};
use serde::Deserialize;
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

#[derive(Deserialize, Default)]
#[serde(default)]
pub struct Input {
    pub kind: String,
    pub text: String,
    // Wi-Fi
    pub ssid: String,
    pub password: String,
    pub security: String, // WPA | WEP | nopass
    pub hidden: bool,
    // Contact
    pub first: String,
    pub last: String,
    pub org: String,
    pub title: String,
    pub phone: String,
    pub email: String,
    pub url: String,
    // Email / SMS
    pub to: String,
    pub subject: String,
    pub body: String,
}

#[derive(Deserialize)]
#[serde(default)]
pub struct Style {
    pub ecc: String,
    pub fg: String,
    pub bg: String,
    pub margin: u32,
}

impl Default for Style {
    fn default() -> Self {
        Style { ecc: "M".into(), fg: "#000000".into(), bg: "#ffffff".into(), margin: 4 }
    }
}

/// Wi-Fi fields escape \ ; , : and " with a backslash.
fn wifi_escape(s: &str) -> String {
    s.chars().fold(String::new(), |mut o, c| {
        if "\\;,:\"".contains(c) {
            o.push('\\');
        }
        o.push(c);
        o
    })
}

/// vCard 3.0 text values escape \ , ; and line breaks.
fn vcard_escape(s: &str) -> String {
    s.replace('\\', "\\\\").replace(',', "\\,").replace(';', "\\;").replace("\r\n", "\\n").replace('\n', "\\n")
}

fn pct(s: &str) -> String {
    s.bytes().map(|b| if b.is_ascii_alphanumeric() || b"-_.~".contains(&b) { (b as char).to_string() } else { format!("%{:02X}", b) }).collect()
}

fn digits_plus(s: &str) -> String {
    s.chars().filter(|c| c.is_ascii_digit() || *c == '+').collect()
}

pub fn payload(i: &Input) -> Result<String, String> {
    let need = |v: &str, what: &str| if v.trim().is_empty() { Err(format!("Enter {}.", what)) } else { Ok(()) };
    Ok(match i.kind.as_str() {
        "wifi" => {
            need(&i.ssid, "the network name")?;
            let sec = match i.security.as_str() {
                "WEP" => "WEP",
                "nopass" => "nopass",
                _ => "WPA",
            };
            if sec != "nopass" {
                need(&i.password, "the Wi-Fi password")?;
            }
            let mut s = format!("WIFI:T:{};S:{};", sec, wifi_escape(&i.ssid));
            if sec != "nopass" {
                s += &format!("P:{};", wifi_escape(&i.password));
            }
            if i.hidden {
                s += "H:true;";
            }
            s + ";"
        }
        "contact" => {
            if i.first.trim().is_empty() && i.last.trim().is_empty() && i.org.trim().is_empty() {
                return Err("Enter a name or an organisation.".into());
            }
            let mut v = vec!["BEGIN:VCARD".to_string(), "VERSION:3.0".into()];
            v.push(format!("N:{};{};;;", vcard_escape(i.last.trim()), vcard_escape(i.first.trim())));
            let full = format!("{} {}", i.first.trim(), i.last.trim()).trim().to_string();
            v.push(format!("FN:{}", vcard_escape(if full.is_empty() { i.org.trim() } else { &full })));
            for (k, val) in [("ORG", &i.org), ("TITLE", &i.title), ("TEL;TYPE=CELL", &i.phone), ("EMAIL", &i.email), ("URL", &i.url)] {
                if !val.trim().is_empty() {
                    v.push(format!("{}:{}", k, vcard_escape(val.trim())));
                }
            }
            v.push("END:VCARD".into());
            v.join("\r\n")
        }
        "email" => {
            need(&i.to, "an email address")?;
            let mut q = vec![];
            if !i.subject.is_empty() {
                q.push(format!("subject={}", pct(&i.subject)));
            }
            if !i.body.is_empty() {
                q.push(format!("body={}", pct(&i.body)));
            }
            format!("mailto:{}{}{}", i.to.trim(), if q.is_empty() { "" } else { "?" }, q.join("&"))
        }
        "phone" => {
            need(&i.phone, "a phone number")?;
            format!("tel:{}", digits_plus(&i.phone))
        }
        "sms" => {
            need(&i.phone, "a phone number")?;
            format!("SMSTO:{}:{}", digits_plus(&i.phone), i.body)
        }
        _ => {
            need(&i.text, "a link or some text")?;
            i.text.clone()
        }
    })
}

fn hex_rgb(s: &str) -> Option<(u8, u8, u8)> {
    let h = s.trim().trim_start_matches('#');
    let h = if h.len() == 3 { h.chars().flat_map(|c| [c, c]).collect::<String>() } else { h.to_string() };
    if h.len() != 6 {
        return None;
    }
    let v = u32::from_str_radix(&h, 16).ok()?;
    Some(((v >> 16) as u8, (v >> 8) as u8, v as u8))
}

fn luminance((r, g, b): (u8, u8, u8)) -> f64 {
    let ch = |c: u8| {
        let c = c as f64 / 255.0;
        if c <= 0.039_28 { c / 12.92 } else { ((c + 0.055) / 1.055).powf(2.4) }
    };
    0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)
}

pub fn generate_json(input: &Input, style: &Style) -> Value {
    let data = match payload(input) {
        Ok(d) => d,
        Err(e) => return json!({ "ok": false, "error": e }),
    };
    let ecc = match style.ecc.as_str() {
        "L" => EcLevel::L,
        "Q" => EcLevel::Q,
        "H" => EcLevel::H,
        _ => EcLevel::M,
    };
    let code = match QrCode::with_error_correction_level(data.as_bytes(), ecc) {
        Ok(c) => c,
        Err(_) => return json!({ "ok": false, "error": format!("Too much data for a QR code at this error correction level ({} bytes). Shorten it, or choose a lower level.", data.len()) }),
    };
    let (Some(fg), Some(bg)) = (hex_rgb(&style.fg), hex_rgb(&style.bg)) else {
        return json!({ "ok": false, "error": "Colours must be hex values such as #000000." });
    };
    let mut warnings = vec![];
    let (lf, lb) = (luminance(fg), luminance(bg));
    let ratio = (lf.max(lb) + 0.05) / (lf.min(lb) + 0.05);
    if lf > lb {
        warnings.push("Light code on a dark background: many phone cameras and scanners cannot read inverted codes. Use a dark colour on a light background.".to_string());
    } else if ratio < 4.0 {
        warnings.push(format!("Low contrast ({:.1}:1). Scanners need a clear difference; aim for 4:1 or more.", ratio));
    }
    let margin = style.margin.min(10) as usize;
    if margin < 2 {
        warnings.push("A margin under 4 modules can stop some scanners from finding the code, especially on a busy background.".into());
    }
    let w = code.width();
    let colors = code.to_colors();
    let rows: Vec<String> = colors.chunks(w).map(|r| r.iter().map(|c| if *c == Color::Dark { '1' } else { '0' }).collect()).collect();
    let total = w + 2 * margin;
    let mut path = String::new();
    for (y, row) in colors.chunks(w).enumerate() {
        let mut x = 0;
        while x < w {
            if row[x] == Color::Dark {
                let start = x;
                while x < w && row[x] == Color::Dark {
                    x += 1;
                }
                path += &format!("M{},{}h{}v1h-{}z", start + margin, y + margin, x - start, x - start);
            } else {
                x += 1;
            }
        }
    }
    let hex = |(r, g, b): (u8, u8, u8)| format!("#{:02x}{:02x}{:02x}", r, g, b);
    let svg = format!(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {t} {t}\" shape-rendering=\"crispEdges\"><rect width=\"{t}\" height=\"{t}\" fill=\"{bg}\"/><path fill=\"{fg}\" d=\"{p}\"/></svg>",
        t = total, bg = hex(bg), fg = hex(fg), p = path
    );
    let version = match code.version() {
        Version::Normal(n) => n,
        Version::Micro(n) => n,
    };
    json!({
        "ok": true,
        "payload": data,
        "bytes": data.len(),
        "version": version,
        "modules": w,
        "margin": margin,
        "ecc": style.ecc,
        "rows": rows,
        "svg": svg,
        "fg": hex(fg),
        "bg": hex(bg),
        "warnings": warnings,
    })
}

#[wasm_bindgen]
pub fn generate(input_json: &str, style_json: &str) -> String {
    let input: Input = match serde_json::from_str(input_json) {
        Ok(v) => v,
        Err(e) => return json!({ "ok": false, "error": e.to_string() }).to_string(),
    };
    let style: Style = serde_json::from_str(style_json).unwrap_or_default();
    generate_json(&input, &style).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(kind: &str) -> Input {
        Input { kind: kind.into(), ..Default::default() }
    }

    #[test]
    fn payloads() {
        let mut i = input("wifi");
        i.ssid = "Café;Net".into();
        i.password = "p:a\"ss".into();
        assert_eq!(payload(&i).unwrap(), "WIFI:T:WPA;S:Café\\;Net;P:p\\:a\\\"ss;;");
        i.security = "nopass".into();
        i.hidden = true;
        assert_eq!(payload(&i).unwrap(), "WIFI:T:nopass;S:Café\\;Net;H:true;;");

        let mut c = input("contact");
        c.first = "Ada".into();
        c.last = "Lovelace".into();
        c.org = "Analytical, Inc.".into();
        c.phone = "+1 416 555 0100".into();
        let v = payload(&c).unwrap();
        assert!(v.starts_with("BEGIN:VCARD\r\nVERSION:3.0\r\nN:Lovelace;Ada;;;\r\nFN:Ada Lovelace\r\nORG:Analytical\\, Inc.\r\n"), "{}", v);
        assert!(v.ends_with("TEL;TYPE=CELL:+1 416 555 0100\r\nEND:VCARD"));

        let mut e = input("email");
        e.to = "hello@example.com".into();
        e.subject = "Hi there & welcome".into();
        assert_eq!(payload(&e).unwrap(), "mailto:hello@example.com?subject=Hi%20there%20%26%20welcome");

        let mut s = input("sms");
        s.phone = "(416) 555-0100".into();
        s.body = "On my way".into();
        assert_eq!(payload(&s).unwrap(), "SMSTO:4165550100:On my way");

        assert!(payload(&input("url")).unwrap_err().contains("Enter"));
        assert!(payload(&input("wifi")).unwrap_err().contains("network name"));
    }

    #[test]
    fn encodes() {
        let mut i = input("url");
        i.text = "https://stayintab.com".into();
        let v = generate_json(&i, &Style::default());
        assert_eq!(v["ok"], true);
        assert_eq!(v["version"], 2);
        assert_eq!(v["modules"], 25);
        let rows = v["rows"].as_array().unwrap();
        assert_eq!(rows.len(), 25);
        // Finder pattern: the top-left corner row starts with seven dark modules.
        assert!(rows[0].as_str().unwrap().starts_with("1111111"));
        assert!(v["svg"].as_str().unwrap().contains("viewBox=\"0 0 33 33\""));
        assert!(v["warnings"].as_array().unwrap().is_empty());
        // Higher correction needs a bigger code.
        let h = generate_json(&i, &Style { ecc: "H".into(), ..Default::default() });
        assert!(h["version"].as_i64().unwrap() > 2);
    }

    #[test]
    fn limits_and_warnings() {
        let mut i = input("text");
        i.text = "x".repeat(3000);
        let v = generate_json(&i, &Style { ecc: "H".into(), ..Default::default() });
        assert!(v["error"].as_str().unwrap().contains("Too much data"));
        i.text = "hello".into();
        let inv = generate_json(&i, &Style { fg: "#fff".into(), bg: "#000".into(), ..Default::default() });
        assert!(inv["warnings"][0].as_str().unwrap().contains("inverted"));
        let low = generate_json(&i, &Style { fg: "#888888".into(), bg: "#aaaaaa".into(), ..Default::default() });
        assert!(low["warnings"][0].as_str().unwrap().contains("Low contrast"));
        assert_eq!(generate_json(&i, &Style { fg: "red".into(), ..Default::default() })["ok"], false);
    }

    /// Decode the module grid with an independent decoder (rqrr) to prove it scans.
    fn scan(v: &Value) -> String {
        let rows: Vec<Vec<bool>> = v["rows"].as_array().unwrap().iter().map(|r| r.as_str().unwrap().chars().map(|c| c == '1').collect()).collect();
        let (n, scale, m) = (rows.len(), 4usize, 4usize);
        let size = (n + 2 * m) * scale;
        let mut img = rqrr::PreparedImage::prepare_from_greyscale(size, size, |x, y| {
            let (mx, my) = (x / scale, y / scale);
            let dark = mx >= m && my >= m && mx < n + m && my < n + m && rows[my - m][mx - m];
            if dark { 0 } else { 255 }
        });
        let grids = img.detect_grids();
        assert_eq!(grids.len(), 1);
        grids[0].decode().unwrap().1
    }

    #[test]
    fn codes_scan_back() {
        for (kind, text) in [("url", "https://stayintab.com/qr-code-generator/"), ("text", "Hello, Zoë! 你好 – 1234")] {
            let mut i = input(kind);
            i.text = text.into();
            for ecc in ["L", "M", "Q", "H"] {
                assert_eq!(scan(&generate_json(&i, &Style { ecc: ecc.into(), ..Default::default() })), text);
            }
        }
        let mut w = input("wifi");
        w.ssid = "Home".into();
        w.password = "correct-horse".into();
        assert_eq!(scan(&generate_json(&w, &Style::default())), "WIFI:T:WPA;S:Home;P:correct-horse;;");
        let mut long = input("text");
        long.text = "A".repeat(1500);
        assert_eq!(scan(&generate_json(&long, &Style::default())).len(), 1500);
    }
}
