//! Calculators for the calculator pages: percentages, calendar dates (ages, differences,
//! adding days), unit conversion, and mortgage / loan payments.
//!
//! Dates use the proleptic Gregorian calendar with day counts from the civil-date algorithm
//! (days since 1970-01-01). Canadian fixed-rate mortgages are compounded semi-annually, not
//! in advance, as the Interest Act requires lenders to state; plain loans compound once per
//! payment. Every function returns JSON with `ok` and either results or an `error` in plain words.

use serde::Deserialize;
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

pub mod bases;
pub mod money;

fn bad(msg: &str) -> Value {
    json!({ "ok": false, "error": msg })
}

/// A number written for people: up to `sig` significant digits, no trailing zeros,
/// exponent form only for very large or very small values.
pub fn fmt_num(x: f64, sig: usize) -> String {
    if !x.is_finite() {
        return "—".into();
    }
    if x == 0.0 {
        return "0".into();
    }
    let ax = x.abs();
    if !(1e-6..1e15).contains(&ax) {
        let s = format!("{:.*e}", sig.saturating_sub(1), x);
        let (m, e) = s.split_once('e').unwrap();
        let m = if m.contains('.') { m.trim_end_matches('0').trim_end_matches('.') } else { m };
        return format!("{m} × 10^{e}");
    }
    let mag = ax.log10().floor() as i32;
    let dec = (sig as i32 - 1 - mag).clamp(0, 12) as usize;
    let s = format!("{:.*}", dec, x);
    let s = if s.contains('.') { s.trim_end_matches('0').trim_end_matches('.').to_string() } else { s };
    let s = if s == "-0" { "0".to_string() } else { s };
    group(&s)
}

/// Adds thousands separators to the integer part.
fn group(s: &str) -> String {
    let (neg, s) = s.strip_prefix('-').map(|r| (true, r)).unwrap_or((false, s));
    let (int, frac) = s.split_once('.').map(|(a, b)| (a, Some(b))).unwrap_or((s, None));
    let mut out = String::new();
    for (i, c) in int.chars().enumerate() {
        if i > 0 && (int.len() - i) % 3 == 0 {
            out.push(',');
        }
        out.push(c);
    }
    let mut r = String::new();
    if neg {
        r.push('-');
    }
    r.push_str(&out);
    if let Some(f) = frac {
        r.push('.');
        r.push_str(f);
    }
    r
}

fn money(x: f64) -> String {
    let c = (x * 100.0).round() / 100.0;
    let s = format!("{:.2}", c.abs());
    format!("{}${}", if c < 0.0 { "-" } else { "" }, group(&s))
}

// ---------------------------------------------------------------- percentages

/// `mode`: "of" (a% of b), "what" (a is what % of b), "change" (from a to b),
/// "increase" (b increased by a%), "decrease" (b decreased by a%).
pub fn percent_json(mode: &str, a: f64, b: f64) -> Value {
    if !a.is_finite() || !b.is_finite() {
        return bad("Type a number in both boxes.");
    }
    let (r, text, formula) = match mode {
        "of" => {
            let r = a / 100.0 * b;
            (r, format!("{}% of {} is {}", fmt_num(a, 12), fmt_num(b, 12), fmt_num(r, 12)), format!("{} × {} ÷ 100", fmt_num(a, 12), fmt_num(b, 12)))
        }
        "what" => {
            if b == 0.0 {
                return bad("The second number cannot be 0: nothing is a percentage of zero.");
            }
            let r = a / b * 100.0;
            (r, format!("{} is {}% of {}", fmt_num(a, 12), fmt_num(r, 12), fmt_num(b, 12)), format!("{} ÷ {} × 100", fmt_num(a, 12), fmt_num(b, 12)))
        }
        "change" => {
            if a == 0.0 {
                return bad("A percentage change from 0 is undefined. Start from a value other than 0.");
            }
            let r = (b - a) / a.abs() * 100.0;
            let word = if r > 0.0 { "an increase" } else if r < 0.0 { "a decrease" } else { "no change" };
            (r, format!("From {} to {} is {} of {}%", fmt_num(a, 12), fmt_num(b, 12), word, fmt_num(r.abs(), 12)), format!("({} − {}) ÷ {} × 100", fmt_num(b, 12), fmt_num(a, 12), fmt_num(a.abs(), 12)))
        }
        "increase" | "decrease" => {
            let sign = if mode == "increase" { 1.0 } else { -1.0 };
            let r = b * (1.0 + sign * a / 100.0);
            (r, format!("{} {} by {}% is {}", fmt_num(b, 12), if sign > 0.0 { "increased" } else { "decreased" }, fmt_num(a, 12), fmt_num(r, 12)),
             format!("{} × (1 {} {} ÷ 100)", fmt_num(b, 12), if sign > 0.0 { "+" } else { "−" }, fmt_num(a, 12)))
        }
        _ => return bad("Unknown calculation."),
    };
    json!({ "ok": true, "result": r, "result_text": fmt_num(r, 12), "text": text, "formula": formula })
}

// ---------------------------------------------------------------- dates

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub struct Date {
    pub y: i64,
    pub m: u32,
    pub d: u32,
}

pub fn is_leap(y: i64) -> bool {
    (y % 4 == 0 && y % 100 != 0) || y % 400 == 0
}

pub fn month_len(y: i64, m: u32) -> u32 {
    match m {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        _ => if is_leap(y) { 29 } else { 28 },
    }
}

/// Days since 1970-01-01 (civil-date algorithm, proleptic Gregorian).
pub fn days_from_civil(dt: Date) -> i64 {
    let y = if dt.m <= 2 { dt.y - 1 } else { dt.y };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let mp = (dt.m as i64 + 9) % 12;
    let doy = (153 * mp + 2) / 5 + dt.d as i64 - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146097 + doe - 719468
}

pub fn civil_from_days(z: i64) -> Date {
    let z = z + 719468;
    let era = z.div_euclid(146097);
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    let y = yoe + era * 400 + if m <= 2 { 1 } else { 0 };
    Date { y, m, d }
}

/// 0 = Sunday … 6 = Saturday.
pub fn weekday(days: i64) -> u32 {
    (days + 4).rem_euclid(7) as u32
}

const WEEKDAYS: [&str; 7] = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS: [&str; 12] = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

pub fn parse_date(s: &str) -> Option<Date> {
    let p: Vec<&str> = s.trim().split('-').collect();
    if p.len() != 3 {
        return None;
    }
    let y: i64 = p[0].parse().ok()?;
    let m: u32 = p[1].parse().ok()?;
    let d: u32 = p[2].parse().ok()?;
    if !(1..=9999).contains(&y) || !(1..=12).contains(&m) || d < 1 || d > month_len(y, m) {
        return None;
    }
    Some(Date { y, m, d })
}

fn iso(d: Date) -> String {
    format!("{:04}-{:02}-{:02}", d.y, d.m, d.d)
}

fn long(d: Date) -> String {
    let w = WEEKDAYS[weekday(days_from_civil(d)) as usize];
    format!("{w}, {} {} {}", MONTHS[d.m as usize - 1], d.d, d.y)
}

/// Adds whole months, keeping the day of the month or, if that month is shorter, its last day
/// (31 January + 1 month = 28 or 29 February).
pub fn add_months(d: Date, months: i64) -> Date {
    let t = d.y * 12 + (d.m as i64 - 1) + months;
    let y = t.div_euclid(12);
    let m = (t.rem_euclid(12) + 1) as u32;
    Date { y, m, d: d.d.min(month_len(y, m)) }
}

/// Whole years, months and days from `a` to `b` (a ≤ b), counting months on the calendar.
pub fn ymd(a: Date, b: Date) -> (i64, i64, i64, i64) {
    let mut months = (b.y - a.y) * 12 + b.m as i64 - a.m as i64;
    if add_months(a, months) > b {
        months -= 1;
    }
    while months > 0 && add_months(a, months) > b {
        months -= 1;
    }
    let days = days_from_civil(b) - days_from_civil(add_months(a, months));
    (months / 12, months % 12, days, months)
}

/// Weekdays (Monday to Friday) in the day range [from, to).
pub fn business_days(from: i64, to: i64) -> i64 {
    if to <= from {
        return 0;
    }
    let n = to - from;
    let mut count = n / 7 * 5;
    for k in 0..n % 7 {
        let w = weekday(from + n / 7 * 7 + k);
        if (1..=5).contains(&w) {
            count += 1;
        }
    }
    count
}

fn plural(n: i64, w: &str) -> String {
    format!("{} {}{}", group(&n.to_string()), w, if n == 1 { "" } else { "s" })
}

pub fn age_json(birth: &str, on: &str) -> Value {
    let (Some(b), Some(t)) = (parse_date(birth), parse_date(on)) else { return bad("Enter both dates as year-month-day.") };
    if b > t {
        return bad("The date of birth is after the date to calculate the age on.");
    }
    let (y, m, d, months) = ymd(b, t);
    let db = days_from_civil(b);
    let dt = days_from_civil(t);
    let days = dt - db;
    let mut next = Date { y: t.y, m: b.m, d: b.d.min(month_len(t.y, b.m)) };
    if next < t {
        next = Date { y: t.y + 1, m: b.m, d: b.d.min(month_len(t.y + 1, b.m)) };
    }
    let until = days_from_civil(next) - dt;
    let turning = next.y - b.y;
    json!({
        "ok": true, "years": y, "months": m, "days": d,
        "text": format!("{}, {} and {}", plural(y, "year"), plural(m, "month"), plural(d, "day")),
        "total_months": months, "total_weeks": days / 7, "weeks_rem": days % 7, "total_days": days,
        "total_hours": days * 24,
        "born_weekday": WEEKDAYS[weekday(db) as usize],
        "next_birthday": iso(next), "next_birthday_long": long(next), "days_until": until, "turning": turning,
        "birthday_today": until == 0,
        "leap_note": b.m == 2 && b.d == 29,
    })
}

pub fn diff_json(a: &str, b: &str, include_end: bool) -> Value {
    let (Some(mut x), Some(mut y)) = (parse_date(a), parse_date(b)) else { return bad("Enter both dates as year-month-day.") };
    let reversed = x > y;
    if reversed {
        std::mem::swap(&mut x, &mut y);
    }
    let dx = days_from_civil(x);
    let mut dy = days_from_civil(y);
    let mut end = y;
    if include_end {
        dy += 1;
        end = civil_from_days(dy);
    }
    let (yy, mm, dd, months) = ymd(x, end);
    let days = dy - dx;
    let biz = business_days(dx, dy);
    json!({
        "ok": true, "reversed": reversed, "days": days, "weeks": days / 7, "weeks_rem": days % 7,
        "years": yy, "months": mm, "rem_days": dd, "total_months": months,
        "text": format!("{}, {} and {}", plural(yy, "year"), plural(mm, "month"), plural(dd, "day")),
        "business_days": biz, "weekend_days": days - biz, "hours": days * 24, "minutes": days * 1440,
        "from_long": long(x), "to_long": long(y),
    })
}

/// Adds (or with negative values subtracts) years, months, weeks and days, in that order.
/// With `business`, `days` counts weekdays only and weekends are skipped.
pub fn add_json(start: &str, years: i64, months: i64, weeks: i64, days: i64, business: bool) -> Value {
    let Some(s) = parse_date(start) else { return bad("Enter the start date as year-month-day.") };
    if years.abs() > 9000 || months.abs() > 120_000 || weeks.abs() > 600_000 || days.abs() > 4_000_000 {
        return bad("That is too far to count.");
    }
    let d = add_months(s, years * 12 + months);
    let mut z = days_from_civil(d) + weeks * 7;
    if business {
        let step = if days < 0 { -1 } else { 1 };
        let mut left = days.abs();
        while left > 0 {
            z += step;
            if (1..=5).contains(&weekday(z)) {
                left -= 1;
            }
        }
    } else {
        z += days;
    }
    let r = civil_from_days(z);
    if !(1..=9999).contains(&r.y) {
        return bad("The result is outside the years 1 to 9999.");
    }
    json!({ "ok": true, "date": iso(r), "long": long(r), "weekday": WEEKDAYS[weekday(z) as usize],
            "days_between": z - days_from_civil(s) })
}

// ---------------------------------------------------------------- units

/// (category, [(id, name, factor to the base unit)]). Temperature is handled separately.
pub const UNITS: &[(&str, &str, &[(&str, &str, f64)])] = &[
    ("length", "Length", &[("mm", "Millimetre (mm)", 0.001), ("cm", "Centimetre (cm)", 0.01), ("m", "Metre (m)", 1.0), ("km", "Kilometre (km)", 1000.0),
        ("in", "Inch (in)", 0.0254), ("ft", "Foot (ft)", 0.3048), ("yd", "Yard (yd)", 0.9144), ("mi", "Mile (mi)", 1609.344), ("nmi", "Nautical mile", 1852.0), ("um", "Micrometre (µm)", 1e-6)]),
    ("mass", "Weight", &[("mg", "Milligram (mg)", 1e-6), ("g", "Gram (g)", 0.001), ("kg", "Kilogram (kg)", 1.0), ("t", "Tonne (t)", 1000.0),
        ("oz", "Ounce (oz)", 0.028349523125), ("lb", "Pound (lb)", 0.45359237), ("st", "Stone (st)", 6.35029318), ("ton_us", "US ton (short)", 907.18474), ("ton_uk", "Imperial ton (long)", 1016.0469088)]),
    ("temperature", "Temperature", &[("c", "Celsius (°C)", 0.0), ("f", "Fahrenheit (°F)", 0.0), ("k", "Kelvin (K)", 0.0)]),
    ("volume", "Volume and cooking", &[("ml", "Millilitre (mL)", 0.001), ("l", "Litre (L)", 1.0), ("m3", "Cubic metre (m³)", 1000.0),
        ("tsp", "Teaspoon (US)", 0.00492892159375), ("tbsp", "Tablespoon (US)", 0.01478676478125), ("floz", "Fluid ounce (US)", 0.0295735295625),
        ("cup", "Cup (US)", 0.2365882365), ("cup_m", "Cup (metric, 250 mL)", 0.25), ("pt", "Pint (US)", 0.473176473), ("qt", "Quart (US)", 0.946352946), ("gal", "Gallon (US)", 3.785411784),
        ("floz_uk", "Fluid ounce (imperial)", 0.0284130625), ("pt_uk", "Pint (imperial)", 0.56826125), ("gal_uk", "Gallon (imperial)", 4.54609), ("ft3", "Cubic foot", 28.316846592)]),
    ("area", "Area", &[("cm2", "Square centimetre", 1e-4), ("m2", "Square metre (m²)", 1.0), ("ha", "Hectare", 10000.0), ("km2", "Square kilometre", 1e6),
        ("in2", "Square inch", 0.00064516), ("ft2", "Square foot (sq ft)", 0.09290304), ("yd2", "Square yard", 0.83612736), ("acre", "Acre", 4046.8564224), ("mi2", "Square mile", 2589988.110336)]),
    ("speed", "Speed", &[("kmh", "Kilometres per hour", 1.0 / 3.6), ("mph", "Miles per hour", 0.44704), ("ms", "Metres per second", 1.0), ("kn", "Knot", 1852.0 / 3600.0), ("fts", "Feet per second", 0.3048)]),
    ("data", "Data size", &[("b", "Byte (B)", 1.0), ("kb", "Kilobyte (KB, 1000 B)", 1e3), ("mb", "Megabyte (MB)", 1e6), ("gb", "Gigabyte (GB)", 1e9), ("tb", "Terabyte (TB)", 1e12),
        ("kib", "Kibibyte (KiB, 1024 B)", 1024.0), ("mib", "Mebibyte (MiB)", 1048576.0), ("gib", "Gibibyte (GiB)", 1073741824.0), ("tib", "Tebibyte (TiB)", 1099511627776.0),
        ("bit", "Bit", 0.125), ("mbit", "Megabit (Mb)", 125000.0), ("gbit", "Gigabit (Gb)", 1.25e8)]),
    ("time", "Time", &[("ms", "Millisecond", 0.001), ("s", "Second", 1.0), ("min", "Minute", 60.0), ("h", "Hour", 3600.0), ("d", "Day", 86400.0), ("wk", "Week", 604800.0),
        ("mo", "Month (average)", 2629746.0), ("yr", "Year (average, 365.2425 days)", 31556952.0)]),
    ("pressure", "Pressure", &[("pa", "Pascal (Pa)", 1.0), ("kpa", "Kilopascal (kPa)", 1000.0), ("bar", "Bar", 1e5), ("psi", "Pound per sq inch (psi)", 6894.757293168361),
        ("atm", "Atmosphere (atm)", 101325.0), ("mmhg", "Millimetre of mercury", 133.322387415), ("inhg", "Inch of mercury", 3386.389)]),
    ("energy", "Energy", &[("j", "Joule (J)", 1.0), ("kj", "Kilojoule (kJ)", 1000.0), ("cal", "Calorie (cal)", 4.184), ("kcal", "Kilocalorie (food Calorie)", 4184.0),
        ("wh", "Watt-hour (Wh)", 3600.0), ("kwh", "Kilowatt-hour (kWh)", 3.6e6), ("btu", "BTU", 1055.05585262), ("ev", "Electronvolt (eV)", 1.602176634e-19)]),
];

fn to_kelvin(u: &str, v: f64) -> f64 {
    match u {
        "c" => v + 273.15,
        "f" => (v - 32.0) * 5.0 / 9.0 + 273.15,
        _ => v,
    }
}

fn from_kelvin(u: &str, k: f64) -> f64 {
    match u {
        "c" => k - 273.15,
        "f" => (k - 273.15) * 9.0 / 5.0 + 32.0,
        _ => k,
    }
}

pub fn convert(cat: &str, from: &str, to: &str, v: f64) -> Option<f64> {
    let (_, _, list) = UNITS.iter().find(|c| c.0 == cat)?;
    let f = list.iter().find(|u| u.0 == from)?;
    let t = list.iter().find(|u| u.0 == to)?;
    Some(if cat == "temperature" { from_kelvin(t.0, to_kelvin(f.0, v)) } else { v * f.2 / t.2 })
}

pub fn units_json(cat: &str, from: &str, to: &str, v: f64) -> Value {
    let Some((_, name, list)) = UNITS.iter().find(|c| c.0 == cat) else { return bad("Unknown category.") };
    if !v.is_finite() {
        return bad("Type a number to convert.");
    }
    if cat == "temperature" && to_kelvin(from, v) < 0.0 {
        return bad("That is below absolute zero (−273.15 °C), the coldest possible temperature.");
    }
    let Some(r) = convert(cat, from, to, v) else { return bad("Unknown unit.") };
    let fname = list.iter().find(|u| u.0 == from).map(|u| u.1).unwrap_or("");
    let tname = list.iter().find(|u| u.0 == to).map(|u| u.1).unwrap_or("");
    let table: Vec<Value> = list.iter().map(|u| {
        let x = convert(cat, from, u.0, v).unwrap();
        json!({ "id": u.0, "name": u.1, "value": x, "text": fmt_num(x, 10) })
    }).collect();
    let one = if cat == "temperature" { None } else { convert(cat, from, to, 1.0) };
    json!({ "ok": true, "category": name, "result": r, "result_text": fmt_num(r, 10),
            "text": format!("{} {} = {} {}", fmt_num(v, 10), fname, fmt_num(r, 10), tname),
            "factor": one.map(|f| format!("1 {} = {} {}", fname, fmt_num(f, 10), tname)), "table": table })
}

pub fn unit_list_json() -> Value {
    json!(UNITS.iter().map(|(id, name, list)| json!({ "id": id, "name": name,
        "units": list.iter().map(|u| json!({ "id": u.0, "name": u.1 })).collect::<Vec<_>>() })).collect::<Vec<_>>())
}

// ---------------------------------------------------------------- mortgages and loans

#[derive(Deserialize, Default, Clone)]
#[serde(default)]
pub struct MortgageOpts {
    /// "canada" (semi-annual compounding, CMHC insurance) or "loan" (compounded each payment).
    pub mode: String,
    pub price: f64,
    pub down: f64,
    /// Loan amount for "loan" mode.
    pub principal: f64,
    /// Annual rate in percent.
    pub rate: f64,
    pub years: f64,
    /// monthly, semi-monthly, bi-weekly, accelerated-bi-weekly, weekly, accelerated-weekly
    pub frequency: String,
    pub term: f64,
    /// Extra amount paid with every payment.
    pub extra: f64,
}

/// CMHC mortgage loan insurance premium rate for a loan-to-value ratio, or None above 95%.
pub fn cmhc_rate(ltv: f64) -> Option<f64> {
    let t = [(0.65, 0.006), (0.75, 0.017), (0.80, 0.024), (0.85, 0.028), (0.90, 0.031), (0.95, 0.04)];
    t.iter().find(|(l, _)| ltv <= *l + 1e-12).map(|x| x.1)
}

/// Minimum down payment for an insured purchase: 5% of the first $500,000 and 10% of the rest.
/// Purchases of $1.5 million or more need 20% (insurance is not available).
pub fn min_down(price: f64) -> f64 {
    if price >= 1_500_000.0 {
        price * 0.2
    } else if price <= 500_000.0 {
        price * 0.05
    } else {
        25_000.0 + (price - 500_000.0) * 0.1
    }
}

pub fn payment(p: f64, i: f64, n: f64) -> f64 {
    if i == 0.0 { p / n } else { p * i / (1.0 - (1.0 + i).powf(-n)) }
}

fn per_year(freq: &str) -> Option<f64> {
    Some(match freq {
        "monthly" => 12.0,
        "semi-monthly" => 24.0,
        "bi-weekly" | "accelerated-bi-weekly" => 26.0,
        "weekly" | "accelerated-weekly" => 52.0,
        _ => return None,
    })
}

pub fn mortgage_json(o: &MortgageOpts) -> Value {
    let canada = o.mode != "loan";
    let Some(n) = per_year(&o.frequency) else { return bad("Unknown payment frequency.") };
    if !(o.rate >= 0.0 && o.rate <= 50.0) {
        return bad("Enter an interest rate between 0 and 50%.");
    }
    if !(o.years >= 1.0 && o.years <= 50.0) {
        return bad("Enter an amortization between 1 and 50 years.");
    }
    let r = o.rate / 100.0;
    let mut notes: Vec<String> = vec![];
    let mut insurance = Value::Null;
    let principal = if canada {
        if !(o.price > 0.0) || o.down < 0.0 || o.down >= o.price {
            return bad("Enter a home price, and a down payment smaller than the price.");
        }
        let base = o.price - o.down;
        let need = min_down(o.price);
        if o.down + 0.005 < need {
            return bad(&format!("The minimum down payment for a {} home is {} ({}%).", money(o.price), money(need), fmt_num(need / o.price * 100.0, 3)));
        }
        let down_pct = o.down / o.price;
        if down_pct < 0.2 {
            let ltv = base / o.price;
            // Insured amortizations over 25 years (first-time buyers, new builds) carry 0.20 percentage
            // points more premium.
            let rate = cmhc_rate(ltv).unwrap_or(0.04) + if o.years > 25.0 { 0.002 } else { 0.0 };
            let prem = (base * rate * 100.0).round() / 100.0;
            insurance = json!({ "rate": rate * 100.0, "premium": prem, "premium_text": money(prem), "ltv": ltv * 100.0 });
            notes.push(format!("With less than 20% down, mortgage loan insurance is required. The premium of {} ({}% of the loan) is added to the mortgage. Ontario, Quebec and Saskatchewan also charge provincial sales tax on it, paid at closing.", money(prem), fmt_num(rate * 100.0, 3)));
            if o.years > 30.0 {
                notes.push("Insured mortgages are limited to 25 years, or 30 years for first-time buyers and new builds.".into());
            } else if o.years > 25.0 {
                notes.push("Insured mortgages over 25 years are allowed for first-time buyers and newly built homes only, and their premium is 0.20 percentage points higher (included above).".into());
            }
            base + prem
        } else {
            base
        }
    } else {
        if !(o.principal > 0.0) {
            return bad("Enter the amount borrowed.");
        }
        o.principal
    };
    // Rate per payment period.
    let periodic = |k: f64| if canada { (1.0 + r / 2.0).powf(2.0 / k) - 1.0 } else { r / k };
    let i = periodic(n);
    let accelerated = o.frequency.starts_with("accelerated");
    let pay = if accelerated {
        let monthly = (payment(principal, periodic(12.0), o.years * 12.0) * 100.0).round() / 100.0;
        monthly / if n == 26.0 { 2.0 } else { 4.0 }
    } else {
        payment(principal, i, o.years * n)
    };
    let pay = (pay * 100.0).round() / 100.0;
    let extra = o.extra.max(0.0);
    let term_periods = (o.term.max(0.0) * n).round() as i64;
    let mut bal = principal;
    let mut total_int = 0.0;
    let mut term_int = 0.0;
    let mut term_bal = principal;
    let mut term_paid = 0.0;
    let mut rows: Vec<Value> = vec![];
    let (mut y_int, mut y_prin, mut y_paid) = (0.0, 0.0, 0.0);
    let mut k: i64 = 0;
    let scheduled = (o.years * n).round() as i64;
    let max = scheduled + 10;
    while bal > 0.005 && k < max {
        let int = (bal * i * 100.0).round() / 100.0;
        let mut p = pay + extra;
        // The last scheduled payment clears the cents left over from rounding.
        if p - int > bal || (!accelerated && extra == 0.0 && k + 1 == scheduled) {
            p = bal + int;
        }
        let prin = p - int;
        if prin <= 0.0 {
            return bad("The payment does not cover the interest; the loan would never be repaid.");
        }
        bal -= prin;
        total_int += int;
        y_int += int;
        y_prin += prin;
        y_paid += p;
        k += 1;
        if k <= term_periods {
            term_int += int;
            term_paid += p;
            term_bal = bal.max(0.0);
        }
        if k % n as i64 == 0 || bal <= 0.005 {
            rows.push(json!({ "year": ((k - 1) / n as i64) + 1, "paid": y_paid, "interest": y_int, "principal": y_prin, "balance": bal.max(0.0) }));
            y_int = 0.0;
            y_prin = 0.0;
            y_paid = 0.0;
        }
    }
    let payoff_years = k as f64 / n;
    let yrs = (payoff_years + 1e-9).floor() as i64;
    let mos = ((payoff_years - yrs as f64) * 12.0).round() as i64;
    let (yrs, mos) = if mos == 12 { (yrs + 1, 0) } else { (yrs, mos) };
    json!({
        "ok": true, "principal": principal, "principal_text": money(principal),
        "payment": pay, "payment_text": money(pay), "payment_with_extra_text": money(pay + extra), "payments": k,
        "per_year": n, "periodic_rate": i, "effective_annual": ((1.0 + i).powf(n) - 1.0) * 100.0,
        "total_interest": total_int, "total_interest_text": money(total_int),
        "total_paid_text": money(principal + total_int),
        "term_interest_text": money(term_int), "term_paid_text": money(term_paid), "term_balance": term_bal, "term_balance_text": money(term_bal),
        "term_principal_text": money(principal - term_bal),
        "payoff_text": format!("{}{}", plural(yrs, "year"), if mos > 0 { format!(" {}", plural(mos, "month")) } else { String::new() }),
        "insurance": insurance, "notes": notes, "rows": rows,
    })
}

// ---------------------------------------------------------------- wasm

#[wasm_bindgen]
pub fn percent(mode: &str, a: f64, b: f64) -> String {
    percent_json(mode, a, b).to_string()
}

#[wasm_bindgen]
pub fn age(birth: &str, on: &str) -> String {
    age_json(birth, on).to_string()
}

#[wasm_bindgen]
pub fn date_diff(a: &str, b: &str, include_end: bool) -> String {
    diff_json(a, b, include_end).to_string()
}

#[wasm_bindgen]
pub fn date_add(start: &str, years: i32, months: i32, weeks: i32, days: i32, business: bool) -> String {
    add_json(start, years as i64, months as i64, weeks as i64, days as i64, business).to_string()
}

#[wasm_bindgen]
pub fn units(cat: &str, from: &str, to: &str, value: f64) -> String {
    units_json(cat, from, to, value).to_string()
}

#[wasm_bindgen]
pub fn unit_list() -> String {
    unit_list_json().to_string()
}

#[wasm_bindgen]
pub fn mortgage(opts_json: &str) -> String {
    match serde_json::from_str::<MortgageOpts>(opts_json) {
        Ok(o) => mortgage_json(&o).to_string(),
        Err(e) => bad(&format!("Bad options: {e}")).to_string(),
    }
}

/// A whole number in another base: binary, octal, decimal, hex and `extra` (2 to 36). `from` 0
/// reads the base from a 0x, 0b or 0o prefix, otherwise decimal.
#[wasm_bindgen]
pub fn bases(input: &str, from: u32, extra: u32) -> String {
    bases::bases_json(input, from, extra).to_string()
}

/// Text to its UTF-8 bytes in binary, octal, decimal and hex.
#[wasm_bindgen]
pub fn text_to_codes(text: &str) -> String {
    bases::text_encode_json(text).to_string()
}

/// Byte codes in `base` (2, 8, 10 or 16) back to text.
#[wasm_bindgen]
pub fn codes_to_text(input: &str, base: u32) -> String {
    bases::text_decode_json(input, base).to_string()
}

/// UTC offset in minutes written as UTC+5:30, for the time zone converter.
#[wasm_bindgen]
pub fn offset_label(minutes: i32) -> String {
    let s = if minutes < 0 { '−' } else { '+' };
    let m = minutes.abs();
    if m % 60 == 0 { format!("UTC{s}{}", m / 60) } else { format!("UTC{s}{}:{:02}", m / 60, m % 60) }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn d(s: &str) -> Date {
        parse_date(s).unwrap()
    }

    #[test]
    fn percentages() {
        assert_eq!(percent_json("of", 15.0, 80.0)["result_text"], "12");
        assert_eq!(percent_json("what", 30.0, 120.0)["result_text"], "25");
        assert_eq!(percent_json("change", 80.0, 100.0)["result_text"], "25");
        assert_eq!(percent_json("change", 100.0, 80.0)["result_text"], "-20");
        assert_eq!(percent_json("increase", 13.0, 100.0)["result_text"], "113");
        assert_eq!(percent_json("decrease", 25.0, 80.0)["result_text"], "60");
        assert_eq!(percent_json("of", 33.333, 3.0)["result_text"], "0.99999");
        assert_eq!(percent_json("what", 1.0, 0.0)["ok"], false);
        assert_eq!(fmt_num(1234567.891, 10), "1,234,567.891");
        assert_eq!(fmt_num(0.1 + 0.2, 12), "0.3");
    }

    #[test]
    fn civil_dates_round_trip() {
        assert_eq!(days_from_civil(d("1970-01-01")), 0);
        assert_eq!(days_from_civil(d("2000-03-01")), 11017);
        assert_eq!(weekday(days_from_civil(d("2026-12-20"))), 0); // a Sunday
        assert_eq!(weekday(days_from_civil(d("1867-07-01"))), 1); // Confederation, a Monday
        for z in (-800_000..800_000).step_by(997) {
            assert_eq!(days_from_civil(civil_from_days(z)), z);
        }
        assert!(parse_date("2025-02-29").is_none());
        assert!(parse_date("2024-02-29").is_some());
    }

    #[test]
    fn ages() {
        let a = age_json("1990-05-15", "2026-12-20");
        assert_eq!((a["years"].as_i64(), a["months"].as_i64(), a["days"].as_i64()), (Some(36), Some(7), Some(5)));
        assert_eq!(a["next_birthday"], "2027-05-15");
        assert_eq!(a["turning"], 37);
        assert_eq!(a["born_weekday"], "Tuesday");
        let b = age_json("2000-12-20", "2026-12-20");
        assert_eq!(b["years"], 26);
        assert_eq!(b["days_until"], 0);
        // 31 January to 28 February counts as one month.
        let c = age_json("2025-01-31", "2025-02-28");
        assert_eq!((c["months"].as_i64(), c["days"].as_i64()), (Some(1), Some(0)));
        assert_eq!(age_json("2030-01-01", "2026-01-01")["ok"], false);
    }

    #[test]
    fn differences_and_adding() {
        let x = diff_json("2026-01-01", "2026-12-25", false);
        assert_eq!(x["days"], 358);
        let (p, q) = (days_from_civil(d("2026-01-01")), days_from_civil(d("2026-12-25")));
        assert_eq!(x["business_days"].as_i64().unwrap(), (p..q).filter(|&z| (1..=5).contains(&weekday(z))).count() as i64);
        let y = diff_json("2026-01-01", "2026-01-31", true);
        assert_eq!(y["days"], 31);
        assert_eq!((y["months"].as_i64(), y["rem_days"].as_i64()), (Some(1), Some(0)));
        assert_eq!(diff_json("2026-03-10", "2026-03-01", false)["reversed"], true);
        // Brute-force the weekday count.
        let (a, b) = (days_from_civil(d("2025-06-04")), days_from_civil(d("2026-02-17")));
        let brute = (a..b).filter(|&z| (1..=5).contains(&weekday(z))).count() as i64;
        assert_eq!(business_days(a, b), brute);
        assert_eq!(add_json("2026-12-20", 0, 0, 0, 90, false)["date"], "2027-03-20");
        assert_eq!(add_json("2026-01-31", 0, 1, 0, 0, false)["date"], "2026-02-28");
        assert_eq!(add_json("2026-12-18", 0, 0, 0, 1, true)["date"], "2026-12-21"); // Friday + 1 business day
        assert_eq!(add_json("2026-12-21", 0, 0, 0, -1, true)["date"], "2026-12-18");
    }

    #[test]
    fn unit_conversions() {
        let close = |a: f64, b: f64| (a - b).abs() < 1e-9 * b.abs().max(1.0);
        assert!(close(convert("length", "mi", "km", 1.0).unwrap(), 1.609344));
        assert!(close(convert("mass", "kg", "lb", 1.0).unwrap(), 2.2046226218487757));
        assert!(close(convert("temperature", "c", "f", 100.0).unwrap(), 212.0));
        assert!(close(convert("temperature", "f", "c", -40.0).unwrap(), -40.0));
        assert!(close(convert("volume", "cup", "tbsp", 1.0).unwrap(), 16.0));
        assert!(close(convert("volume", "tbsp", "tsp", 1.0).unwrap(), 3.0));
        assert!(close(convert("data", "gib", "gb", 1.0).unwrap(), 1.073741824));
        assert!(close(convert("speed", "mph", "kmh", 60.0).unwrap(), 96.56064));
        assert!(close(convert("area", "acre", "ft2", 1.0).unwrap(), 43560.0));
        assert!(close(convert("pressure", "atm", "psi", 1.0).unwrap(), 14.695948775513449));
        assert_eq!(units_json("temperature", "c", "k", -300.0)["ok"], false);
        assert_eq!(units_json("length", "km", "mi", 5.0)["text"], "5 Kilometre (km) = 3.106855961 Mile (mi)");
    }

    /// Independent check of the Canadian payment with closed-form maths.
    #[test]
    fn canadian_mortgage() {
        let o = MortgageOpts { mode: "canada".into(), price: 625_000.0, down: 125_000.0, rate: 5.0, years: 25.0, frequency: "monthly".into(), term: 5.0, ..Default::default() };
        let r = mortgage_json(&o);
        assert_eq!(r["payment_text"], "$2,908.02");
        let i: f64 = 1.025f64.powf(1.0 / 6.0) - 1.0;
        let expect = 500_000.0 * i / (1.0 - (1.0 + i).powi(-300));
        assert!((r["payment"].as_f64().unwrap() - expect).abs() < 0.005);
        assert!(r["insurance"].is_null());
        // Balance after 5 years from the annuity formula.
        let pay = r["payment"].as_f64().unwrap();
        let bal5 = 500_000.0 * (1.0 + i).powi(60) - pay * ((1.0 + i).powi(60) - 1.0) / i;
        assert!((r["term_balance"].as_f64().unwrap() - bal5).abs() < 1.0, "{} vs {bal5}", r["term_balance"]);
        assert_eq!(r["payments"], 300);
        // Accelerated bi-weekly is half the monthly payment and pays off sooner.
        let mut a = o;
        a.frequency = "accelerated-bi-weekly".into();
        let ra = mortgage_json(&a);
        assert_eq!(ra["payment_text"], "$1,454.01");
        assert!(ra["payments"].as_i64().unwrap() < 26 * 25);
    }

    #[test]
    fn insurance_and_minimum_down() {
        assert_eq!(min_down(400_000.0), 20_000.0);
        assert_eq!(min_down(700_000.0), 45_000.0);
        assert_eq!(min_down(1_600_000.0), 320_000.0);
        let o = MortgageOpts { mode: "canada".into(), price: 500_000.0, down: 50_000.0, rate: 4.5, years: 25.0, frequency: "monthly".into(), term: 5.0, ..Default::default() };
        let r = mortgage_json(&o);
        assert_eq!(r["insurance"]["rate"], 3.1);
        assert_eq!(r["principal_text"], "$463,950.00");
        let low = MortgageOpts { down: 25_000.0, ..o.clone() };
        assert_eq!(mortgage_json(&low)["insurance"]["rate"], 4.0);
        // Over 25 years (first-time buyers): 0.20 percentage points more, 3.10% -> 3.30%.
        let thirty = MortgageOpts { years: 30.0, ..o.clone() };
        let r30 = mortgage_json(&thirty);
        assert!((r30["insurance"]["rate"].as_f64().unwrap() - 3.3).abs() < 1e-9, "{}", r30["insurance"]);
        assert_eq!(r30["insurance"]["premium"], 14_850.0);
        // Amortization must be at least a year.
        assert_eq!(mortgage_json(&MortgageOpts { years: 0.1, ..o })["ok"], false);
        let too_low = MortgageOpts { mode: "canada".into(), price: 700_000.0, down: 35_000.0, rate: 4.5, years: 25.0, frequency: "monthly".into(), ..Default::default() };
        assert_eq!(mortgage_json(&too_low)["ok"], false);
    }

    #[test]
    fn plain_loan() {
        // $30,000 car loan, 7% for 5 years, monthly: the standard amortization formula gives $594.04.
        let o = MortgageOpts { mode: "loan".into(), principal: 30_000.0, rate: 7.0, years: 5.0, frequency: "monthly".into(), ..Default::default() };
        let r = mortgage_json(&o);
        assert_eq!(r["payment_text"], "$594.04");
        assert_eq!(r["payments"], 60);
        let z = MortgageOpts { rate: 0.0, ..o };
        assert_eq!(mortgage_json(&z)["payment_text"], "$500.00");
        assert_eq!(offset_label(330), "UTC+5:30");
        assert_eq!(offset_label(-300), "UTC−5");
    }
}
