//! Random numbers, wheel picks, coins and dice, made fairly from the browser's secure random
//! bytes (crypto.getRandomValues), plus the arithmetic behind the timer and the typing test.
//!
//! Fairness: every draw uses rejection sampling, so each outcome is exactly equally likely; a
//! plain `bytes % n` would favour small numbers whenever n does not divide 2^64.

use serde_json::{json, Value};
use std::collections::HashSet;
use wasm_bindgen::prelude::*;

/// Random bytes from the page, read eight at a time. Running out is reported, and the page
/// calls again with more.
pub struct Bytes<'a> {
    b: &'a [u8],
    at: usize,
}

#[derive(Debug, PartialEq)]
pub struct NeedMore;

impl<'a> Bytes<'a> {
    pub fn new(b: &'a [u8]) -> Self {
        Bytes { b, at: 0 }
    }
    fn u64(&mut self) -> Result<u64, NeedMore> {
        let s = self.b.get(self.at..self.at + 8).ok_or(NeedMore)?;
        self.at += 8;
        Ok(u64::from_le_bytes(s.try_into().unwrap()))
    }
    /// A whole number in 0..n (n up to 2^64), each equally likely.
    pub fn below(&mut self, n: u128) -> Result<u64, NeedMore> {
        if n <= 1 {
            return Ok(0);
        }
        if n > u64::MAX as u128 {
            return self.u64();
        }
        let n = n as u64;
        // Accept only values below the largest multiple of n; reject the rest and draw again.
        let zone = u64::MAX - (u64::MAX % n);
        loop {
            let v = self.u64()?;
            if v < zone {
                return Ok(v % n);
            }
        }
    }
}

/// A decimal written with up to `d` places, as a whole number of 10^-d units: "-1.5", 2 → -150.
fn scaled(s: &str, d: u32) -> Result<i128, String> {
    let t = s.trim().replace([',', ' ', '_'], "");
    if t.is_empty() {
        return Err("Type both ends of the range.".into());
    }
    let (neg, t) = match t.strip_prefix('-') {
        Some(r) => (true, r.to_string()),
        None => (false, t.trim_start_matches('+').to_string()),
    };
    let (int, frac) = t.split_once('.').unwrap_or((&t, ""));
    if int.is_empty() && frac.is_empty() || !int.chars().all(|c| c.is_ascii_digit()) || !frac.chars().all(|c| c.is_ascii_digit()) {
        return Err(format!("“{}” is not a number.", s.trim()));
    }
    if frac.len() > d as usize && frac[d as usize..].chars().any(|c| c != '0') {
        return Err(format!("“{}” has more decimal places than chosen.", s.trim()));
    }
    let mut f = frac.to_string();
    f.truncate(d as usize);
    while f.len() < d as usize {
        f.push('0');
    }
    let digits = format!("{}{}", if int.is_empty() { "0" } else { int }, f);
    if digits.len() > 30 {
        return Err("That number is too large.".into());
    }
    let v: i128 = digits.parse().map_err(|_| format!("“{}” is not a number.", s.trim()))?;
    Ok(if neg { -v } else { v })
}

fn unscaled(v: i128, d: u32) -> String {
    if d == 0 {
        return v.to_string();
    }
    let neg = v < 0;
    let a = v.unsigned_abs().to_string();
    let a = format!("{:0>w$}", a, w = d as usize + 1);
    let (i, f) = a.split_at(a.len() - d as usize);
    format!("{}{}.{}", if neg { "-" } else { "" }, i, f)
}

pub const MAX_COUNT: u32 = 10_000;

/// `count` numbers from `min` to `max` inclusive, with `decimals` places.
pub fn numbers(min: &str, max: &str, count: u32, unique: bool, sorted: bool, decimals: u32, r: &mut Bytes) -> Result<Result<Value, String>, NeedMore> {
    let d = decimals.min(6);
    let (lo, hi) = match (scaled(min, d), scaled(max, d)) {
        (Ok(a), Ok(b)) => (a, b),
        (Err(e), _) | (_, Err(e)) => return Ok(Err(e)),
    };
    let (lo, hi) = if lo > hi { (hi, lo) } else { (lo, hi) };
    if count == 0 || count > MAX_COUNT {
        return Ok(Err(format!("Choose between 1 and {} numbers.", MAX_COUNT)));
    }
    let span = (hi - lo) as u128 + 1;
    if span > (1u128 << 64) {
        return Ok(Err("The range is too wide; keep it within about 18 digits.".into()));
    }
    if unique && count as u128 > span {
        return Ok(Err(format!("There are only {} different numbers in that range, so {} cannot all be different.", span, count)));
    }
    let mut out: Vec<i128> = Vec::with_capacity(count as usize);
    if unique && span <= 1_000_000 && count as u128 * 4 > span {
        // Most of a small range: shuffle the start of the range (partial Fisher–Yates).
        let mut pool: Vec<i128> = (0..span as i128).map(|i| lo + i).collect();
        for i in 0..count as usize {
            let j = i + r.below((pool.len() - i) as u128)? as usize;
            pool.swap(i, j);
            out.push(pool[i]);
        }
    } else if unique {
        let mut seen = HashSet::new();
        while out.len() < count as usize {
            let v = lo + r.below(span)? as i128;
            if seen.insert(v) {
                out.push(v);
            }
        }
    } else {
        for _ in 0..count {
            out.push(lo + r.below(span)? as i128);
        }
    }
    if sorted {
        out.sort_unstable();
    }
    let sum: i128 = out.iter().sum();
    Ok(Ok(json!({ "ok": true, "numbers": out.iter().map(|v| unscaled(*v, d)).collect::<Vec<_>>(), "min": unscaled(lo, d), "max": unscaled(hi, d), "possible": span.to_string(), "sum": unscaled(sum, d) })))
}

/// A fair pick from `n` choices.
pub fn pick(n: u32, r: &mut Bytes) -> Result<u32, NeedMore> {
    Ok(r.below(n as u128)? as u32)
}

/// A random order of 0..n (Fisher–Yates).
pub fn shuffle(n: u32, r: &mut Bytes) -> Result<Vec<u32>, NeedMore> {
    let mut v: Vec<u32> = (0..n).collect();
    for i in (1..v.len()).rev() {
        let j = r.below(i as u128 + 1)? as usize;
        v.swap(i, j);
    }
    Ok(v)
}

pub fn coins(count: u32, r: &mut Bytes) -> Result<Value, NeedMore> {
    let count = count.clamp(1, 1000);
    let mut s = String::new();
    for _ in 0..count {
        s.push(if r.below(2)? == 0 { 'H' } else { 'T' });
    }
    let heads = s.chars().filter(|c| *c == 'H').count();
    Ok(json!({ "ok": true, "flips": s, "heads": heads, "tails": count as usize - heads }))
}

pub fn dice(count: u32, sides: u32, r: &mut Bytes) -> Result<Value, NeedMore> {
    let count = count.clamp(1, 100);
    let sides = sides.clamp(2, 1000);
    let mut rolls = vec![];
    for _ in 0..count {
        rolls.push(r.below(sides as u128)? as u32 + 1);
    }
    let total: u32 = rolls.iter().sum();
    Ok(json!({ "ok": true, "rolls": rolls, "total": total, "sides": sides }))
}

// ---------- Timer ----------

/// A duration typed by a person, in milliseconds: "5" (minutes), "90s", "1h 30m", "1:30"
/// (minutes:seconds), "1:02:03", "2.5 min", "1 hour 20 minutes".
pub fn parse_duration(s: &str) -> Result<u64, String> {
    let t = s.trim().to_lowercase();
    if t.is_empty() {
        return Err("Type a time, such as 5 min or 1:30.".into());
    }
    let bad = || format!("“{}” is not a time. Try 5 min, 90 s, 1h 30m or 1:30.", s.trim());
    if t.contains(':') {
        let parts: Vec<&str> = t.split(':').map(str::trim).collect();
        if parts.len() > 3 || parts.iter().any(|p| p.is_empty()) {
            return Err(bad());
        }
        let mut ms = 0f64;
        for (i, p) in parts.iter().rev().enumerate() {
            let v: f64 = p.parse().map_err(|_| bad())?;
            if v < 0.0 || (i < 2 && i + 1 < parts.len() && v >= 60.0) {
                return Err(bad());
            }
            ms += v * [1000.0, 60_000.0, 3_600_000.0][i];
        }
        return Ok(ms.round() as u64);
    }
    if let Ok(v) = t.parse::<f64>() {
        if v < 0.0 || !v.is_finite() {
            return Err(bad());
        }
        return Ok((v * 60_000.0).round() as u64);
    }
    let mut ms = 0f64;
    let mut num = String::new();
    let mut unit = String::new();
    let mut any = false;
    let mut flush = |num: &mut String, unit: &mut String| -> Result<(), String> {
        if num.is_empty() {
            return if unit.is_empty() || unit == "and" { Ok(()) } else { Err(bad()) };
        }
        let v: f64 = num.parse().map_err(|_| bad())?;
        let k = match unit.as_str() {
            "h" | "hr" | "hrs" | "hour" | "hours" => 3_600_000.0,
            "m" | "min" | "mins" | "minute" | "minutes" | "" => 60_000.0,
            "s" | "sec" | "secs" | "second" | "seconds" => 1000.0,
            _ => return Err(bad()),
        };
        ms += v * k;
        any = true;
        num.clear();
        unit.clear();
        Ok(())
    };
    for c in t.chars() {
        if c.is_ascii_digit() || c == '.' {
            if !unit.is_empty() {
                flush(&mut num, &mut unit)?;
            }
            num.push(c);
        } else if c.is_alphabetic() {
            unit.push(c);
        } else if c == ' ' || c == ',' {
            if !unit.is_empty() {
                flush(&mut num, &mut unit)?;
            }
        } else {
            return Err(bad());
        }
    }
    flush(&mut num, &mut unit)?;
    if !any {
        return Err(bad());
    }
    Ok(ms.round() as u64)
}

/// 1:05:09, 05:09 or 05:09.3 (with tenths).
pub fn format_ms(ms: u64, tenths: bool) -> String {
    let t = if tenths { ms / 100 } else { (ms + 999) / 1000 * 10 };
    let total_s = t / 10;
    let (h, m, s) = (total_s / 3600, (total_s / 60) % 60, total_s % 60);
    let base = if h > 0 { format!("{}:{:02}:{:02}", h, m, s) } else { format!("{:02}:{:02}", m, s) };
    if tenths { format!("{}.{}", base, t % 10) } else { base }
}

// ---------- Typing test ----------

/// Original passages for the typing test, written for StayInTab. Plain ASCII, so every
/// keyboard can type them.
pub const PASSAGES: &[&str] = &[
    "The bakery on the corner opens at six, and by half past the line already reaches the bus stop. Nobody seems to mind the wait. People read the chalkboard, trade guesses about the soup of the day, and watch the baker slide warm loaves onto the wire racks behind the glass.",
    "A good map does not show everything. It leaves out the clutter so that the roads, rivers and towns you need stand out clearly. Writing works the same way. The hardest part is often deciding what to cut, so that the few points that matter are easy to find and remember.",
    "Every spring the river behind our house rises a little higher than we expect. The ducks return first, then the herons, and finally the kids from down the street with their fishing rods and a bucket that never seems to hold anything but water and a few stubborn weeds.",
    "Learning to type quickly is mostly about trust. At first you look down at the keys because you do not believe your fingers know the way. With practice you stop checking, your hands find their home row, and the words start to flow from your head straight onto the screen.",
    "The train left the station exactly on time, which surprised everyone in our carriage. A man across the aisle folded his newspaper and announced that he had waited eleven years for this moment. The woman beside him laughed, offered him a biscuit, and said she had waited twelve.",
    "When you plant a tomato seedling, bury most of the stem. The buried part grows extra roots, which help the plant drink and stand firm through summer storms. Water deeply but not every day, and pinch off the small shoots that appear between the main stem and the branches.",
    "Our team keeps a list of small annoyances on the office wall. Anyone can add one, and every Friday we fix the easiest three. Last week it was a squeaky door, a printer that jammed on blue paper, and a calendar invitation that had been sent to the wrong room for a month.",
    "The museum was quiet on a rainy Tuesday afternoon. In the hall of old clocks, dozens of pendulums swung in slightly different rhythms, and every few minutes one of them chimed. A guard told me that once a year they all strike noon together, and people travel just to hear it.",
    "Cooking rice well is simple once you know the ratio. Rinse the grains until the water runs clear, add a little less than twice as much water as rice, and bring it to a boil. Then cover the pot, turn the heat down low, and resist the urge to lift the lid for fifteen minutes.",
    "The library card was the first thing I ever owned with my own name printed on it. I remember carrying it in my pocket for days, taking it out to check that it was still there. That small plastic rectangle felt like a key to every room in a very large and wonderful house.",
    "Mountain weather changes faster than most visitors expect. A clear morning can turn grey by lunch, and a light breeze can become a cold wind in minutes. Experienced hikers carry an extra layer, start early, and turn back when the clouds lower, even if the summit looks close.",
    "My grandmother wrote letters every Sunday evening. She used blue ink, thin paper and a fountain pen that had belonged to her father. Each letter began with the weather and ended with a question, so that whoever received it would feel they owed her an answer by the next week.",
    "A bicycle is one of the most efficient machines ever built. With a little effort, a rider can travel several times faster than walking while using less energy per kilometre. Keep the tyres pumped, the chain oiled and the brakes checked, and an old bike can last for decades.",
    "The city installed new benches along the harbour last summer, and they changed the whole street. Office workers now eat lunch by the water, older neighbours stop to rest on their walks, and on warm evenings musicians set up small speakers and play until the light fades.",
    "Most good ideas arrive while you are doing something else. You might be washing dishes, waiting for a bus or walking the dog when the answer to yesterday's problem suddenly appears. Keep a notebook nearby, because those ideas tend to vanish as quickly as they came.",
    "The snow started just after midnight and kept falling until dawn. By morning the cars were soft white shapes, the street signs wore tall hats, and the only sound was the scrape of shovels. Children in bright coats ran outside before breakfast, determined to build the first snowman.",
    "Before you paint a room, spend more time preparing than painting. Fill the small holes, sand the rough patches, wipe the walls clean and protect the floor. Tape the edges carefully. The painting itself then goes quickly, and the finish looks smooth instead of patchy and rushed.",
    "Octopuses are remarkable animals. They can change the colour and texture of their skin in a fraction of a second, squeeze through gaps barely larger than their eyes, and solve simple puzzles to reach food. Each of their eight arms can taste and touch what it explores.",
    "The village market sold everything from honey to hammers. One stall offered only buttons, sorted by colour into hundreds of small jars. The owner said that people rarely needed a button, but when they did, nothing else would do, and they were always glad to find the right one.",
    "Good passwords are long rather than clever. A phrase of four or five unrelated words is easier to remember and much harder to guess than a short word with a few symbols added. Use a different password for every account, and let a password manager remember them for you.",
    "The lighthouse keeper's cottage is now a small cafe. The old logbooks sit on a shelf by the window, and visitors leaf through pages of careful handwriting that record storms, passing ships and the time the lamp was lit each night for nearly a hundred years.",
    "When a meeting has no clear purpose, it tends to last twice as long as it should. Before inviting anyone, write down the one decision the meeting needs to reach. Share it in advance, keep the group small, and end early once that decision has been made.",
    "Bees visit thousands of flowers to make a single spoonful of honey. As they move from bloom to bloom, they carry pollen that helps plants produce fruit and seeds. A garden with a variety of flowering plants, from early spring to late autumn, gives them food all season.",
    "The old radio in the kitchen only picks up two stations, and both play music from before I was born. Nobody has ever suggested replacing it. On Saturday mornings it hums along while pancakes cook, and somehow the songs sound better there than anywhere else in the house.",
    "A well written recipe lists the ingredients in the order you use them. It tells you the size of the pan, the temperature of the oven and how to tell when the dish is ready, not just how long to cook it. Above all, it was tested in a real kitchen before anyone printed it.",
    "On long car journeys my family played a game with licence plates. Each person chose a letter, and the first to spot ten plates containing it won the right to choose the next snack. The game never had clear rules about ties, which led to the best arguments of the whole trip.",
    "Wooden boats need constant care. The hull is scraped and painted every year, the ropes are checked for wear, and the brass fittings are polished until they shine. Owners say the work is part of the pleasure, and that a boat looked after with patience will look after you in turn.",
    "The first time you bake bread, the dough will probably feel too sticky. Resist adding much more flour. Knead it for ten minutes, let it rest in a warm place until it doubles, then shape it gently. The smell that fills the kitchen while it bakes is reward enough for the effort.",
    "The night sky away from city lights is full of more stars than most people have ever seen. On a clear, moonless night you can see the pale band of the Milky Way, a few planets that do not twinkle, and now and then a meteor streaking briefly across the dark.",
    "Moving house teaches you how much you own. Every drawer holds something you forgot, from old keys to birthday cards to cables for devices long gone. Pack one room at a time, label every box on the side as well as the top, and keep the kettle and some mugs until the very end.",
];

pub struct Score {
    pub gross_wpm: f64,
    pub net_wpm: f64,
    pub accuracy: f64,
    pub correct: usize,
    pub errors: usize,
    pub typed: usize,
}

/// Standard typing-test arithmetic: a "word" is 5 characters, spaces included. Gross speed
/// counts everything typed; net speed takes off one word per minute for each mistake left
/// uncorrected; accuracy is the share of typed characters that match the text.
pub fn score(target: &str, typed: &str, elapsed_ms: u64) -> Score {
    let t: Vec<char> = target.chars().collect();
    let y: Vec<char> = typed.chars().collect();
    let mut correct = 0;
    let mut errors = 0;
    for (i, c) in y.iter().enumerate() {
        if t.get(i) == Some(c) {
            correct += 1;
        } else {
            errors += 1;
        }
    }
    let minutes = (elapsed_ms.max(1) as f64) / 60_000.0;
    let gross = y.len() as f64 / 5.0 / minutes;
    let net = (gross - errors as f64 / minutes).max(0.0);
    let accuracy = if y.is_empty() { 100.0 } else { correct as f64 * 100.0 / y.len() as f64 };
    Score { gross_wpm: gross, net_wpm: net, accuracy, correct, errors, typed: y.len() }
}

// ---------- wasm exports ----------

const MORE: &str = r#"{"ok":false,"more":true}"#;

#[wasm_bindgen]
pub fn random_numbers(min: &str, max: &str, count: u32, unique: bool, sorted: bool, decimals: u32, random: &[u8]) -> String {
    match numbers(min, max, count, unique, sorted, decimals, &mut Bytes::new(random)) {
        Ok(Ok(v)) => v.to_string(),
        Ok(Err(e)) => json!({ "ok": false, "error": e }).to_string(),
        Err(NeedMore) => MORE.into(),
    }
}

#[wasm_bindgen]
pub fn pick_one(n: u32, random: &[u8]) -> String {
    match pick(n, &mut Bytes::new(random)) {
        Ok(i) => json!({ "ok": true, "index": i }).to_string(),
        Err(_) => MORE.into(),
    }
}

#[wasm_bindgen]
pub fn shuffled(n: u32, random: &[u8]) -> String {
    match shuffle(n.min(100_000), &mut Bytes::new(random)) {
        Ok(v) => json!({ "ok": true, "order": v }).to_string(),
        Err(_) => MORE.into(),
    }
}

#[wasm_bindgen]
pub fn flip_coins(count: u32, random: &[u8]) -> String {
    coins(count, &mut Bytes::new(random)).map(|v| v.to_string()).unwrap_or_else(|_| MORE.into())
}

#[wasm_bindgen]
pub fn roll_dice(count: u32, sides: u32, random: &[u8]) -> String {
    dice(count, sides, &mut Bytes::new(random)).map(|v| v.to_string()).unwrap_or_else(|_| MORE.into())
}

#[wasm_bindgen]
pub fn duration(text: &str) -> String {
    match parse_duration(text) {
        Ok(ms) => json!({ "ok": true, "ms": ms, "text": format_ms(ms, false) }).to_string(),
        Err(e) => json!({ "ok": false, "error": e }).to_string(),
    }
}

#[wasm_bindgen]
pub fn clock(ms: f64, tenths: bool) -> String {
    format_ms(ms.max(0.0) as u64, tenths)
}

#[wasm_bindgen]
pub fn passage_count() -> u32 {
    PASSAGES.len() as u32
}

#[wasm_bindgen]
pub fn passage(i: u32) -> String {
    PASSAGES[i as usize % PASSAGES.len()].to_string()
}

#[wasm_bindgen]
pub fn typing_score(target: &str, typed: &str, elapsed_ms: f64) -> String {
    let s = score(target, typed, elapsed_ms.max(0.0) as u64);
    json!({ "gross_wpm": s.gross_wpm, "net_wpm": s.net_wpm, "accuracy": s.accuracy, "correct": s.correct, "errors": s.errors, "typed": s.typed }).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Deterministic bytes for tests (SplitMix64).
    fn bytes(seed: u64, n: usize) -> Vec<u8> {
        let mut s = seed;
        let mut out = vec![];
        while out.len() < n {
            s = s.wrapping_add(0x9E37_79B9_7F4A_7C15);
            let mut z = s;
            z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
            z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
            out.extend_from_slice(&(z ^ (z >> 31)).to_le_bytes());
        }
        out
    }

    #[test]
    fn rejection_is_fair_and_exact() {
        // n = 3 does not divide 2^64: values at the very top of the range must be rejected.
        let top = u64::MAX.to_le_bytes();
        let mut b = top.to_vec();
        b.extend_from_slice(&7u64.to_le_bytes());
        assert_eq!(Bytes::new(&b).below(3), Ok(1));
        // Even spread over many draws.
        let raw = bytes(42, 8 * 60_000);
        let mut r = Bytes::new(&raw);
        let mut counts = [0usize; 6];
        for _ in 0..60_000 {
            counts[r.below(6).unwrap() as usize] += 1;
        }
        for c in counts {
            assert!((9_400..10_600).contains(&c), "{:?}", counts);
        }
        assert_eq!(Bytes::new(&[1, 2, 3]).below(10), Err(NeedMore));
    }

    #[test]
    fn number_ranges() {
        let raw = bytes(1, 100_000);
        let v = numbers("1", "10", 10, true, true, 0, &mut Bytes::new(&raw)).unwrap().unwrap();
        assert_eq!(v["numbers"], json!(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]));
        let v = numbers("-5", "5", 500, false, false, 0, &mut Bytes::new(&raw)).unwrap().unwrap();
        let ns: Vec<i64> = v["numbers"].as_array().unwrap().iter().map(|x| x.as_str().unwrap().parse().unwrap()).collect();
        assert!(ns.iter().all(|n| (-5..=5).contains(n)) && ns.contains(&-5) && ns.contains(&5));
        let v = numbers("0", "1", 20, false, false, 2, &mut Bytes::new(&raw)).unwrap().unwrap();
        assert!(v["numbers"].as_array().unwrap().iter().all(|x| x.as_str().unwrap().len() == 4));
        let v = numbers("1", "1000000000000", 50, true, false, 0, &mut Bytes::new(&raw)).unwrap().unwrap();
        assert_eq!(v["numbers"].as_array().unwrap().len(), 50);
        assert!(numbers("1", "5", 6, true, false, 0, &mut Bytes::new(&raw)).unwrap().unwrap_err().contains("only 5 different"));
        assert!(numbers("a", "5", 1, false, false, 0, &mut Bytes::new(&raw)).unwrap().is_err());
        assert!(numbers("1", "5", 1, false, false, 0, &mut Bytes::new(&[])).is_err());
        // Reversed ends are accepted.
        let v = numbers("9", "3", 1, false, false, 0, &mut Bytes::new(&raw)).unwrap().unwrap();
        assert_eq!(v["min"], "3");
        // The full 64-bit range.
        assert!(numbers("-9223372036854775808", "9223372036854775807", 3, false, false, 0, &mut Bytes::new(&raw)).unwrap().is_ok());
    }

    #[test]
    fn coins_dice_shuffle() {
        let raw = bytes(9, 10_000);
        let c = coins(100, &mut Bytes::new(&raw)).unwrap();
        assert_eq!(c["heads"].as_u64().unwrap() + c["tails"].as_u64().unwrap(), 100);
        let d = dice(3, 6, &mut Bytes::new(&raw)).unwrap();
        let rolls: Vec<u64> = d["rolls"].as_array().unwrap().iter().map(|x| x.as_u64().unwrap()).collect();
        assert!(rolls.iter().all(|r| (1..=6).contains(r)));
        assert_eq!(d["total"].as_u64().unwrap(), rolls.iter().sum::<u64>());
        let mut s = shuffle(20, &mut Bytes::new(&raw)).unwrap();
        s.sort();
        assert_eq!(s, (0..20).collect::<Vec<_>>());
    }

    #[test]
    fn durations() {
        assert_eq!(parse_duration("5"), Ok(300_000));
        assert_eq!(parse_duration("90s"), Ok(90_000));
        assert_eq!(parse_duration("1h 30m"), Ok(5_400_000));
        assert_eq!(parse_duration("1 hour 20 minutes"), Ok(4_800_000));
        assert_eq!(parse_duration("2.5 min"), Ok(150_000));
        assert_eq!(parse_duration("1:30"), Ok(90_000));
        assert_eq!(parse_duration("1:02:03"), Ok(3_723_000));
        assert!(parse_duration("1:75").is_err());
        assert!(parse_duration("soon").is_err());
        assert!(parse_duration("").is_err());
        assert_eq!(format_ms(3_723_000, false), "1:02:03");
        assert_eq!(format_ms(65_400, true), "01:05.4");
        // A countdown shows 00:01 until the last moment, never 00:00 early.
        assert_eq!(format_ms(200, false), "00:01");
        assert_eq!(format_ms(0, false), "00:00");
    }

    #[test]
    fn typing() {
        let target = "The quick brown fox";
        // 60 characters in one minute = 12 words per minute.
        let s = score(&target.repeat(4)[..60], &target.repeat(4)[..60], 60_000);
        assert_eq!(s.gross_wpm, 12.0);
        assert_eq!(s.net_wpm, 12.0);
        assert_eq!(s.accuracy, 100.0);
        let s = score("abcde abcde", "abxde abcdf", 30_000);
        assert_eq!(s.errors, 2);
        assert_eq!(s.typed, 11);
        assert!((s.gross_wpm - 4.4).abs() < 1e-9);
        assert!((s.net_wpm - 0.4).abs() < 1e-9);
        assert!((s.accuracy - 900.0 / 11.0).abs() < 1e-9);
        for p in PASSAGES {
            assert!(p.is_ascii(), "{}", p);
            assert!(p.split_whitespace().count() >= 45, "{}", p);
        }
        assert_eq!(PASSAGES.len(), 30);
    }
}
