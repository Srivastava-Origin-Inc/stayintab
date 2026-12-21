//! Password and passphrase generator, and a strength estimate for a password you type.
//!
//! The engine never makes its own randomness: the page passes bytes from the browser's
//! cryptographic generator (crypto.getRandomValues), and every choice is made from them
//! without modulo bias (rejection sampling). Tests pass fixed bytes.
//!
//! Passphrase words come from the EFF Large Wordlist (7,776 words), © Electronic Frontier
//! Foundation, CC BY 3.0 US: https://www.eff.org/dice

use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::HashSet;
use std::sync::OnceLock;
use wasm_bindgen::prelude::*;

const WORDS_TXT: &str = include_str!("../data/eff_large_wordlist.txt");
const LOWER: &str = "abcdefghijklmnopqrstuvwxyz";
const UPPER: &str = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS: &str = "0123456789";
pub const DEFAULT_SYMBOLS: &str = "!@#$%^&*()-_=+[]{};:,.?/~";
const AMBIGUOUS: &str = "Il1O0o|`'\"";

fn words() -> &'static Vec<&'static str> {
    static W: OnceLock<Vec<&'static str>> = OnceLock::new();
    W.get_or_init(|| WORDS_TXT.lines().map(str::trim).filter(|w| !w.is_empty()).collect())
}

fn word_set() -> &'static HashSet<&'static str> {
    static S: OnceLock<HashSet<&'static str>> = OnceLock::new();
    S.get_or_init(|| words().iter().copied().collect())
}

struct Rng<'a> {
    bytes: &'a [u8],
    pos: usize,
}

impl<'a> Rng<'a> {
    fn u32(&mut self) -> Result<u32, String> {
        if self.pos + 4 > self.bytes.len() {
            return Err("need more random bytes".into());
        }
        let b = &self.bytes[self.pos..self.pos + 4];
        self.pos += 4;
        Ok(u32::from_le_bytes([b[0], b[1], b[2], b[3]]))
    }
    /// Uniform integer in 0..n, without modulo bias.
    fn below(&mut self, n: u32) -> Result<u32, String> {
        let zone = u32::MAX - (u32::MAX % n + 1) % n;
        loop {
            let x = self.u32()?;
            if x <= zone {
                return Ok(x % n);
            }
        }
    }
}

#[derive(Deserialize)]
#[serde(default)]
pub struct PwOpts {
    pub length: u32,
    pub count: u32,
    pub lower: bool,
    pub upper: bool,
    pub digits: bool,
    pub symbols: bool,
    pub symbol_set: String,
    pub avoid_ambiguous: bool,
    pub require_each: bool,
}

impl Default for PwOpts {
    fn default() -> Self {
        PwOpts { length: 20, count: 1, lower: true, upper: true, digits: true, symbols: true, symbol_set: DEFAULT_SYMBOLS.into(), avoid_ambiguous: false, require_each: true }
    }
}

fn bits(pool: usize, n: u32) -> f64 {
    n as f64 * (pool as f64).log2()
}

pub fn generate_passwords(o: &PwOpts, random: &[u8]) -> Result<Value, String> {
    if !(4..=256).contains(&o.length) {
        return Err("Length must be 4 to 256.".into());
    }
    let count = o.count.clamp(1, 100);
    let keep = |s: &str| -> Vec<char> {
        let mut v: Vec<char> = s.chars().filter(|c| !(o.avoid_ambiguous && AMBIGUOUS.contains(*c))).collect();
        v.dedup();
        v
    };
    let mut sets: Vec<Vec<char>> = vec![];
    if o.lower { sets.push(keep(LOWER)); }
    if o.upper { sets.push(keep(UPPER)); }
    if o.digits { sets.push(keep(DIGITS)); }
    if o.symbols {
        let mut seen = HashSet::new();
        let s: Vec<char> = keep(&o.symbol_set).into_iter().filter(|c| !c.is_alphanumeric() && !c.is_whitespace() && seen.insert(*c)).collect();
        if s.is_empty() {
            return Err("The symbol list is empty.".into());
        }
        sets.push(s);
    }
    if sets.is_empty() {
        return Err("Choose at least one kind of character.".into());
    }
    if o.require_each && (o.length as usize) < sets.len() {
        return Err("The password is too short to include every chosen kind of character.".into());
    }
    let pool: Vec<char> = sets.iter().flatten().copied().collect();
    let mut rng = Rng { bytes: random, pos: 0 };
    let mut out = vec![];
    for _ in 0..count {
        let mut tries = 0;
        loop {
            let mut p = String::new();
            for _ in 0..o.length {
                p.push(pool[rng.below(pool.len() as u32)? as usize]);
            }
            tries += 1;
            if !o.require_each || sets.iter().all(|s| p.chars().any(|c| s.contains(&c))) || tries > 1000 {
                out.push(p);
                break;
            }
        }
    }
    let b = bits(pool.len(), o.length);
    Ok(json!({ "ok": true, "items": out, "bits": (b * 10.0).round() / 10.0, "pool": pool.len(), "rating": rating(b) }))
}

#[derive(Deserialize)]
#[serde(default)]
pub struct PhraseOpts {
    pub words: u32,
    pub count: u32,
    pub separator: String,
    pub capitalize: bool,
    pub number: bool,
}

impl Default for PhraseOpts {
    fn default() -> Self {
        PhraseOpts { words: 6, count: 1, separator: "-".into(), capitalize: false, number: false }
    }
}

pub fn generate_passphrases(o: &PhraseOpts, random: &[u8]) -> Result<Value, String> {
    if !(3..=20).contains(&o.words) {
        return Err("Choose 3 to 20 words.".into());
    }
    if o.separator.chars().count() > 3 {
        return Err("Use a separator of up to 3 characters.".into());
    }
    let list = words();
    let mut rng = Rng { bytes: random, pos: 0 };
    let mut out = vec![];
    for _ in 0..o.count.clamp(1, 100) {
        let mut ws: Vec<String> = vec![];
        for _ in 0..o.words {
            let w = list[rng.below(list.len() as u32)? as usize];
            ws.push(if o.capitalize { let mut c = w.chars(); c.next().unwrap().to_uppercase().collect::<String>() + c.as_str() } else { w.to_string() });
        }
        if o.number {
            let at = rng.below(o.words)? as usize;
            let d = rng.below(10)?;
            ws[at].push_str(&d.to_string());
        }
        out.push(ws.join(&o.separator));
    }
    let mut b = o.words as f64 * (list.len() as f64).log2();
    if o.number {
        b += 10f64.log2() + (o.words as f64).log2();
    }
    Ok(json!({ "ok": true, "items": out, "bits": (b * 10.0).round() / 10.0, "list_size": list.len(), "rating": rating(b) }))
}

fn rating(b: f64) -> &'static str {
    match b {
        x if x < 28.0 => "very weak",
        x if x < 36.0 => "weak",
        x if x < 60.0 => "fair",
        x if x < 80.0 => "strong",
        _ => "very strong",
    }
}

// ---------- strength of a typed password ----------

/// A few passwords that top every breach list. A match makes the estimate near zero.
const COMMON: &[&str] = &[
    "password", "123456", "12345678", "123456789", "1234567890", "qwerty", "qwertyuiop", "letmein", "admin", "welcome",
    "iloveyou", "monkey", "dragon", "football", "baseball", "abc123", "111111", "000000", "master", "sunshine",
    "princess", "trustno1", "login", "starwars", "shadow", "superman", "michael", "freedom", "whatever", "hello",
    "secret", "changeme", "default", "summer", "winter", "spring", "autumn", "access", "flower", "computer",
];

const ROWS: &[&str] = &["qwertyuiop", "asdfghjkl", "zxcvbnm", "1234567890", "abcdefghijklmnopqrstuvwxyz"];

fn unleet(c: char) -> char {
    match c {
        '0' => 'o',
        '1' | '!' => 'i',
        '3' => 'e',
        '4' | '@' => 'a',
        '5' | '$' => 's',
        '7' => 't',
        '8' => 'b',
        '9' => 'g',
        c => c.to_ascii_lowercase(),
    }
}

fn pool_size(p: &str) -> usize {
    let mut n = 0;
    if p.chars().any(|c| c.is_ascii_lowercase()) { n += 26; }
    if p.chars().any(|c| c.is_ascii_uppercase()) { n += 26; }
    if p.chars().any(|c| c.is_ascii_digit()) { n += 10; }
    if p.chars().any(|c| c.is_ascii_punctuation() || c == ' ') { n += 33; }
    if p.chars().any(|c| !c.is_ascii()) { n += 100; }
    n.max(1)
}

pub fn strength_json(p: &str) -> Value {
    let chars: Vec<char> = p.chars().collect();
    let n = chars.len();
    if n == 0 {
        return json!({ "ok": true, "bits": 0, "rating": "empty", "findings": [] });
    }
    let pool = pool_size(p);
    let per_char = (pool as f64).log2();
    let plain: Vec<char> = chars.iter().map(|c| c.to_ascii_lowercase()).collect();
    let leet: Vec<char> = chars.iter().map(|&c| unleet(c)).collect();
    let mut findings: Vec<String> = vec![];
    let mut total = 0.0;
    let mut i = 0;
    let mut after_word = false;
    let s_of = |v: &[char]| v.iter().collect::<String>();
    while i < n {
        // Common password, possibly with letter swaps.
        if let Some((len, w)) = (4..=(n - i).min(12)).rev().find_map(|l| {
            let w = s_of(&leet[i..i + l]);
            COMMON.contains(&w.as_str()).then_some((l, w))
        }) {
            total += 4.0;
            findings.push(format!("“{}” is one of the most common passwords{}", s_of(&chars[i..i + len]), if s_of(&plain[i..i + len]) != w { " (letter swaps such as 4 for a do not help)" } else { "" }));
            i += len;
            continue;
        }
        // Dictionary word of 4+ letters.
        if let Some(len) = (4..=(n - i).min(9)).rev().find(|&l| word_set().contains(s_of(&leet[i..i + l]).as_str())) {
            total += 12.9 + if chars[i..i + len].iter().any(|c| c.is_ascii_uppercase()) { 1.0 } else { 0.0 };
            findings.push(format!("“{}” is a dictionary word", s_of(&chars[i..i + len])));
            i += len;
            after_word = true;
            continue;
        }
        // A separator between words adds little: attackers try the usual ones.
        if after_word && (chars[i] == ' ' || chars[i].is_ascii_punctuation()) {
            total += 2.0;
            after_word = false;
            i += 1;
            continue;
        }
        // Run of 3+ along the keyboard or alphabet, either direction.
        let mut run = 1;
        while i + run < n {
            let a = plain[i + run - 1];
            let b = plain[i + run];
            let fwd = ROWS.iter().any(|r| r.find(a).zip(r.find(b)).map_or(false, |(x, y)| y == x + 1 || x == y + 1));
            if !fwd {
                break;
            }
            run += 1;
        }
        if run >= 3 {
            total += 5.0;
            findings.push(format!("“{}” is a sequence", s_of(&chars[i..i + run])));
            i += run;
            continue;
        }
        // Repeated character.
        let mut rep = 1;
        while i + rep < n && chars[i + rep] == chars[i] {
            rep += 1;
        }
        if rep >= 3 {
            total += per_char + 3.0;
            findings.push(format!("“{}” repeats one character", s_of(&chars[i..i + rep])));
            i += rep;
            continue;
        }
        // A year.
        if i + 4 <= n {
            let y = s_of(&chars[i..i + 4]);
            if let Ok(v) = y.parse::<u32>() {
                if (1900..=2039).contains(&v) {
                    total += 7.0;
                    findings.push(format!("“{}” looks like a year", y));
                    i += 4;
                    continue;
                }
            }
        }
        total += per_char;
        after_word = false;
        i += 1;
    }
    let naive = n as f64 * per_char;
    let b = total.min(naive);
    if n < 12 {
        findings.push(format!("{} characters is short; 16 or more is a good minimum for random passwords", n));
    }
    let crack = |rate: f64| -> String { human_time((2f64.powf(b) / 2.0) / rate) };
    json!({
        "ok": true,
        "length": n,
        "pool": pool,
        "bits": (b * 10.0).round() / 10.0,
        "naive_bits": (naive * 10.0).round() / 10.0,
        "rating": rating(b),
        "findings": findings,
        "crack": [
            ["Online, rate-limited (10 guesses a second)", crack(10.0)],
            ["Offline, slow hash such as bcrypt (10 thousand a second)", crack(1e4)],
            ["Offline, fast hash such as MD5 on GPUs (10 billion a second)", crack(1e10)],
        ],
    })
}

fn human_time(s: f64) -> String {
    let units = [(31_557_600.0 * 1e9, "billion years"), (31_557_600.0 * 1e6, "million years"), (31_557_600.0 * 1e3, "thousand years"), (31_557_600.0, "years"), (86_400.0, "days"), (3_600.0, "hours"), (60.0, "minutes"), (1.0, "seconds")];
    if s < 1.0 {
        return "instantly".into();
    }
    if s > 31_557_600.0 * 1e12 {
        return "longer than the universe has existed, many times over".into();
    }
    for (u, name) in units {
        if s >= u {
            let v = s / u;
            let v = if v < 10.0 { (v * 10.0).round() / 10.0 } else { v.round() };
            let name = if v == 1.0 { name.trim_end_matches('s') } else { name };
            return format!("about {} {}", v, name);
        }
    }
    "instantly".into()
}

#[wasm_bindgen]
pub fn password(opts_json: &str, random: &[u8]) -> String {
    let o: PwOpts = match serde_json::from_str(opts_json) {
        Ok(o) => o,
        Err(e) => return json!({ "ok": false, "error": e.to_string() }).to_string(),
    };
    generate_passwords(&o, random).unwrap_or_else(|e| json!({ "ok": false, "error": e })).to_string()
}

#[wasm_bindgen]
pub fn passphrase(opts_json: &str, random: &[u8]) -> String {
    let o: PhraseOpts = match serde_json::from_str(opts_json) {
        Ok(o) => o,
        Err(e) => return json!({ "ok": false, "error": e.to_string() }).to_string(),
    };
    generate_passphrases(&o, random).unwrap_or_else(|e| json!({ "ok": false, "error": e })).to_string()
}

#[wasm_bindgen]
pub fn strength(password: &str) -> String {
    strength_json(password).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rnd(n: usize, seed: u32) -> Vec<u8> {
        let mut s = seed;
        (0..n).map(|_| { s = s.wrapping_mul(1_103_515_245).wrapping_add(12_345); (s >> 16) as u8 }).collect()
    }

    #[test]
    fn wordlist() {
        assert_eq!(words().len(), 7776);
        assert_eq!(words()[0], "abacus");
        assert_eq!(words()[7775], "zoom");
    }

    #[test]
    fn passwords() {
        let o = PwOpts { length: 24, count: 5, ..Default::default() };
        let v = generate_passwords(&o, &rnd(20_000, 1)).unwrap();
        let items = v["items"].as_array().unwrap();
        assert_eq!(items.len(), 5);
        for p in items {
            let p = p.as_str().unwrap();
            assert_eq!(p.chars().count(), 24);
            assert!(p.chars().any(|c| c.is_ascii_lowercase()) && p.chars().any(|c| c.is_ascii_uppercase()) && p.chars().any(|c| c.is_ascii_digit()) && p.chars().any(|c| DEFAULT_SYMBOLS.contains(c)));
        }
        assert_eq!(v["pool"], 26 + 26 + 10 + 25);
        // 24 * log2(87) = 154.6
        assert_eq!(v["bits"], 154.6);
        let o = PwOpts { length: 12, digits: true, lower: false, upper: false, symbols: false, avoid_ambiguous: true, ..Default::default() };
        let v = generate_passwords(&o, &rnd(1000, 2)).unwrap();
        assert!(!v["items"][0].as_str().unwrap().contains(['0', '1']));
        assert_eq!(v["pool"], 8);
    }

    #[test]
    fn errors() {
        let o = PwOpts { lower: false, upper: false, digits: false, symbols: false, ..Default::default() };
        assert!(generate_passwords(&o, &rnd(100, 1)).is_err());
        let o = PwOpts { length: 3, ..Default::default() };
        assert!(generate_passwords(&o, &rnd(100, 1)).is_err());
        assert_eq!(generate_passwords(&PwOpts::default(), &[0u8; 8]).unwrap_err(), "need more random bytes");
    }

    #[test]
    fn no_modulo_bias_path() {
        // All 0xFF bytes are above the zone for most n and must be rejected, not used.
        let mut r = Rng { bytes: &[0xFF; 8], pos: 0 };
        assert!(r.below(10).is_err());
        let mut r = Rng { bytes: &[0xFF, 0xFF, 0xFF, 0xFF, 7, 0, 0, 0], pos: 0 };
        assert_eq!(r.below(10).unwrap(), 7);
    }

    #[test]
    fn passphrases() {
        let o = PhraseOpts { words: 5, count: 3, separator: " ".into(), capitalize: true, number: true };
        let v = generate_passphrases(&o, &rnd(1000, 3)).unwrap();
        for p in v["items"].as_array().unwrap() {
            let p = p.as_str().unwrap();
            assert_eq!(p.split(' ').count(), 5);
            assert_eq!(p.chars().filter(|c| c.is_ascii_digit()).count(), 1);
            assert!(p.split(' ').all(|w| w.chars().next().unwrap().is_ascii_uppercase()));
        }
        // 5 * 12.925 + log2(10) + log2(5) = 70.3
        assert_eq!(v["bits"], 70.3);
        assert_eq!(generate_passphrases(&PhraseOpts::default(), &rnd(100, 1)).unwrap()["bits"], 77.5);
    }

    #[test]
    fn strength_estimates() {
        let v = strength_json("P@ssw0rd2024!");
        assert!(v["bits"].as_f64().unwrap() < 28.0, "{}", v);
        assert!(v["findings"].to_string().contains("most common"));
        assert!(v["findings"].to_string().contains("year"));
        let v = strength_json("qwerty123");
        assert!(v["findings"].to_string().contains("most common") || v["findings"].to_string().contains("sequence"), "{}", v);
        let v = strength_json("correct-abacus-battery-staple");
        assert!(v["findings"].to_string().contains("dictionary word"));
        assert!((45.0..60.0).contains(&v["bits"].as_f64().unwrap()), "{}", v);
        let v = strength_json("kX9#vQ2!mZ7@pL4$wR8&");
        assert_eq!(v["rating"], "very strong");
        assert_eq!(strength_json("aaaaaa")["rating"], "very weak");
        assert_eq!(human_time(90.0), "about 1.5 minutes");
        assert_eq!(human_time(0.1), "instantly");
    }
}
