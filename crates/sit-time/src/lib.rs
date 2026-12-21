//! Unix timestamp and date converter.
//!
//! `convert(input, now_ms)` accepts a Unix timestamp in seconds, milliseconds, microseconds or
//! nanoseconds (the unit is detected from the size), an RFC 3339 / ISO 8601 date-time, a plain
//! date, or an RFC 2822 / HTTP date. It returns the instant in several standard forms. Local time
//! zones are rendered by the page with the browser's own time zone data.

use chrono::{DateTime, Datelike, NaiveDate, NaiveDateTime, SecondsFormat, TimeZone, Utc};
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

fn from_number(s: &str) -> Option<(DateTime<Utc>, &'static str)> {
    let neg = s.starts_with('-');
    let body = s.trim_start_matches(['-', '+']);
    let (int, frac) = body.split_once('.').unwrap_or((body, ""));
    if int.is_empty() || !int.chars().all(|c| c.is_ascii_digit()) || !frac.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    let digits = int.trim_start_matches('0').len();
    // 11 digits of seconds reaches the year 5138, so anything longer is a finer unit.
    let (unit, per_sec): (&str, i128) = match digits {
        0..=11 => ("seconds", 1),
        12..=14 => ("milliseconds", 1_000),
        15..=17 => ("microseconds", 1_000_000),
        _ => ("nanoseconds", 1_000_000_000),
    };
    let int: i128 = int.parse().ok()?;
    let frac_ns: i128 = if frac.is_empty() {
        0
    } else {
        let f = format!("{:0<9}", &frac[..frac.len().min(9)]);
        f.parse::<i128>().ok()? / per_sec
    };
    let ns_total = int * (1_000_000_000 / per_sec) + frac_ns;
    let ns_total = if neg { -ns_total } else { ns_total };
    let secs = ns_total.div_euclid(1_000_000_000);
    let nanos = ns_total.rem_euclid(1_000_000_000) as u32;
    let dt = DateTime::from_timestamp(i64::try_from(secs).ok()?, nanos)?;
    Some((dt, unit))
}

fn from_text(s: &str) -> Option<(DateTime<Utc>, &'static str, Option<&'static str>)> {
    if let Ok(d) = DateTime::parse_from_rfc3339(s) {
        return Some((d.with_timezone(&Utc), "ISO 8601 / RFC 3339 date-time", None));
    }
    if let Ok(d) = DateTime::parse_from_rfc3339(&s.replacen(' ', "T", 1)) {
        return Some((d.with_timezone(&Utc), "ISO 8601 date-time", None));
    }
    if let Ok(d) = DateTime::parse_from_rfc2822(s) {
        return Some((d.with_timezone(&Utc), "RFC 2822 / HTTP date", None));
    }
    for f in ["%Y-%m-%dT%H:%M:%S%.f", "%Y-%m-%d %H:%M:%S%.f", "%Y-%m-%dT%H:%M", "%Y-%m-%d %H:%M"] {
        if let Ok(n) = NaiveDateTime::parse_from_str(s, f) {
            return Some((Utc.from_utc_datetime(&n), "date-time without a zone", Some("No time zone was given, so it was read as UTC.")));
        }
    }
    if let Ok(d) = NaiveDate::parse_from_str(s, "%Y-%m-%d") {
        let n = d.and_hms_opt(0, 0, 0)?;
        return Some((Utc.from_utc_datetime(&n), "date", Some("A date alone was read as midnight UTC.")));
    }
    None
}

fn relative(diff_ms: i64) -> String {
    let past = diff_ms < 0;
    let s = (diff_ms.unsigned_abs() / 1000) as f64;
    let (n, unit) = if s < 1.0 {
        return "now".into();
    } else if s < 60.0 {
        (s, "second")
    } else if s < 3600.0 {
        (s / 60.0, "minute")
    } else if s < 86_400.0 {
        (s / 3600.0, "hour")
    } else if s < 86_400.0 * 30.44 {
        (s / 86_400.0, "day")
    } else if s < 86_400.0 * 365.25 {
        (s / (86_400.0 * 30.44), "month")
    } else {
        (s / (86_400.0 * 365.25), "year")
    };
    let n = n.floor() as u64;
    let text = format!("{n} {unit}{}", if n == 1 { "" } else { "s" });
    let approx = if matches!(unit, "month" | "year") { "about " } else { "" };
    if past { format!("{approx}{text} ago") } else { format!("in {approx}{text}") }
}

pub fn convert_str(input: &str, now_ms: i64) -> Value {
    let s = input.trim();
    if s.is_empty() {
        return json!({ "ok": false, "error": "enter a timestamp or a date" });
    }
    let (dt, kind, note) = if let Some((dt, unit)) = from_number(s) {
        (dt, unit, None)
    } else if let Some((dt, kind, note)) = from_text(s) {
        (dt, kind, note)
    } else {
        return json!({ "ok": false, "error": "not a timestamp or a date format this tool reads (try 1700000000 or 2026-12-17T15:00:00Z)" });
    };
    let ms = dt.timestamp_millis();
    let iso_week = dt.iso_week();
    json!({
        "ok": true,
        "input_kind": kind,
        "note": note,
        "unix_seconds": dt.timestamp(),
        "unix_millis": ms,
        "unix_micros": dt.timestamp_micros(),
        "iso_utc": dt.to_rfc3339_opts(SecondsFormat::AutoSi, true),
        "rfc2822": dt.to_rfc2822(),
        "http_date": dt.format("%a, %d %b %Y %H:%M:%S GMT").to_string(),
        "weekday": dt.format("%A").to_string(),
        "day_of_year": dt.ordinal(),
        "iso_week": format!("{}-W{:02}", iso_week.year(), iso_week.week()),
        "relative": relative(ms - now_ms),
        "y2038": dt.timestamp() > i32::MAX as i64,
    })
}

#[wasm_bindgen]
pub fn convert(input: &str, now_ms: f64) -> String {
    convert_str(input, now_ms as i64).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    const NOW: i64 = 1_766_000_000_000; // 2025-12-17T19:33:20Z

    #[test]
    fn seconds() {
        let r = convert_str("1700000000", NOW);
        assert_eq!(r["input_kind"], "seconds");
        assert_eq!(r["iso_utc"], "2023-11-14T22:13:20Z");
        assert_eq!(r["weekday"], "Tuesday");
        assert_eq!(r["http_date"], "Tue, 14 Nov 2023 22:13:20 GMT");
    }

    #[test]
    fn units_detected_by_size() {
        for (s, unit) in [("1700000000000", "milliseconds"), ("1700000000000000", "microseconds"), ("1700000000000000000", "nanoseconds")] {
            let r = convert_str(s, NOW);
            assert_eq!(r["input_kind"], unit);
            assert_eq!(r["unix_seconds"], 1_700_000_000);
        }
    }

    #[test]
    fn fractional_and_negative() {
        assert_eq!(convert_str("1700000000.25", NOW)["unix_millis"], 1_700_000_000_250i64);
        assert_eq!(convert_str("-1", NOW)["iso_utc"], "1969-12-31T23:59:59Z");
        assert_eq!(convert_str("0", NOW)["iso_utc"], "1970-01-01T00:00:00Z");
    }

    #[test]
    fn iso_and_offsets() {
        assert_eq!(convert_str("2023-11-14T17:13:20-05:00", NOW)["unix_seconds"], 1_700_000_000);
        assert_eq!(convert_str("2023-11-14 22:13:20Z", NOW)["unix_seconds"], 1_700_000_000);
        let r = convert_str("2023-11-14 22:13:20", NOW);
        assert_eq!(r["unix_seconds"], 1_700_000_000);
        assert!(r["note"].as_str().unwrap().contains("UTC"));
    }

    #[test]
    fn date_only_and_http_date() {
        assert_eq!(convert_str("2024-02-29", NOW)["unix_seconds"], 1_709_164_800);
        assert_eq!(convert_str("Tue, 14 Nov 2023 22:13:20 GMT", NOW)["unix_seconds"], 1_700_000_000);
    }

    #[test]
    fn relative_and_week() {
        assert_eq!(convert_str(&(NOW / 1000 - 3 * 86_400).to_string(), NOW)["relative"], "3 days ago");
        assert_eq!(convert_str(&(NOW / 1000 + 7200).to_string(), NOW)["relative"], "in 2 hours");
        assert_eq!(convert_str("2021-01-03", NOW)["iso_week"], "2020-W53");
    }

    #[test]
    fn y2038_flag_and_errors() {
        assert_eq!(convert_str("2147483648", NOW)["y2038"], true);
        assert_eq!(convert_str("yesterday", NOW)["ok"], false);
    }
}
