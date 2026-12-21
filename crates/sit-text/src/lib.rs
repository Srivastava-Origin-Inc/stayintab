//! Counts for the word counter: words, characters, sentences, paragraphs, reading time,
//! keyword density, readability, SMS segments and common length limits.
//!
//! Words and sentences follow Unicode text segmentation (UAX #29), so accented words,
//! contractions and numbers like 3.5 count as one word, and Chinese or Japanese characters
//! count one word each, as most word processors do.

use serde_json::{json, Value};
use std::collections::HashMap;
use unicode_segmentation::UnicodeSegmentation;
use wasm_bindgen::prelude::*;

/// Average silent reading speed for non-fiction in English, words per minute (Brysbaert, 2019).
pub const READ_WPM: f64 = 238.0;
/// A typical presentation speaking pace, words per minute.
pub const SPEAK_WPM: f64 = 140.0;

const STOP: &[&str] = &[
    "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are", "as", "at", "be", "because",
    "been", "before", "being", "below", "between", "both", "but", "by", "can", "could", "did", "do", "does", "doing", "down",
    "during", "each", "few", "for", "from", "further", "had", "has", "have", "having", "he", "her", "here", "hers", "herself",
    "him", "himself", "his", "how", "i", "if", "in", "into", "is", "it", "its", "itself", "just", "me", "more", "most", "my",
    "myself", "no", "nor", "not", "now", "of", "off", "on", "once", "only", "or", "other", "our", "ours", "ourselves", "out",
    "over", "own", "same", "she", "should", "so", "some", "such", "than", "that", "the", "their", "theirs", "them",
    "themselves", "then", "there", "these", "they", "this", "those", "through", "to", "too", "under", "until", "up", "very",
    "was", "we", "were", "what", "when", "where", "which", "while", "who", "whom", "why", "will", "with", "would", "you",
    "your", "yours", "yourself", "yourselves", "also", "may", "might", "must", "shall", "us", "it's", "i'm", "don't",
    "can't", "won't", "isn't", "aren't", "wasn't", "weren't", "that's", "there's", "you're", "we're", "they're", "let's",
];

fn is_word(w: &str) -> bool {
    w.chars().any(|c| c.is_alphanumeric())
}

fn is_cjk(c: char) -> bool {
    matches!(c as u32, 0x3040..=0x30FF | 0x3400..=0x4DBF | 0x4E00..=0x9FFF | 0xF900..=0xFAFF | 0xAC00..=0xD7AF | 0x20000..=0x2FA1F)
}

/// English syllable estimate: vowel groups, minus a silent final e, at least one.
pub fn syllables(word: &str) -> usize {
    let w: Vec<char> = word.to_lowercase().chars().filter(|c| c.is_ascii_alphabetic()).collect();
    if w.is_empty() {
        return 0;
    }
    if w.len() <= 3 {
        return 1;
    }
    let vowel = |c: char| "aeiouy".contains(c);
    let mut n = 0;
    let mut prev = false;
    for &c in &w {
        let v = vowel(c);
        if v && !prev {
            n += 1;
        }
        prev = v;
    }
    let s: String = w.iter().collect();
    if s.ends_with('e') && !s.ends_with("le") && !s.ends_with("ee") && n > 1 {
        n -= 1;
    }
    if s.ends_with("ed") && !s.ends_with("ted") && !s.ends_with("ded") && n > 1 {
        n -= 1;
    }
    n.max(1)
}

/// Characters in the GSM 03.38 basic set (1 unit) and its extension table (2 units).
const GSM_BASIC: &str = "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM_EXT: &str = "^{}\\[~]|€\u{0C}";

/// SMS encoding and number of message parts a phone would send.
pub fn sms(text: &str) -> (String, usize, usize) {
    let mut units = 0usize;
    let mut gsm = true;
    for c in text.chars() {
        if GSM_BASIC.contains(c) {
            units += 1;
        } else if GSM_EXT.contains(c) {
            units += 2;
        } else {
            gsm = false;
            break;
        }
    }
    if gsm {
        let parts = if units <= 160 { 1 } else { units.div_ceil(153) };
        return ("GSM-7".into(), units, parts);
    }
    // UCS-2: characters outside the basic plane take two code units.
    let units: usize = text.chars().map(|c| c.len_utf16()).sum();
    let parts = if units <= 70 { 1 } else { units.div_ceil(67) };
    ("Unicode (UCS-2)".into(), units, parts)
}

pub fn count_json(text: &str) -> Value {
    let words: Vec<&str> = text.unicode_words().filter(|w| is_word(w)).collect();
    let n_words = words.len();
    let graphemes = text.graphemes(true).count();
    let no_space = text.graphemes(true).filter(|g| !g.chars().all(char::is_whitespace)).count();
    let letters = text.chars().filter(|c| c.is_alphabetic()).count();
    let cjk = text.chars().filter(|&c| is_cjk(c)).count();
    // A single line break inside a sentence (wrapped text) is not a sentence end; a blank line is.
    let joined = text.replace("\r\n", "\n").replace("\n\n", "\u{2029}").replace('\n', " ");
    let sentences = joined.unicode_sentences().filter(|s| is_word(s)).count();
    let paragraphs = text.split("\n\n").flat_map(|b| b.split("\r\n\r\n")).filter(|p| is_word(p)).count();
    let lines = if text.is_empty() { 0 } else { text.lines().count() };

    let mut freq: HashMap<String, usize> = HashMap::new();
    let mut pairs: HashMap<String, usize> = HashMap::new();
    let lower: Vec<String> = words.iter().map(|w| w.to_lowercase().replace('’', "'")).collect();
    for w in &lower {
        *freq.entry(w.clone()).or_default() += 1;
    }
    for p in lower.windows(2) {
        if !STOP.contains(&p[0].as_str()) && !STOP.contains(&p[1].as_str()) && p[0].chars().count() > 1 && p[1].chars().count() > 1 {
            *pairs.entry(format!("{} {}", p[0], p[1])).or_default() += 1;
        }
    }
    let unique = freq.len();
    let top = |m: &HashMap<String, usize>, keep: &dyn Fn(&str) -> bool, min: usize| -> Vec<Value> {
        let mut v: Vec<(&String, &usize)> = m.iter().filter(|(k, &c)| c >= min && keep(k)).collect();
        v.sort_by(|a, b| b.1.cmp(a.1).then(a.0.cmp(b.0)));
        v.into_iter()
            .take(10)
            .map(|(k, &c)| json!({ "term": k, "count": c, "pct": (c as f64 * 1000.0 / n_words.max(1) as f64).round() / 10.0 }))
            .collect()
    };
    let keywords = top(&freq, &|k| !STOP.contains(&k) && k.chars().count() > 1 && k.chars().any(char::is_alphabetic), 1);
    let phrases = top(&pairs, &|_| true, 2);

    let longest = words.iter().max_by_key(|w| w.chars().count()).map(|w| w.to_string()).unwrap_or_default();
    let avg_word = if n_words > 0 { words.iter().map(|w| w.chars().count()).sum::<usize>() as f64 / n_words as f64 } else { 0.0 };
    let avg_sentence = if sentences > 0 { n_words as f64 / sentences as f64 } else { 0.0 };

    // Flesch scores only mean something for English prose of a few sentences.
    let latin = words.iter().filter(|w| w.chars().all(|c| c.is_ascii_alphabetic() || c == '\'' || c == '’')).count();
    let readability = if n_words >= 30 && sentences >= 2 && latin * 10 >= n_words * 8 {
        let syl: usize = words.iter().map(|w| syllables(w)).sum();
        let wps = n_words as f64 / sentences as f64;
        let spw = syl as f64 / n_words as f64;
        let ease = (206.835 - 1.015 * wps - 84.6 * spw).clamp(0.0, 100.0);
        let grade = (0.39 * wps + 11.8 * spw - 15.59).max(0.0);
        let label = match ease as u32 {
            90..=100 => "Very easy",
            80..=89 => "Easy",
            70..=79 => "Fairly easy",
            60..=69 => "Plain English",
            50..=59 => "Fairly difficult",
            30..=49 => "Difficult",
            _ => "Very difficult",
        };
        json!({ "ease": (ease * 10.0).round() / 10.0, "grade": (grade * 10.0).round() / 10.0, "label": label, "syllables": syl })
    } else {
        Value::Null
    };

    let (enc, units, parts) = sms(text);
    let limits = [
        ("X (Twitter) post", 280usize),
        ("SEO title", 60),
        ("Meta description", 155),
        ("YouTube title", 100),
        ("Instagram caption", 2200),
        ("LinkedIn post", 3000),
    ];
    let limits: Vec<Value> = limits.iter().map(|(name, max)| json!({ "name": name, "max": max, "used": graphemes, "left": *max as i64 - graphemes as i64 })).collect();

    json!({
        "words": n_words,
        "characters": graphemes,
        "characters_no_spaces": no_space,
        "letters": letters,
        "cjk": cjk,
        "bytes": text.len(),
        "sentences": sentences,
        "paragraphs": paragraphs,
        "lines": lines,
        "unique_words": unique,
        "avg_word_length": (avg_word * 10.0).round() / 10.0,
        "avg_sentence_words": (avg_sentence * 10.0).round() / 10.0,
        "longest_word": longest,
        "reading_seconds": (n_words as f64 / READ_WPM * 60.0).round(),
        "speaking_seconds": (n_words as f64 / SPEAK_WPM * 60.0).round(),
        "keywords": keywords,
        "phrases": phrases,
        "readability": readability,
        "sms": { "encoding": enc, "units": units, "parts": if text.is_empty() { 0 } else { parts } },
        "limits": limits,
    })
}

#[wasm_bindgen]
pub fn count(text: &str) -> String {
    count_json(text).to_string()
}

/// Text with letter case changed: "upper", "lower", "title", "sentence".
#[wasm_bindgen]
pub fn change_case(text: &str, mode: &str) -> String {
    match mode {
        "upper" => text.to_uppercase(),
        "lower" => text.to_lowercase(),
        "title" => {
            let small = ["a", "an", "and", "as", "at", "but", "by", "for", "in", "nor", "of", "on", "or", "the", "to", "up", "via"];
            let mut out = String::with_capacity(text.len());
            let mut first = true;
            for piece in text.split_word_bounds() {
                if is_word(piece) {
                    let l = piece.to_lowercase();
                    if !first && small.contains(&l.as_str()) {
                        out.push_str(&l);
                    } else {
                        let mut c = l.chars();
                        if let Some(f) = c.next() {
                            out.extend(f.to_uppercase());
                            out.push_str(c.as_str());
                        }
                    }
                    first = false;
                } else {
                    if piece.contains(['.', '!', '?', ':', '\n']) {
                        first = true;
                    }
                    out.push_str(piece);
                }
            }
            out
        }
        "sentence" => {
            let mut out = String::with_capacity(text.len());
            for s in text.split_sentence_bounds() {
                let l = s.to_lowercase();
                let mut done = false;
                for ch in l.chars() {
                    if !done && ch.is_alphabetic() {
                        out.extend(ch.to_uppercase());
                        done = true;
                    } else {
                        out.push(ch);
                    }
                }
            }
            // Keep "I" capital on its own.
            out.split_word_bounds().map(|w| if w == "i" { "I" } else { w }).collect()
        }
        _ => text.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn basic_counts() {
        let t = "The quick brown fox jumps over the lazy dog. It's 3.5 km to the café!\n\nNew paragraph, new line\nhere.";
        let v = count_json(t);
        // The quick brown fox jumps over the lazy dog (9) It's 3.5 km to the café (6) New paragraph new line here (5)
        assert_eq!(v["words"], 20);
        assert_eq!(v["sentences"], 3);
        assert_eq!(v["paragraphs"], 2);
        assert_eq!(v["lines"], 4);
        assert_eq!(v["characters"], t.chars().count());
        assert_eq!(v["characters_no_spaces"], t.chars().filter(|c| !c.is_whitespace()).count());
        assert_eq!(v["longest_word"], "paragraph");
        let empty = count_json("");
        assert_eq!(empty["words"], 0);
        assert_eq!(empty["sms"]["parts"], 0);
        assert_eq!(empty["lines"], 0);
    }

    #[test]
    fn emoji_and_accents_are_one_character() {
        let v = count_json("👍🏽 e\u{301}");
        assert_eq!(v["characters"], 3, "thumbs-up with skin tone, space, e + combining accent");
        let cjk = count_json("你好世界");
        assert_eq!(cjk["words"], 4);
        assert_eq!(cjk["cjk"], 4);
    }

    #[test]
    fn keywords_skip_common_words() {
        let v = count_json("Ledger entries balance. The ledger must balance, and every ledger entry has a date.");
        assert_eq!(v["keywords"][0]["term"], "ledger");
        assert_eq!(v["keywords"][0]["count"], 3);
        assert_eq!(v["keywords"][1]["term"], "balance");
        assert!(v["keywords"].as_array().unwrap().iter().all(|k| k["term"] != "the" && k["term"] != "and"));
        assert!(count_json("Pay 3.5 now, 3.5 later, 2026 total.")["keywords"].as_array().unwrap().iter().all(|k| k["term"] != "3.5" && k["term"] != "2026"));
    }

    #[test]
    fn reading_time_and_readability() {
        let sentence = "The cat sat on the mat and looked at the bird. ";
        let t = sentence.repeat(10);
        let v = count_json(&t);
        assert_eq!(v["words"], 110);
        assert_eq!(v["reading_seconds"], (110.0 / READ_WPM * 60.0_f64).round());
        let r = &v["readability"];
        assert!(r["ease"].as_f64().unwrap() > 90.0, "{}", r);
        assert_eq!(r["label"], "Very easy");
        assert!(count_json("Short text.")["readability"].is_null());
    }

    #[test]
    fn syllable_estimates() {
        for (w, n) in [("cat", 1), ("table", 2), ("make", 1), ("beautiful", 3), ("readability", 5), ("jumped", 1), ("wanted", 2)] {
            assert_eq!(syllables(w), n, "{}", w);
        }
    }

    #[test]
    fn sms_segments() {
        assert_eq!(sms(&"a".repeat(160)), ("GSM-7".into(), 160, 1));
        assert_eq!(sms(&"a".repeat(161)), ("GSM-7".into(), 161, 2));
        assert_eq!(sms(&"a".repeat(306)).2, 2);
        assert_eq!(sms(&"a".repeat(307)).2, 3);
        assert_eq!(sms("price €5").1, 9, "€ takes two units");
        assert_eq!(sms(&"é".repeat(70)).0, "GSM-7", "é is in the GSM set");
        let (enc, units, parts) = sms(&format!("{}😀", "a".repeat(69)));
        assert_eq!((enc.as_str(), units, parts), ("Unicode (UCS-2)", 71, 2));
        assert_eq!(sms(&"ç".repeat(70)), ("Unicode (UCS-2)".into(), 70, 1), "lower-case ç is not in GSM-7");
    }

    #[test]
    fn case_changes() {
        assert_eq!(change_case("the lord of the rings", "title"), "The Lord of the Rings");
        assert_eq!(change_case("HELLO THERE. i THINK SO! yes", "sentence"), "Hello there. I think so! Yes");
        assert_eq!(change_case("Ab", "upper"), "AB");
    }
}
