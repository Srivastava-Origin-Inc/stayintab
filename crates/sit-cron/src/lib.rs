//! Cron expression explainer: parses Unix (5-field), Spring (6-field with seconds),
//! Quartz (6–7 fields, 1 = Sunday) and AWS EventBridge (6 fields with year) expressions,
//! describes them in plain English and lists the next run times.
//!
//! Run times are wall-clock times in whatever zone the caller asks about: the caller passes
//! "now" as a local date and time and gets local dates and times back, and converts them to
//! instants itself. That keeps time-zone data out of the engine.

use chrono::{Datelike, NaiveDate, NaiveDateTime, NaiveTime, Weekday};
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

const MONTHS: [&str; 12] = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS: [&str; 7] = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MON3: [&str; 12] = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DAY3: [&str; 7] = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const YEAR_MIN: u32 = 1970;
const YEAR_MAX: u32 = 2199;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Dialect {
    Unix,
    Spring,
    Quartz,
    Aws,
}

impl Dialect {
    fn name(self) -> &'static str {
        match self {
            Dialect::Unix => "Unix cron (5 fields)",
            Dialect::Spring => "Spring (6 fields, with seconds)",
            Dialect::Quartz => "Quartz (seconds first, 1 = Sunday)",
            Dialect::Aws => "AWS EventBridge (year last, 1 = Sunday)",
        }
    }
    fn id(self) -> &'static str {
        match self {
            Dialect::Unix => "unix",
            Dialect::Spring => "spring",
            Dialect::Quartz => "quartz",
            Dialect::Aws => "aws",
        }
    }
    /// Day-of-week numbering: Unix and Spring use 0–7 with 0 and 7 = Sunday; Quartz and
    /// AWS use 1–7 with 1 = Sunday.
    fn sunday_is_one(self) -> bool {
        matches!(self, Dialect::Quartz | Dialect::Aws)
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Kind {
    Second,
    Minute,
    Hour,
    Dom,
    Month,
    Dow,
    Year,
}

impl Kind {
    fn label(self) -> &'static str {
        match self {
            Kind::Second => "Second",
            Kind::Minute => "Minute",
            Kind::Hour => "Hour",
            Kind::Dom => "Day of month",
            Kind::Month => "Month",
            Kind::Dow => "Day of week",
            Kind::Year => "Year",
        }
    }
    fn bounds(self, d: Dialect) -> (u32, u32) {
        match self {
            Kind::Second | Kind::Minute => (0, 59),
            Kind::Hour => (0, 23),
            Kind::Dom => (1, 31),
            Kind::Month => (1, 12),
            Kind::Dow => if d.sunday_is_one() { (1, 7) } else { (0, 7) },
            Kind::Year => (YEAR_MIN, YEAR_MAX),
        }
    }
    fn unit(self) -> (&'static str, &'static str) {
        match self {
            Kind::Second => ("second", "seconds"),
            Kind::Minute => ("minute", "minutes"),
            Kind::Hour => ("hour", "hours"),
            Kind::Dom => ("day", "days"),
            Kind::Month => ("month", "months"),
            Kind::Dow => ("day of the week", "days of the week"),
            Kind::Year => ("year", "years"),
        }
    }
}

/// One comma-separated part of a field.
#[derive(Clone, Debug, PartialEq)]
enum Item {
    Any,                               // * or ?
    Range(u32, u32, u32, bool),        // start, end, step, started from *
    LastDay(u32),                      // L or L-n (days before the last day)
    NearestWeekday(u32),               // 15W
    LastWeekday,                       // LW
    NthDow(u32, u32),                  // dow (0 = Sunday) # n
    LastDow(u32),                      // dow (0 = Sunday) L
}

#[derive(Clone, Debug)]
struct Field {
    kind: Kind,
    raw: String,
    items: Vec<Item>,
    /// Bit set of plain values (for Dow, 0 = Sunday … 6 = Saturday).
    set: Vec<bool>,
    /// Vixie cron rule: the field counts as unrestricted when it starts with * (or is ?).
    star: bool,
    question: bool,
}

pub struct Cron {
    dialect: Dialect,
    reboot: bool,
    macro_used: Option<String>,
    fields: Vec<Field>,
}

fn err<T>(s: impl Into<String>) -> Result<T, String> {
    Err(s.into())
}

fn name_value(kind: Kind, d: Dialect, s: &str) -> Option<u32> {
    let up = s.to_ascii_uppercase();
    match kind {
        Kind::Month => MON3.iter().position(|m| *m == up).map(|i| i as u32 + 1),
        Kind::Dow => DAY3.iter().position(|m| *m == up).map(|i| if d.sunday_is_one() { i as u32 + 1 } else { i as u32 }),
        _ => None,
    }
}

fn value(kind: Kind, d: Dialect, s: &str) -> Result<u32, String> {
    if let Some(v) = name_value(kind, d, s) {
        return Ok(v);
    }
    let v: u32 = match s.parse() {
        Ok(v) if !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit()) => v,
        _ => return err(format!("{}: “{}” is not a number{}", kind.label(), s, match kind {
            Kind::Month => " or a month name (JAN–DEC)",
            Kind::Dow => " or a day name (SUN–SAT)",
            _ => "",
        })),
    };
    let (lo, hi) = kind.bounds(d);
    if v < lo || v > hi {
        return err(format!("{}: {} is out of range; allowed {}–{}", kind.label(), v, lo, hi));
    }
    Ok(v)
}

/// Convert a parsed day-of-week value to 0 = Sunday.
fn dow0(d: Dialect, v: u32) -> u32 {
    if d.sunday_is_one() { v - 1 } else { v % 7 }
}

fn parse_field(kind: Kind, d: Dialect, raw: &str) -> Result<Field, String> {
    let size = match kind {
        Kind::Year => (YEAR_MAX - YEAR_MIN + 1) as usize,
        Kind::Dow => 7,
        _ => kind.bounds(d).1 as usize + 1,
    };
    let mut f = Field { kind, raw: raw.to_string(), items: vec![], set: vec![false; size], star: raw.starts_with('*') || raw == "?", question: raw == "?" };
    if raw == "?" {
        if !matches!(kind, Kind::Dom | Kind::Dow) {
            return err(format!("{}: ? is only allowed in day of month or day of week", kind.label()));
        }
        if d == Dialect::Unix {
            return err("? is not standard Unix cron; use * instead");
        }
        f.items.push(Item::Any);
        for v in f.set.iter_mut() {
            *v = true;
        }
        return Ok(f);
    }
    for part in raw.split(',') {
        if part.is_empty() {
            return err(format!("{}: empty item in “{}”", kind.label(), raw));
        }
        let up = part.to_ascii_uppercase();
        let quartzish = d != Dialect::Unix;
        // Quartz-style day specials.
        if kind == Kind::Dom && quartzish {
            if up == "L" {
                f.items.push(Item::LastDay(0));
                continue;
            }
            if let Some(n) = up.strip_prefix("L-") {
                let n: u32 = n.parse().map_err(|_| format!("Day of month: bad offset in “{}”", part))?;
                if n > 30 {
                    return err("Day of month: L-n offset must be 30 or less");
                }
                f.items.push(Item::LastDay(n));
                continue;
            }
            if up == "LW" {
                f.items.push(Item::LastWeekday);
                continue;
            }
            if let Some(n) = up.strip_suffix('W') {
                let v = value(kind, d, n)?;
                f.items.push(Item::NearestWeekday(v));
                continue;
            }
        }
        if kind == Kind::Dow && quartzish {
            if up == "L" {
                // L alone in day of week means the last day of the week, Saturday.
                f.items.push(Item::Range(6, 6, 1, false));
                f.set[6] = true;
                continue;
            }
            if let Some((a, n)) = up.split_once('#') {
                let v = dow0(d, value(kind, d, a)?);
                let n: u32 = n.parse().map_err(|_| format!("Day of week: bad week number in “{}”", part))?;
                if !(1..=5).contains(&n) {
                    return err("Day of week: the number after # must be 1–5");
                }
                f.items.push(Item::NthDow(v, n));
                continue;
            }
            if let Some(a) = up.strip_suffix('L') {
                let v = dow0(d, value(kind, d, a)?);
                f.items.push(Item::LastDow(v));
                continue;
            }
        }
        let (range, step) = match part.split_once('/') {
            Some((r, s)) => {
                let s: u32 = s.parse().map_err(|_| format!("{}: bad step in “{}”", kind.label(), part))?;
                if s == 0 {
                    return err(format!("{}: a step of 0 never advances", kind.label()));
                }
                (r, s)
            }
            None => (part, 1),
        };
        let (lo, hi) = kind.bounds(d);
        let (a, b, from_star) = if range == "*" {
            let lo = if kind == Kind::Dow && !d.sunday_is_one() { 0 } else { lo };
            let hi = if kind == Kind::Dow && !d.sunday_is_one() { 6 } else { hi };
            (lo, hi, true)
        } else if let Some((x, y)) = range.split_once('-') {
            let a = value(kind, d, x)?;
            let b = value(kind, d, y)?;
            if a > b {
                return err(format!("{}: range {} runs backwards; split it into two ranges", kind.label(), range));
            }
            (a, b, false)
        } else {
            let a = value(kind, d, range)?;
            // "5/15" means from 5 to the end, every 15.
            (a, if part.contains('/') { hi } else { a }, false)
        };
        let mut v = a;
        while v <= b {
            let idx = match kind {
                Kind::Dow => dow0(d, v) as usize,
                Kind::Year => (v - YEAR_MIN) as usize,
                _ => v as usize,
            };
            f.set[idx] = true;
            v += step;
        }
        f.items.push(Item::Range(a, b, step, from_star));
    }
    Ok(f)
}

fn detect(fields: &[&str]) -> Result<Dialect, String> {
    match fields.len() {
        5 => Ok(Dialect::Unix),
        7 => Ok(Dialect::Quartz),
        6 => {
            let yearish = |s: &str| s.len() == 4 && s.bytes().all(|b| b.is_ascii_digit()) || s.contains("19") && s.len() >= 9 || s.contains("20") && s.len() >= 9;
            if fields[2] == "?" || fields[4] == "?" || yearish(fields[5]) {
                Ok(Dialect::Aws)
            } else if fields[3] == "?" || fields[5] == "?" || fields[5].contains('#') || fields[3].to_ascii_uppercase().contains('L') {
                Ok(Dialect::Quartz)
            } else {
                Ok(Dialect::Spring)
            }
        }
        n => err(format!("Expected 5 fields (minute hour day month weekday), or 6–7 with seconds or a year; found {}", n)),
    }
}

pub fn parse(input: &str, dialect: &str) -> Result<Cron, String> {
    let mut s = input.trim();
    // AWS console style: cron(0 12 * * ? *)
    if let Some(inner) = s.strip_prefix("cron(").and_then(|x| x.strip_suffix(')')) {
        s = inner.trim();
    }
    if s.is_empty() {
        return err("Enter a cron expression, for example 0 9 * * 1-5");
    }
    let lower = s.to_ascii_lowercase();
    let mut macro_used = None;
    let expanded = match lower.as_str() {
        "@yearly" | "@annually" => Some("0 0 1 1 *"),
        "@monthly" => Some("0 0 1 * *"),
        "@weekly" => Some("0 0 * * 0"),
        "@daily" | "@midnight" => Some("0 0 * * *"),
        "@hourly" => Some("0 * * * *"),
        "@reboot" => None,
        x if x.starts_with('@') => return err(format!("Unknown shortcut {}; known ones are @yearly, @annually, @monthly, @weekly, @daily, @midnight, @hourly and @reboot", s)),
        _ => Some(s),
    };
    if lower == "@reboot" {
        return Ok(Cron { dialect: Dialect::Unix, reboot: true, macro_used: Some(s.to_string()), fields: vec![] });
    }
    let text = expanded.unwrap();
    if text != s {
        macro_used = Some(s.to_string());
    }
    let parts: Vec<&str> = text.split_whitespace().collect();
    let d = match dialect {
        "unix" => Dialect::Unix,
        "spring" => Dialect::Spring,
        "quartz" => Dialect::Quartz,
        "aws" => Dialect::Aws,
        _ => detect(&parts)?,
    };
    if macro_used.is_some() && d != Dialect::Unix {
        return err("Shortcuts such as @daily are Unix cron; choose Unix or Auto");
    }
    let kinds: Vec<Kind> = match (d, parts.len()) {
        (Dialect::Unix, 5) => vec![Kind::Minute, Kind::Hour, Kind::Dom, Kind::Month, Kind::Dow],
        (Dialect::Spring, 6) => vec![Kind::Second, Kind::Minute, Kind::Hour, Kind::Dom, Kind::Month, Kind::Dow],
        (Dialect::Quartz, 6) => vec![Kind::Second, Kind::Minute, Kind::Hour, Kind::Dom, Kind::Month, Kind::Dow],
        (Dialect::Quartz, 7) => vec![Kind::Second, Kind::Minute, Kind::Hour, Kind::Dom, Kind::Month, Kind::Dow, Kind::Year],
        (Dialect::Aws, 6) => vec![Kind::Minute, Kind::Hour, Kind::Dom, Kind::Month, Kind::Dow, Kind::Year],
        (d, n) => {
            let want = match d {
                Dialect::Unix => "5",
                Dialect::Spring => "6",
                Dialect::Quartz => "6 or 7",
                Dialect::Aws => "6",
            };
            return err(format!("{} expects {} fields; found {}", d.name(), want, n));
        }
    };
    let mut fields = vec![];
    for (k, p) in kinds.iter().zip(parts.iter()) {
        fields.push(parse_field(*k, d, p)?);
    }
    let cron = Cron { dialect: d, reboot: false, macro_used, fields };
    if matches!(d, Dialect::Quartz | Dialect::Aws) {
        let dom = cron.get(Kind::Dom).unwrap();
        let dow = cron.get(Kind::Dow).unwrap();
        if !dom.question && !dow.question {
            return err(format!("{} needs ? in either day of month or day of week, for example 0 0 12 ? * MON-FRI", d.name()));
        }
        if dom.question && dow.question {
            return err("Only one of day of month and day of week can be ?");
        }
    }
    Ok(cron)
}

impl Cron {
    fn get(&self, k: Kind) -> Option<&Field> {
        self.fields.iter().find(|f| f.kind == k)
    }

    fn dom_matches(&self, f: &Field, date: NaiveDate) -> bool {
        let last = last_day(date.year(), date.month());
        let day = date.day();
        f.items.iter().any(|it| match *it {
            Item::Any => true,
            Item::Range(..) => f.set[day as usize],
            Item::LastDay(n) => last >= n + 1 && day == last - n,
            Item::LastWeekday => {
                let mut d = last;
                while is_weekend(NaiveDate::from_ymd_opt(date.year(), date.month(), d).unwrap()) {
                    d -= 1;
                }
                day == d
            }
            Item::NearestWeekday(n) => {
                if n > last {
                    return false;
                }
                let target = NaiveDate::from_ymd_opt(date.year(), date.month(), n).unwrap();
                let d = match target.weekday() {
                    Weekday::Sat => if n == 1 { 3 } else { n - 1 },
                    Weekday::Sun => if n == last { n - 2 } else { n + 1 },
                    _ => n,
                };
                day == d
            }
            _ => false,
        })
    }

    fn dow_matches(&self, f: &Field, date: NaiveDate) -> bool {
        let wd = date.weekday().num_days_from_sunday();
        f.items.iter().any(|it| match *it {
            Item::Any => true,
            Item::Range(..) => f.set[wd as usize],
            Item::NthDow(d, n) => wd == d && (date.day() - 1) / 7 + 1 == n,
            Item::LastDow(d) => wd == d && date.day() + 7 > last_day(date.year(), date.month()),
            _ => false,
        })
    }

    fn day_matches(&self, date: NaiveDate) -> bool {
        if let Some(y) = self.get(Kind::Year) {
            let yr = date.year() as u32;
            if !(YEAR_MIN..=YEAR_MAX).contains(&yr) || !y.set[(yr - YEAR_MIN) as usize] {
                return false;
            }
        }
        if !self.get(Kind::Month).unwrap().set[date.month() as usize] {
            return false;
        }
        let dom = self.get(Kind::Dom).unwrap();
        let dow = self.get(Kind::Dow).unwrap();
        match (dom.star, dow.star) {
            (true, true) => true,
            (true, false) => self.dow_matches(dow, date),
            (false, true) => self.dom_matches(dom, date),
            // Unix cron (and Spring) run when either day field matches.
            (false, false) => self.dom_matches(dom, date) || self.dow_matches(dow, date),
        }
    }

    fn values(&self, k: Kind) -> Vec<u32> {
        match self.get(k) {
            Some(f) => f.set.iter().enumerate().filter(|(_, b)| **b).map(|(i, _)| i as u32).collect(),
            None => vec![0],
        }
    }

    /// The next `count` run times strictly after `after`, scanning at most `years` ahead.
    pub fn next(&self, after: NaiveDateTime, count: usize, years: i32) -> Vec<NaiveDateTime> {
        let mut out = vec![];
        if self.reboot {
            return out;
        }
        let (hours, mins, secs) = (self.values(Kind::Hour), self.values(Kind::Minute), self.values(Kind::Second));
        let mut date = after.date();
        let stop = NaiveDate::from_ymd_opt((after.year() + years).min(YEAR_MAX as i32 + 1), after.month(), 1).unwrap_or(date);
        while date < stop && out.len() < count {
            if self.day_matches(date) {
                'outer: for &h in &hours {
                    for &m in &mins {
                        for &s in &secs {
                            let t = date.and_time(NaiveTime::from_hms_opt(h, m, s).unwrap());
                            if t > after {
                                out.push(t);
                                if out.len() == count {
                                    break 'outer;
                                }
                            }
                        }
                    }
                }
            }
            date = match date.succ_opt() {
                Some(d) => d,
                None => break,
            };
        }
        out
    }
}

fn last_day(y: i32, m: u32) -> u32 {
    let (ny, nm) = if m == 12 { (y + 1, 1) } else { (y, m + 1) };
    NaiveDate::from_ymd_opt(ny, nm, 1).unwrap().pred_opt().unwrap().day()
}

fn is_weekend(d: NaiveDate) -> bool {
    matches!(d.weekday(), Weekday::Sat | Weekday::Sun)
}

// ---------- English ----------

fn join(v: &[String]) -> String {
    match v.len() {
        0 => String::new(),
        1 => v[0].clone(),
        2 => format!("{} and {}", v[0], v[1]),
        n => format!("{} and {}", v[..n - 1].join(", "), v[n - 1]),
    }
}

fn ordinal(n: u32) -> String {
    let suf = match (n % 10, n % 100) {
        (_, 11..=13) => "th",
        (1, _) => "st",
        (2, _) => "nd",
        (3, _) => "rd",
        _ => "th",
    };
    format!("{}{}", n, suf)
}

fn hm(h: u32, m: u32) -> String {
    format!("{:02}:{:02}", h, m)
}

impl Cron {
    fn name(&self, k: Kind, v: u32) -> String {
        match k {
            Kind::Month => MONTHS[(v - 1) as usize].to_string(),
            Kind::Dow => DAYS[dow0(self.dialect, v) as usize].to_string(),
            Kind::Dom => ordinal(v),
            _ => v.to_string(),
        }
    }

    /// Plain description of one field's items, e.g. "every 15 minutes", "1 through 5".
    fn items_text(&self, f: &Field) -> String {
        let (one, many) = f.kind.unit();
        let mut parts = vec![];
        for it in &f.items {
            parts.push(match *it {
                Item::Any => format!("every {}", one),
                Item::Range(_, _, 1, true) => format!("every {}", one),
                Item::Range(a, b, 1, false) if a == b => self.name(f.kind, a),
                Item::Range(a, b, 1, false) => format!("{} through {}", self.name(f.kind, a), self.name(f.kind, b)),
                Item::Range(_, _, s, true) => format!("every {} {}", s, many),
                Item::Range(a, b, s, false) => {
                    let (_, hi) = f.kind.bounds(self.dialect);
                    if b == hi {
                        format!("every {} {} starting at {}", s, many, self.name(f.kind, a))
                    } else {
                        format!("every {} {} from {} through {}", s, many, self.name(f.kind, a), self.name(f.kind, b))
                    }
                }
                Item::LastDay(0) => "the last day of the month".into(),
                Item::LastDay(n) => format!("{} day{} before the last day of the month", n, if n == 1 { "" } else { "s" }),
                Item::LastWeekday => "the last weekday of the month".into(),
                Item::NearestWeekday(n) => format!("the weekday nearest the {}", ordinal(n)),
                Item::NthDow(d, n) => format!("the {} {} of the month", ordinal(n), DAYS[d as usize]),
                Item::LastDow(d) => format!("the last {} of the month", DAYS[d as usize]),
            });
        }
        join(&parts)
    }

    fn singles(&self, f: &Field) -> Option<Vec<u32>> {
        let mut v = vec![];
        for it in &f.items {
            match *it {
                Item::Range(a, b, 1, false) if a == b => v.push(a),
                _ => return None,
            }
        }
        Some(v)
    }

    fn is_every(f: &Field) -> bool {
        f.items.iter().all(|i| matches!(i, Item::Any | Item::Range(_, _, 1, true)))
    }

    fn step_only(f: &Field) -> Option<u32> {
        match f.items.as_slice() {
            [Item::Range(_, _, s, true)] if *s > 1 => Some(*s),
            [Item::Range(0, _, s, false)] if *s > 1 && f.raw.contains('/') && !f.raw.contains('-') => Some(*s),
            _ => None,
        }
    }

    fn time_text(&self) -> String {
        let sec = self.get(Kind::Second);
        let min = self.get(Kind::Minute).unwrap();
        let hour = self.get(Kind::Hour).unwrap();
        let sec_single = match sec {
            None => Some(vec![0]),
            Some(f) => self.singles(f),
        };
        let sec_zero = sec_single.as_deref() == Some(&[0][..]);
        let hour_range = || -> Option<String> {
            match hour.items.as_slice() {
                [Item::Range(a, b, 1, false)] if a != b => Some(format!("from {} through {}", hm(*a, 0), hm(*b, 59))),
                _ => None,
            }
        };
        // Seconds that are not a fixed 0 lead the sentence.
        if !sec_zero {
            let s = sec.unwrap();
            let lead = if Self::is_every(s) {
                "Every second".to_string()
            } else if let Some(st) = Self::step_only(s) {
                format!("Every {} seconds", st)
            } else {
                format!("At second {}", self.items_text(s))
            };
            if Self::is_every(min) && Self::is_every(hour) {
                return lead;
            }
            let rest = self.minute_hour_text(min, hour, hour_range());
            return format!("{}, {}", lead, lowercase_first(&rest));
        }
        if let (Some(ms), Some(hs)) = (self.singles(min), self.singles(hour)) {
            if hs.len() * ms.len() <= 8 {
                let mut times = vec![];
                for h in &hs {
                    for m in &ms {
                        times.push(hm(*h, *m));
                    }
                }
                return format!("At {}", join(&times));
            }
        }
        self.minute_hour_text(min, hour, hour_range())
    }

    fn minute_hour_text(&self, min: &Field, hour: &Field, hour_range: Option<String>) -> String {
        let hour_tail = if Self::is_every(hour) {
            String::new()
        } else if let Some(r) = hour_range.clone() {
            format!(", {}", r)
        } else if let Some(st) = Self::step_only(hour) {
            format!(", every {} hours", st)
        } else if let Some(hs) = self.singles(hour) {
            format!(", during the {} hour{}", join(&hs.iter().map(|h| hm(*h, 0)).collect::<Vec<_>>()), if hs.len() == 1 { "" } else { "s" })
        } else {
            format!(", hours {}", self.items_text(hour))
        };
        if Self::is_every(min) {
            return format!("Every minute{}", hour_tail);
        }
        if let Some(st) = Self::step_only(min) {
            return format!("Every {} minutes{}", st, hour_tail);
        }
        if let Some(ms) = self.singles(min) {
            let m = join(&ms.iter().map(|m| m.to_string()).collect::<Vec<_>>());
            let mins = if ms.len() == 1 { "minute" } else { "minutes" };
            if Self::is_every(hour) {
                return format!("At {} {} past every hour", mins, m);
            }
            return format!("At {} {} past the hour{}", mins, m, hour_tail);
        }
        format!("At minutes {}{}", self.items_text(min), hour_tail)
    }

    fn date_text(&self) -> (String, Vec<String>) {
        let mut warn = vec![];
        let dom = self.get(Kind::Dom).unwrap();
        let dow = self.get(Kind::Dow).unwrap();
        let month = self.get(Kind::Month).unwrap();
        let dom_t = if dom.star { None } else {
            let only_specials = dom.items.iter().all(|i| !matches!(i, Item::Range(..)));
            Some(if only_specials { format!("on {}", self.items_text(dom)) } else { format!("on the {} of the month", self.items_text(dom)) })
        };
        let dow_t = if dow.star { None } else {
            let txt = self.items_text(dow);
            Some(if dow.items.iter().all(|i| matches!(i, Item::NthDow(..) | Item::LastDow(..))) { format!("on {}", txt) } else { format!("on {}", txt) })
        };
        let mut s = match (dom_t, dow_t) {
            (None, None) => String::new(),
            (Some(a), None) | (None, Some(a)) => a,
            (Some(a), Some(b)) => {
                warn.push("Both day of month and day of week are set, so it runs on days that match either one, not only days that match both. This surprises many people.".into());
                format!("{}, or {}", a, b)
            }
        };
        if !Self::is_every(month) {
            let mt = if let Some(st) = Self::step_only(month) {
                format!("every {} months", st)
            } else {
                format!("in {}", self.items_text(month))
            };
            s = if s.is_empty() { mt } else { format!("{}, {}", s, mt) };
        }
        if let Some(y) = self.get(Kind::Year) {
            if !Self::is_every(y) {
                let yt = format!("in {}", self.items_text(y));
                s = if s.is_empty() { yt } else { format!("{}, {}", s, yt) };
            }
        }
        // Days that some months do not have.
        if !dom.star {
            if let Some(vals) = self.singles(dom) {
                let min = vals.iter().min().copied().unwrap_or(1);
                if min >= 29 {
                    warn.push(format!("Months without a {} are skipped. To run at the end of every month, use L in Quartz or AWS, or a check in the command itself.", ordinal(min)));
                }
            }
        }
        (s, warn)
    }

    pub fn describe(&self) -> (String, Vec<String>) {
        if self.reboot {
            return ("Once, when the cron daemon starts (usually at boot)".into(), vec![]);
        }
        let t = self.time_text();
        let (d, w) = self.date_text();
        (if d.is_empty() { t } else { format!("{}, {}", t, d) }, w)
    }

    fn field_rows(&self) -> Vec<Value> {
        self.fields.iter().map(|f| {
            let values: Vec<String> = if f.items.iter().all(|i| matches!(i, Item::Range(..) | Item::Any)) {
                let mut v = vec![];
                for (i, b) in f.set.iter().enumerate() {
                    if *b {
                        v.push(match f.kind {
                            Kind::Dow => DAYS[i][..3].to_string(),
                            Kind::Month => MON3[i - 1][..1].to_string() + &MON3[i - 1][1..].to_ascii_lowercase(),
                            Kind::Year => (i as u32 + YEAR_MIN).to_string(),
                            _ => i.to_string(),
                        });
                    }
                }
                if f.star && Self::is_every(f) { vec!["all".into()] } else { v }
            } else {
                vec![]
            };
            json!({
                "field": f.kind.label(),
                "raw": f.raw,
                "meaning": if f.question { "no specific value".to_string() } else { self.items_text(f) },
                "values": values.join(", "),
            })
        }).collect()
    }
}

fn lowercase_first(s: &str) -> String {
    let mut c = s.chars();
    match c.next() {
        Some(f) => f.to_lowercase().collect::<String>() + c.as_str(),
        None => String::new(),
    }
}

pub fn explain_json(expr: &str, dialect: &str, now: &str, count: u32) -> Value {
    let cron = match parse(expr, dialect) {
        Ok(c) => c,
        Err(e) => return json!({ "ok": false, "error": e }),
    };
    let now = match NaiveDateTime::parse_from_str(now, "%Y-%m-%dT%H:%M:%S") {
        Ok(t) => t,
        Err(_) => return json!({ "ok": false, "error": "bad start time" }),
    };
    let (desc, mut warnings) = cron.describe();
    let count = count.clamp(1, 100) as usize;
    let next = cron.next(now, count, 30);
    if !cron.reboot && next.is_empty() {
        warnings.insert(0, "This schedule never runs in the next 30 years: no date matches all the fields.".into());
    }
    if let Some(m) = &cron.macro_used {
        if !cron.reboot {
            warnings.push(format!("{} is shorthand for {}.", m, cron.fields.iter().map(|f| f.raw.as_str()).collect::<Vec<_>>().join(" ")));
        }
    }
    json!({
        "ok": true,
        "dialect": cron.dialect.id(),
        "dialect_name": cron.dialect.name(),
        "description": desc,
        "fields": cron.field_rows(),
        "warnings": warnings,
        "has_seconds": cron.get(Kind::Second).is_some(),
        "next": next.iter().map(|t| t.format("%Y-%m-%dT%H:%M:%S").to_string()).collect::<Vec<_>>(),
    })
}

#[wasm_bindgen]
pub fn explain(expr: &str, dialect: &str, now: &str, count: u32) -> String {
    explain_json(expr, dialect, now, count).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    const NOW: &str = "2026-12-17T10:15:30"; // a Thursday

    fn ex(e: &str) -> Value {
        explain_json(e, "auto", NOW, 5)
    }
    fn desc(e: &str) -> String {
        let v = ex(e);
        assert_eq!(v["ok"], true, "{} -> {}", e, v);
        v["description"].as_str().unwrap().to_string()
    }
    fn next(e: &str) -> Vec<String> {
        ex(e)["next"].as_array().unwrap().iter().map(|v| v.as_str().unwrap().to_string()).collect()
    }

    #[test]
    fn descriptions() {
        assert_eq!(desc("0 9 * * 1-5"), "At 09:00, on Monday through Friday");
        assert_eq!(desc("*/15 * * * *"), "Every 15 minutes");
        assert_eq!(desc("* * * * *"), "Every minute");
        assert_eq!(desc("30 2 1 * *"), "At 02:30, on the 1st of the month");
        assert_eq!(desc("0 0 1 1 *"), "At 00:00, on the 1st of the month, in January");
        assert_eq!(desc("*/5 9-17 * * *"), "Every 5 minutes, from 09:00 through 17:59");
        assert_eq!(desc("0 */2 * * *"), "At minute 0 past the hour, every 2 hours");
        assert_eq!(desc("15 * * * *"), "At minute 15 past every hour");
        assert_eq!(desc("0 8,12,18 * * *"), "At 08:00, 12:00 and 18:00");
        assert_eq!(desc("@daily"), "At 00:00");
        assert_eq!(desc("0 0 12 ? * MON-FRI"), "At 12:00, on Monday through Friday");
        assert_eq!(desc("0 15 10 ? * 6L"), "At 10:15, on the last Friday of the month");
        assert_eq!(desc("0 0 12 ? * 2#1"), "At 12:00, on the 1st Monday of the month");
        assert_eq!(desc("0 0 18 L * ?"), "At 18:00, on the last day of the month");
        assert_eq!(desc("*/30 * * * * *"), "Every 30 seconds");
        assert_eq!(desc("cron(0 12 * * ? *)"), "At 12:00");
    }

    #[test]
    fn dialects() {
        assert_eq!(ex("0 9 * * 1")["dialect"], "unix");
        assert_eq!(ex("0 0 9 * * MON")["dialect"], "spring");
        assert_eq!(ex("0 0 9 ? * MON")["dialect"], "quartz");
        assert_eq!(ex("0 9 ? * MON *")["dialect"], "aws");
        assert_eq!(ex("0 0 9 ? * MON 2027")["dialect"], "quartz");
        // Quartz day 2 is Monday; Unix day 2 is Tuesday.
        assert_eq!(desc("0 0 9 ? * 2"), "At 09:00, on Monday");
        assert_eq!(desc("0 9 * * 2"), "At 09:00, on Tuesday");
        assert_eq!(desc("0 9 * * 7"), "At 09:00, on Sunday");
    }

    #[test]
    fn next_times() {
        assert_eq!(next("0 9 * * 1-5")[..2], ["2026-12-18T09:00:00", "2026-12-21T09:00:00"]);
        assert_eq!(next("*/15 * * * *")[0], "2026-12-17T10:30:00");
        assert_eq!(next("0 0 29 2 *")[0], "2028-02-29T00:00:00");
        assert_eq!(next("0 0 18 L * ?")[0], "2026-12-31T18:00:00");
        assert_eq!(next("0 0 18 L * ?")[1], "2027-01-31T18:00:00");
        assert_eq!(next("0 0 18 L * ?")[2], "2027-02-28T18:00:00");
        // 2nd Monday of January 2027 is the 11th.
        assert_eq!(next("0 0 12 ? 1 2#2")[0], "2027-01-11T12:00:00");
        // Seconds field.
        assert_eq!(next("*/20 * * * * *")[..2], ["2026-12-17T10:15:40", "2026-12-17T10:16:00"]);
        // Nearest weekday: 1 May 2027 is a Saturday, so 1W is Monday 3 May.
        assert_eq!(next("0 0 9 1W 5 ? 2027")[0], "2027-05-03T09:00:00");
        // LW: last weekday of January 2027 is Friday the 29th.
        assert_eq!(next("0 0 9 LW 1 ? 2027")[0], "2027-01-29T09:00:00");
        // Years in the past never run.
        assert!(next("0 0 9 ? * MON 2020").is_empty());
    }

    #[test]
    fn day_or_rule() {
        let v = ex("0 0 13 * 5");
        // 13th of the month OR any Friday: Friday 18 Dec 2026 comes first.
        assert_eq!(v["next"][0], "2026-12-18T00:00:00");
        assert!(v["warnings"][0].as_str().unwrap().contains("either"));
        // */2 in day of week starts with *, so it is treated as unrestricted (Vixie rule).
        assert!(ex("0 0 13 * */2")["warnings"].as_array().unwrap().is_empty());
    }

    #[test]
    fn errors() {
        for (e, frag) in [
            ("0 9 * *", "found 4"),
            ("60 * * * *", "out of range"),
            ("0 25 * * *", "out of range"),
            ("0 9 * * MON-SUNDAY", "not a number"),
            ("0 9 * * 5-1", "backwards"),
            ("*/0 * * * *", "step of 0"),
            ("0 0 9 * * MON *", "needs ?"),
            ("0 9 ? * *", "not standard Unix"),
            ("@often", "Unknown shortcut"),
        ] {
            let v = ex(e);
            assert_eq!(v["ok"], false, "{}", e);
            assert!(v["error"].as_str().unwrap().contains(frag), "{} -> {}", e, v["error"]);
        }
    }

    #[test]
    fn never_runs_and_short_months() {
        let v = ex("0 0 30 2 *");
        assert!(v["warnings"][0].as_str().unwrap().contains("never runs"));
        assert!(ex("0 0 31 * *")["warnings"].as_array().unwrap().iter().any(|w| w.as_str().unwrap().contains("skipped")));
        assert_eq!(ex("@reboot")["description"], "Once, when the cron daemon starts (usually at boot)");
    }

    #[test]
    fn fields_table() {
        let v = ex("0 9 * * 1-5");
        assert_eq!(v["fields"][4]["values"], "Mon, Tue, Wed, Thu, Fri");
        assert_eq!(v["fields"][2]["values"], "all");
    }
}
