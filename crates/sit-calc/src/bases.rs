//! Number bases: binary, octal, decimal, hexadecimal and any base from 2 to 36, for whole numbers of
//! any length (kept as 32-bit limbs, so 200-digit numbers stay exact); and text to and from the
//! bytes that encode it (UTF-8), written in binary, octal, decimal or hex.

use serde_json::{json, Value};

const DIGITS: &[u8] = b"0123456789abcdefghijklmnopqrstuvwxyz";
/// Longest input accepted, in characters: far past any real use, short of slowing the page.
pub const MAX_LEN: usize = 5000;

fn base_name(b: u32) -> String {
    match b {
        2 => "binary".into(),
        8 => "octal".into(),
        10 => "decimal".into(),
        16 => "hexadecimal".into(),
        _ => format!("base {b}"),
    }
}

fn allowed(b: u32) -> String {
    match b {
        2 => "only 0 and 1".into(),
        8 => "0 to 7".into(),
        10 => "0 to 9".into(),
        16 => "0 to 9 and A to F".into(),
        _ if b <= 10 => format!("0 to {}", b - 1),
        _ => format!("0 to 9 and A to {}", (b'A' + (b - 11) as u8) as char),
    }
}

/// A whole number: sign and magnitude as little-endian 32-bit limbs (no trailing zero limbs).
#[derive(Debug, Clone, PartialEq)]
pub struct Num {
    pub neg: bool,
    pub limbs: Vec<u32>,
}

impl Num {
    fn is_zero(&self) -> bool {
        self.limbs.is_empty()
    }
    pub fn bits(&self) -> u32 {
        match self.limbs.last() {
            None => 0,
            Some(&top) => (self.limbs.len() as u32 - 1) * 32 + (32 - top.leading_zeros()),
        }
    }
    fn to_u128(&self) -> Option<u128> {
        if self.limbs.len() > 4 {
            return None;
        }
        Some(self.limbs.iter().rev().fold(0u128, |a, &l| (a << 32) | l as u128))
    }
}

/// Reads a number written in `base` (2 to 36), or with base 0 from its prefix: 0x hex, 0b binary,
/// 0o octal, otherwise decimal. Spaces, underscores, commas and apostrophes between digits are
/// grouping and are ignored. Returns the number and the base it was read in.
pub fn parse(input: &str, base: u32) -> Result<(Num, u32), String> {
    let s = input.trim();
    if s.is_empty() {
        return Err("Type a number.".into());
    }
    if s.chars().count() > MAX_LEN {
        return Err(format!("That is over {MAX_LEN} characters; this converter takes numbers up to that length."));
    }
    // A leading minus (hyphen or the − sign) or plus.
    let (neg, rest) = if let Some(r) = s.strip_prefix('-').or_else(|| s.strip_prefix('−')) {
        (true, r.trim_start())
    } else if let Some(r) = s.strip_prefix('+') {
        (false, r.trim_start())
    } else {
        (false, s)
    };
    let lower = rest.to_ascii_lowercase();
    let mut base = base;
    let mut body: &str = &lower;
    for (p, b) in [("0x", 16), ("0b", 2), ("0o", 8)] {
        if lower.starts_with(p) && (base == 0 || base == b) {
            base = b;
            body = &lower[2..];
            break;
        }
    }
    if base == 0 {
        base = 10;
    }
    if !(2..=36).contains(&base) {
        return Err("The base must be from 2 to 36.".into());
    }
    let mut limbs: Vec<u32> = Vec::new();
    let mut digits = 0usize;
    for ch in body.chars() {
        if matches!(ch, ' ' | '_' | ',' | '\'' | '\u{2009}' | '\u{a0}' | '\u{202f}') {
            continue;
        }
        let d = match ch {
            '0'..='9' => ch as u32 - '0' as u32,
            'a'..='z' => ch as u32 - 'a' as u32 + 10,
            _ => 36,
        };
        if d >= base {
            let shown: String = ch.to_uppercase().collect();
            return Err(if d == 36 {
                format!("“{shown}” is not a digit. {} numbers use {}.", cap(&base_name(base)), allowed(base))
            } else {
                format!("“{shown}” is not a {} digit: {} numbers use {}.", base_name(base), cap(&base_name(base)), allowed(base))
            });
        }
        digits += 1;
        // limbs = limbs * base + d
        let mut carry = d as u64;
        for l in limbs.iter_mut() {
            let t = *l as u64 * base as u64 + carry;
            *l = t as u32;
            carry = t >> 32;
        }
        if carry > 0 {
            limbs.push(carry as u32);
        }
    }
    if digits == 0 {
        return Err(format!("Type a {} number.", base_name(base)));
    }
    let neg = neg && !limbs.is_empty();
    Ok((Num { neg, limbs }, base))
}

fn cap(s: &str) -> String {
    let mut c = s.chars();
    match c.next() {
        Some(f) => f.to_uppercase().chain(c).collect(),
        None => String::new(),
    }
}

/// The magnitude written in `base`, lower-case digits, no sign.
pub fn digits(n: &Num, base: u32) -> String {
    if n.is_zero() {
        return "0".into();
    }
    let mut limbs = n.limbs.clone();
    let mut out: Vec<u8> = Vec::new();
    while !limbs.is_empty() {
        let mut rem = 0u64;
        for l in limbs.iter_mut().rev() {
            let cur = (rem << 32) | *l as u64;
            *l = (cur / base as u64) as u32;
            rem = cur % base as u64;
        }
        out.push(DIGITS[rem as usize]);
        while limbs.last() == Some(&0) {
            limbs.pop();
        }
    }
    out.reverse();
    String::from_utf8(out).unwrap()
}

/// Groups of `size` from the right, joined by `sep`.
fn group(s: &str, size: usize, sep: &str) -> String {
    let b = s.as_bytes();
    let first = b.len() % size;
    let mut parts: Vec<&str> = Vec::new();
    if first > 0 {
        parts.push(&s[..first]);
    }
    let mut i = first;
    while i < b.len() {
        parts.push(&s[i..i + size]);
        i += size;
    }
    parts.join(sep)
}

fn signed(neg: bool, s: String) -> String {
    if neg { format!("-{s}") } else { s }
}

/// Everything the converter shows for one input.
pub fn bases_json(input: &str, from: u32, extra: u32) -> Value {
    let (n, base) = match parse(input, from) {
        Ok(x) => x,
        Err(e) => return json!({ "ok": false, "error": e }),
    };
    let extra = if (2..=36).contains(&extra) { extra } else { 36 };
    let bin = digits(&n, 2);
    let hex = digits(&n, 16);
    let dec = digits(&n, 10);
    let bits = n.bits();
    // Fixed-width views, as a program would store the number: two's complement for negatives.
    let mut widths = Vec::new();
    if let Some(m) = n.to_u128() {
        for w in [8u32, 16, 32, 64] {
            let span: u128 = 1u128 << w;
            let half: u128 = 1u128 << (w - 1);
            let pattern = if n.neg {
                if m > half { continue; }
                span - m
            } else {
                if m >= span { continue; }
                m
            };
            let as_signed: i128 = if pattern >= half { pattern as i128 - span as i128 } else { pattern as i128 };
            widths.push(json!({
                "bits": w,
                "hex": group(&format!("{:0width$x}", pattern, width = (w / 4) as usize), 4, " ").to_uppercase(),
                "bin": group(&format!("{:0width$b}", pattern, width = w as usize), 4, " "),
                "unsigned": pattern.to_string(),
                "signed": as_signed.to_string(),
            }));
        }
    }
    json!({
        "ok": true,
        "from": base,
        "from_name": base_name(base),
        "negative": n.neg,
        "bin": signed(n.neg, bin.clone()),
        "bin_grouped": signed(n.neg, group(&bin, 4, " ")),
        "oct": signed(n.neg, digits(&n, 8)),
        "dec": signed(n.neg, dec.clone()),
        "dec_grouped": signed(n.neg, group(&dec, 3, ",")),
        "hex": signed(n.neg, hex.to_uppercase()),
        "hex_grouped": signed(n.neg, group(&hex.to_uppercase(), 2, " ")),
        "extra_base": extra,
        "extra": signed(n.neg, digits(&n, extra).to_uppercase()),
        "bits": bits,
        "bytes": bits.div_ceil(8),
        "digits": dec.len(),
        "widths": widths,
    })
}

// ---------------------------------------------------------------- text and bytes

fn byte_codes(bytes: &[u8], f: impl Fn(u8) -> String) -> String {
    bytes.iter().map(|&b| f(b)).collect::<Vec<_>>().join(" ")
}

/// Text to its UTF-8 bytes, written four ways.
pub fn text_encode_json(text: &str) -> Value {
    if text.chars().count() > MAX_LEN * 4 {
        return json!({ "ok": false, "error": format!("That is over {} characters.", MAX_LEN * 4) });
    }
    let b = text.as_bytes();
    json!({
        "ok": true,
        "chars": text.chars().count(),
        "bytes": b.len(),
        "bin": byte_codes(b, |x| format!("{x:08b}")),
        "hex": byte_codes(b, |x| format!("{x:02X}")),
        "dec": byte_codes(b, |x| x.to_string()),
        "oct": byte_codes(b, |x| format!("{x:03o}")),
    })
}

/// Byte codes (binary, octal, decimal or hex, separated by spaces or commas, or run together in
/// binary and hex) back to text, read as UTF-8.
pub fn text_decode_json(input: &str, base: u32) -> Value {
    match decode_bytes(input, base) {
        Err(e) => json!({ "ok": false, "error": e }),
        Ok(bytes) => {
            let text = String::from_utf8_lossy(&bytes).into_owned();
            let valid = std::str::from_utf8(&bytes).is_ok();
            json!({ "ok": true, "text": text, "bytes": bytes.len(), "valid_utf8": valid })
        }
    }
}

fn decode_bytes(input: &str, base: u32) -> Result<Vec<u8>, String> {
    if !matches!(base, 2 | 8 | 10 | 16) {
        return Err("Choose binary, octal, decimal or hex.".into());
    }
    if input.len() > MAX_LEN * 12 {
        return Err("That is too long to decode here.".into());
    }
    let mut s = input.trim().to_ascii_lowercase();
    if base == 16 {
        s = s.replace("0x", " ").replace("\\x", " ");
    } else if base == 2 {
        s = s.replace("0b", " ");
    }
    let groups: Vec<&str> = s.split(|c: char| c.is_whitespace() || c == ',' || c == ';' || c == ':' || c == '-').filter(|g| !g.is_empty()).collect();
    if groups.is_empty() {
        return Err("Type or paste the codes to turn into text.".into());
    }
    let name = base_name(base);
    let width = match base { 2 => 8, 16 => 2, _ => 3 };
    let mut out = Vec::new();
    for g in groups {
        // Only plain ASCII letters and digits can be codes; anything else (an €, a stray quote) is
        // named rather than sliced through, which would split a multibyte character.
        if let Some(bad) = g.chars().find(|c| !c.is_ascii_alphanumeric()) {
            return Err(format!("“{bad}” is not a {name} digit."));
        }
        // Binary and hex may come run together (0100100001101001, 4869): split into whole bytes.
        let chunks: Vec<&str> = if (base == 2 || base == 16) && g.len() > width {
            if g.len() % width != 0 {
                return Err(format!("“{}” is {} digits long, which is not whole bytes: {} bytes are {} digits each.", short(g), g.len(), name, width));
            }
            (0..g.len()).step_by(width).map(|i| &g[i..i + width]).collect()
        } else {
            vec![g]
        };
        for c in chunks {
            let v = u32::from_str_radix(c, base).map_err(|_| format!("“{}” is not a {name} number.", short(c)))?;
            if v > 255 {
                return Err(format!("“{}” is {v}, more than a byte holds (0 to 255).", short(c)));
            }
            out.push(v as u8);
        }
    }
    Ok(out)
}

fn short(s: &str) -> String {
    if s.chars().count() > 24 { format!("{}…", s.chars().take(24).collect::<String>()) } else { s.to_string() }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn conv(s: &str, from: u32) -> Value {
        bases_json(s, from, 36)
    }

    #[test]
    fn common_values() {
        let r = conv("255", 10);
        assert_eq!(r["bin"], "11111111");
        assert_eq!(r["oct"], "377");
        assert_eq!(r["hex"], "FF");
        assert_eq!(r["bits"], 8);
        assert_eq!(r["bytes"], 1);
        assert_eq!(conv("0", 10)["bin"], "0");
        assert_eq!(conv("0", 10)["bits"], 0);
    }

    #[test]
    fn prefixes_and_grouping() {
        assert_eq!(conv("0xFF", 0)["dec"], "255");
        assert_eq!(conv("0b1010", 0)["dec"], "10");
        assert_eq!(conv("0o17", 0)["dec"], "15");
        assert_eq!(conv("1_000_000", 0)["hex"], "F4240");
        assert_eq!(conv("1,000,000", 10)["dec_grouped"], "1,000,000");
        assert_eq!(conv("1111 0000", 2)["hex"], "F0");
        assert_eq!(conv("dead beef", 16)["dec"], "3735928559");
        // A prefix that disagrees with the chosen base is a digit error, not silently another base.
        assert_eq!(conv("0x10", 2)["ok"], false);
        assert_eq!(conv("0b11", 16)["dec"], "2833"); // 0B11 is a valid hex number
    }

    #[test]
    fn big_numbers_stay_exact() {
        let big = "123456789012345678901234567890123456789012345678901234567890";
        let r = conv(big, 10);
        let hex = r["hex"].as_str().unwrap().to_string();
        assert_eq!(conv(&hex, 16)["dec"], big);
        let two_256 = conv(&format!("1{}", "0".repeat(256)), 2);
        assert_eq!(two_256["dec"], "115792089237316195423570985008687907853269984665640564039457584007913129639936");
        assert_eq!(two_256["bits"], 257);
    }

    #[test]
    fn negative_and_twos_complement() {
        let r = conv("-1", 10);
        assert_eq!(r["bin"], "-1");
        let w = r["widths"].as_array().unwrap();
        assert_eq!(w[0]["bits"], 8);
        assert_eq!(w[0]["hex"], "FF");
        assert_eq!(w[0]["unsigned"], "255");
        assert_eq!(w[3]["hex"], "FFFF FFFF FFFF FFFF");
        // -128 fits 8 bits, -129 does not.
        assert_eq!(conv("-128", 10)["widths"][0]["bin"], "1000 0000");
        assert_eq!(conv("-129", 10)["widths"][0]["bits"], 16);
        // 0xFF read as an 8-bit signed value is -1.
        assert_eq!(conv("0xFF", 0)["widths"][0]["signed"], "-1");
        assert_eq!(conv("−5", 10)["dec"], "-5");
        assert_eq!(conv("-0", 10)["negative"], false);
    }

    #[test]
    fn other_bases() {
        assert_eq!(bases_json("35", 10, 36)["extra"], "Z");
        assert_eq!(bases_json("z", 36, 36)["dec"], "35");
        assert_eq!(bases_json("100", 3, 10)["dec"], "9");
    }

    #[test]
    fn clear_errors() {
        assert_eq!(conv("102", 2)["error"], "“2” is not a binary digit: Binary numbers use only 0 and 1.");
        assert_eq!(conv("FG", 16)["error"], "“G” is not a hexadecimal digit: Hexadecimal numbers use 0 to 9 and A to F.");
        assert_eq!(conv("1.5", 10)["error"], "“.” is not a digit. Decimal numbers use 0 to 9.");
        assert_eq!(conv("", 10)["error"], "Type a number.");
        assert_eq!(conv("0x", 0)["error"], "Type a hexadecimal number.");
        assert_eq!(conv(&"1".repeat(MAX_LEN + 1), 10)["ok"], false);
    }

    #[test]
    fn text_round_trip() {
        let e = text_encode_json("Hi é👋");
        assert_eq!(e["hex"], "48 69 20 C3 A9 F0 9F 91 8B");
        assert_eq!(e["bin"].as_str().unwrap().split(' ').next().unwrap(), "01001000");
        assert_eq!(e["chars"], 5);
        assert_eq!(e["bytes"], 9);
        for (codes, base) in [(e["hex"].as_str().unwrap(), 16), (e["bin"].as_str().unwrap(), 2), (e["dec"].as_str().unwrap(), 10), (e["oct"].as_str().unwrap(), 8)] {
            assert_eq!(text_decode_json(codes, base)["text"], "Hi é👋", "base {base}");
        }
    }

    #[test]
    fn decoding_forms() {
        assert_eq!(text_decode_json("0100100001101001", 2)["text"], "Hi");
        assert_eq!(text_decode_json("4869", 16)["text"], "Hi");
        assert_eq!(text_decode_json("0x48, 0x69", 16)["text"], "Hi");
        assert_eq!(text_decode_json("\\x48\\x69", 16)["text"], "Hi");
        assert_eq!(text_decode_json("72 105", 10)["text"], "Hi");
        assert_eq!(text_decode_json("1001000 1101001", 2)["text"], "Hi"); // 7-bit groups
        assert_eq!(text_decode_json("010010000", 2)["ok"], false);
        // Non-ASCII in a run-together group is an error, not a crash (review finding).
        assert_eq!(text_decode_json("a€", 16)["error"], "“€” is not a hexadecimal digit.");
        assert_eq!(text_decode_json("0é", 2)["ok"], false);
        assert_eq!(text_decode_json("300", 10)["error"], "“300” is 300, more than a byte holds (0 to 255).");
        let bad = text_decode_json("FF FE", 16);
        assert_eq!(bad["valid_utf8"], false);
    }
}
