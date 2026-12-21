//! Money and everyday calculators: Canadian income tax (2026), sales tax, compound interest
//! with TFSA and RRSP helpers, BMI, tips and discounts.
//!
//! Sources (fetched December 2026, all canada.ca):
//! - CRA, "Current year tax rates and income brackets (2026)" (federal and provincial brackets,
//!   annual rates as used on the 2026 return; Quebec is administered by Revenu Québec).
//! - CRA, T4127 Payroll Deductions Formulas, 122nd edition (January 1, 2026) and 123rd edition
//!   (July 1, 2026): basic personal amounts and their phase-outs, Canada employment amount,
//!   Ontario surtax, health premium and tax reduction, BC tax reduction, Alberta supplemental
//!   credit, Yukon employment credit, CPP/CPP2/EI 2026 rates and maximums. Where a mid-year
//!   change was prorated for payroll, the annual ("Option 2") figure is used here: BC lowest rate
//!   5.6% and reduction $690, Newfoundland and Labrador basic amount $13,094, PEI 20% over $200,000.
//! - CRA, "Indexation adjustment for personal income tax and benefit amounts" (federal amounts).
//! - CRA, "GST/HST calculator (and rates)" (GST, HST and PST rates by province).
//! - CRA, "MP, DB, RRSP, DPSP, ALDA, TFSA limits, YMPE and the YAMPE" (RRSP and TFSA limits).
//! - Health Canada, "Canadian Guidelines for Body Weight Classification in Adults" (BMI classes).

use super::{bad, money};
use serde::Deserialize;
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

fn r2(x: f64) -> f64 {
    (x * 100.0).round() / 100.0
}

// ---------------------------------------------------------------- income tax (2026)

pub const TAX_YEAR: u32 = 2026;

// CPP, CPP2 and EI for 2026 (T4127 Tables 8.3–8.7).
const YMPE: f64 = 74_600.0;
const YAMPE: f64 = 85_000.0;
const CPP_EXEMPT: f64 = 3_500.0;
const CPP_RATE: f64 = 0.0595;
const CPP_BASE_RATE: f64 = 0.0495;
const CPP_MAX: f64 = 4_230.45;
const CPP2_RATE: f64 = 0.04;
const CPP2_MAX: f64 = 416.0;
const EI_MAX_EARNINGS: f64 = 68_900.0;
const EI_RATE: f64 = 0.0163;
const EI_MAX: f64 = 1_123.07;

// Federal (CRA 2026 brackets; indexation page; T4127 BPAF formula).
const FED: &[(f64, f64)] = &[(0.0, 0.14), (58_523.0, 0.205), (117_045.0, 0.26), (181_440.0, 0.29), (258_482.0, 0.33)];
const CEA: f64 = 1_501.0;
const RRSP_LIMIT: f64 = 33_810.0;

pub struct Prov {
    pub code: &'static str,
    pub name: &'static str,
    pub brackets: &'static [(f64, f64)],
    /// Basic personal amount; Manitoba and Yukon use a formula instead (0 here).
    pub bpa: f64,
}

pub const PROVINCES: &[Prov] = &[
    Prov { code: "AB", name: "Alberta", brackets: &[(0.0, 0.08), (61_200.0, 0.10), (154_259.0, 0.12), (185_111.0, 0.13), (246_813.0, 0.14), (370_220.0, 0.15)], bpa: 22_769.0 },
    Prov { code: "BC", name: "British Columbia", brackets: &[(0.0, 0.056), (50_363.0, 0.077), (100_728.0, 0.105), (115_648.0, 0.1229), (140_430.0, 0.147), (190_405.0, 0.168), (265_545.0, 0.205)], bpa: 13_216.0 },
    Prov { code: "MB", name: "Manitoba", brackets: &[(0.0, 0.108), (47_564.0, 0.1275), (101_200.0, 0.174)], bpa: 0.0 },
    Prov { code: "NB", name: "New Brunswick", brackets: &[(0.0, 0.094), (52_333.0, 0.14), (104_666.0, 0.16), (193_861.0, 0.195)], bpa: 13_664.0 },
    Prov { code: "NL", name: "Newfoundland and Labrador", brackets: &[(0.0, 0.087), (44_678.0, 0.145), (89_354.0, 0.158), (159_528.0, 0.178), (223_340.0, 0.198), (285_319.0, 0.208), (570_638.0, 0.213), (1_141_275.0, 0.218)], bpa: 13_094.0 },
    Prov { code: "NS", name: "Nova Scotia", brackets: &[(0.0, 0.0879), (30_995.0, 0.1495), (61_991.0, 0.1667), (97_417.0, 0.175), (157_124.0, 0.21)], bpa: 11_932.0 },
    Prov { code: "NT", name: "Northwest Territories", brackets: &[(0.0, 0.059), (53_003.0, 0.086), (106_009.0, 0.122), (172_346.0, 0.1405)], bpa: 18_198.0 },
    Prov { code: "NU", name: "Nunavut", brackets: &[(0.0, 0.04), (55_801.0, 0.07), (111_602.0, 0.09), (181_439.0, 0.115)], bpa: 19_659.0 },
    Prov { code: "ON", name: "Ontario", brackets: &[(0.0, 0.0505), (53_891.0, 0.0915), (107_785.0, 0.1116), (150_000.0, 0.1216), (220_000.0, 0.1316)], bpa: 12_989.0 },
    Prov { code: "PE", name: "Prince Edward Island", brackets: &[(0.0, 0.095), (33_928.0, 0.1347), (65_820.0, 0.166), (106_890.0, 0.1762), (142_520.0, 0.19), (200_000.0, 0.20)], bpa: 15_000.0 },
    Prov { code: "SK", name: "Saskatchewan", brackets: &[(0.0, 0.105), (54_532.0, 0.125), (155_805.0, 0.145)], bpa: 20_381.0 },
    Prov { code: "YT", name: "Yukon", brackets: &[(0.0, 0.064), (58_523.0, 0.09), (117_045.0, 0.109), (181_440.0, 0.128), (500_000.0, 0.15)], bpa: 0.0 },
];

fn bracket_tax(b: &[(f64, f64)], income: f64) -> f64 {
    let mut t = 0.0;
    for (i, &(from, rate)) in b.iter().enumerate() {
        let to = b.get(i + 1).map(|x| x.0).unwrap_or(f64::INFINITY);
        if income > from {
            t += (income.min(to) - from) * rate;
        }
    }
    t
}

fn bracket_rows(b: &[(f64, f64)], income: f64) -> Vec<Value> {
    b.iter()
        .enumerate()
        .map(|(i, &(from, rate))| {
            let to = b.get(i + 1).map(|x| x.0);
            let part = (income.min(to.unwrap_or(f64::INFINITY)) - from).max(0.0);
            json!({ "from": from, "to": to, "rate": rate * 100.0, "income": r2(part), "tax": r2(part * rate) })
        })
        .collect()
}

/// Federal basic personal amount for a net income (T4127 BPAF formula; Yukon mirrors it).
pub fn bpaf(ni: f64) -> f64 {
    if ni <= 181_440.0 {
        16_452.0
    } else if ni >= 258_482.0 {
        14_829.0
    } else {
        r2(16_452.0 - (ni - 181_440.0) * (1_623.0 / 77_042.0))
    }
}

/// Manitoba basic personal amount (T4127 BPAMB formula).
pub fn bpamb(ni: f64) -> f64 {
    if ni <= 200_000.0 {
        15_780.0
    } else if ni >= 400_000.0 {
        0.0
    } else {
        r2(15_780.0 - (ni - 200_000.0) * (15_780.0 / 200_000.0))
    }
}

#[derive(Deserialize, Default, Clone)]
#[serde(default)]
pub struct TaxOpts {
    pub province: String,
    /// Annual employment income (salary, wages, bonuses).
    pub employment: f64,
    /// Other taxable income with no CPP or EI (interest, rental profit, pension).
    pub other: f64,
    /// RRSP contributions deducted this year.
    pub rrsp: f64,
}

pub struct TaxResult {
    pub taxable: f64,
    pub federal: f64,
    pub provincial: f64,
    pub cpp: f64,
    pub cpp2: f64,
    pub ei: f64,
    pub detail: Value,
}

fn tax_core(o: &TaxOpts) -> Result<TaxResult, String> {
    let code = o.province.to_uppercase();
    if code == "QC" {
        return Err("Quebec residents file a separate Quebec return with Revenu Québec, and pay QPP and QPIP instead of CPP and part of EI. This calculator does not cover Quebec yet.".into());
    }
    let p = PROVINCES.iter().find(|p| p.code == code).ok_or("Choose a province or territory.")?;
    let emp = o.employment.max(0.0);
    let other = o.other.max(0.0);
    if !emp.is_finite() || !other.is_finite() || !o.rrsp.is_finite() {
        return Err("Type the income as a number.".into());
    }
    // CPP: base part is a credit, the enhanced part and CPP2 are deductions from income.
    let cpp = r2(((emp.min(YMPE) - CPP_EXEMPT).max(0.0) * CPP_RATE).min(CPP_MAX));
    let cpp_base = r2(cpp * CPP_BASE_RATE / CPP_RATE);
    let cpp_enh = r2(cpp - cpp_base);
    let cpp2 = r2(((emp.min(YAMPE) - YMPE).max(0.0) * CPP2_RATE).min(CPP2_MAX));
    let ei = r2((emp.min(EI_MAX_EARNINGS) * EI_RATE).min(EI_MAX));
    let rrsp = o.rrsp.max(0.0).min(emp + other);
    let taxable = r2((emp + other - rrsp - cpp_enh - cpp2).max(0.0));

    // Federal.
    let fed_gross = bracket_tax(FED, taxable);
    let bpa_f = bpaf(taxable);
    let cea = CEA.min(emp);
    let fed_credits = 0.14 * (bpa_f + cea + cpp_base + ei);
    let federal = r2((fed_gross - fed_credits).max(0.0));

    // Provincial or territorial.
    let low = p.brackets[0].1;
    let bpa_p = match p.code {
        "MB" => bpamb(taxable),
        "YT" => bpaf(taxable),
        _ => p.bpa,
    };
    let prov_gross = bracket_tax(p.brackets, taxable);
    let k1p = low * bpa_p;
    let k2p = low * (cpp_base + ei);
    let mut credits = k1p + k2p;
    let mut lines: Vec<Value> = vec![];
    if p.code == "YT" {
        let k4p = low * cea;
        credits += k4p;
    }
    if p.code == "AB" {
        // Alberta supplemental credit: 25% of the 8% credits above $4,896.
        let k5p = ((k1p + k2p) - 4_896.0).max(0.0) * 0.25;
        if k5p > 0.0 {
            lines.push(json!({ "label": "Alberta supplemental credit", "amount": -r2(k5p) }));
        }
        credits += k5p;
    }
    let t4 = (prov_gross - credits).max(0.0);
    let mut provincial = t4;
    if p.code == "ON" {
        let v1 = if t4 <= 5_818.0 { 0.0 } else if t4 <= 7_446.0 { 0.20 * (t4 - 5_818.0) } else { 0.20 * (t4 - 5_818.0) + 0.36 * (t4 - 7_446.0) };
        let s = (t4 + v1).min((2.0 * 300.0 - (t4 + v1)).max(0.0));
        let a = taxable;
        let v2 = if a <= 20_000.0 {
            0.0
        } else if a <= 36_000.0 {
            (0.06 * (a - 20_000.0)).min(300.0)
        } else if a <= 48_000.0 {
            (300.0 + 0.06 * (a - 36_000.0)).min(450.0)
        } else if a <= 72_000.0 {
            (450.0 + 0.25 * (a - 48_000.0)).min(600.0)
        } else if a <= 200_000.0 {
            (600.0 + 0.25 * (a - 72_000.0)).min(750.0)
        } else {
            (750.0 + 0.25 * (a - 200_000.0)).min(900.0)
        };
        if v1 > 0.0 {
            lines.push(json!({ "label": "Ontario surtax", "amount": r2(v1) }));
        }
        if s > 0.0 {
            lines.push(json!({ "label": "Ontario tax reduction", "amount": -r2(s) }));
        }
        lines.push(json!({ "label": "Ontario Health Premium", "amount": r2(v2) }));
        provincial = t4 + v1 - s + v2;
    }
    if p.code == "BC" {
        let s = if taxable <= 25_570.0 { 690.0 } else { (690.0 - (taxable - 25_570.0) * 0.0356).max(0.0) };
        let s = s.min(t4);
        if s > 0.0 {
            lines.push(json!({ "label": "BC tax reduction", "amount": -r2(s) }));
        }
        provincial = t4 - s;
    }
    let provincial = r2(provincial.max(0.0));
    let detail = json!({
        "province": p.code, "province_name": p.name,
        "federal_brackets": bracket_rows(FED, taxable),
        "provincial_brackets": bracket_rows(p.brackets, taxable),
        "federal_gross": r2(fed_gross), "federal_credits": r2(fed_credits),
        "provincial_gross": r2(prov_gross), "provincial_credits": r2(credits),
        "bpa_federal": bpa_f, "bpa_provincial": bpa_p, "cpp_base": cpp_base, "cpp_enhanced": cpp_enh,
        "provincial_lines": lines, "rrsp": r2(rrsp),
    });
    Ok(TaxResult { taxable, federal, provincial, cpp, cpp2, ei, detail })
}

/// Income tax only (federal + provincial), for marginal rates and RRSP refunds.
pub fn income_tax_only(o: &TaxOpts) -> Result<f64, String> {
    tax_core(o).map(|r| r.federal + r.provincial)
}

pub fn income_tax_json(o: &TaxOpts) -> Value {
    let r = match tax_core(o) {
        Ok(r) => r,
        Err(e) => return bad(&e),
    };
    let gross = o.employment.max(0.0) + o.other.max(0.0);
    let tax = r2(r.federal + r.provincial);
    let deductions = r2(tax + r.cpp + r.cpp2 + r.ei);
    let net = r2(gross - deductions);
    // Marginal rate on the next $100 of employment income (income tax only, and with CPP/EI).
    let mut up = o.clone();
    up.employment += 100.0;
    let next = tax_core(&up).ok();
    let marginal = next.as_ref().map(|n| n.federal + n.provincial - tax).unwrap_or(0.0);
    let marginal_all = next.as_ref().map(|n| (n.federal + n.provincial + n.cpp + n.cpp2 + n.ei) - deductions).unwrap_or(0.0);
    let avg = if gross > 0.0 { tax / gross * 100.0 } else { 0.0 };
    let mut d = r.detail;
    let o2 = d.as_object_mut().unwrap();
    for (k, v) in [
        ("ok", json!(true)), ("year", json!(TAX_YEAR)), ("gross", json!(r2(gross))), ("taxable", json!(r.taxable)),
        ("federal", json!(r.federal)), ("provincial", json!(r.provincial)), ("income_tax", json!(tax)),
        ("cpp", json!(r.cpp)), ("cpp2", json!(r.cpp2)), ("ei", json!(r.ei)), ("deductions", json!(deductions)),
        ("net", json!(net)), ("net_month", json!(r2(net / 12.0))), ("net_biweekly", json!(r2(net / 26.0))), ("net_week", json!(r2(net / 52.0))),
        ("average_rate", json!(r2(avg))), ("marginal_rate", json!(r2(marginal))), ("marginal_all", json!(r2(marginal_all))),
        ("net_text", json!(money(net))), ("tax_text", json!(money(tax))),
        ("rrsp_over_limit", json!(o.rrsp > RRSP_LIMIT)), ("rrsp_limit", json!(RRSP_LIMIT)),
    ] {
        o2.insert(k.into(), v);
    }
    d
}

// ---------------------------------------------------------------- sales tax

/// (code, name, GST or HST rate, PST/QST rate, name of the tax(es)).
pub const SALES: &[(&str, &str, f64, f64, &str)] = &[
    ("AB", "Alberta", 5.0, 0.0, "GST"),
    ("BC", "British Columbia", 5.0, 7.0, "GST + PST"),
    ("MB", "Manitoba", 5.0, 7.0, "GST + RST"),
    ("NB", "New Brunswick", 15.0, 0.0, "HST"),
    ("NL", "Newfoundland and Labrador", 15.0, 0.0, "HST"),
    ("NT", "Northwest Territories", 5.0, 0.0, "GST"),
    ("NS", "Nova Scotia", 14.0, 0.0, "HST"),
    ("NU", "Nunavut", 5.0, 0.0, "GST"),
    ("ON", "Ontario", 13.0, 0.0, "HST"),
    ("PE", "Prince Edward Island", 15.0, 0.0, "HST"),
    ("QC", "Quebec", 5.0, 9.975, "GST + QST"),
    ("SK", "Saskatchewan", 5.0, 6.0, "GST + PST"),
    ("YT", "Yukon", 5.0, 0.0, "GST"),
];

/// `mode` "add": tax on a price before tax. "remove": the price before tax inside a total.
/// `custom` (percent) replaces the provincial rates when `province` is "custom".
pub fn sales_tax_json(province: &str, amount: f64, mode: &str, custom: f64) -> Value {
    if !amount.is_finite() || amount < 0.0 {
        return bad("Type an amount of zero or more.");
    }
    let (name, a, b, label, hst) = if province == "custom" {
        if !custom.is_finite() || !(0.0..=100.0).contains(&custom) {
            return bad("Type a tax rate between 0 and 100.");
        }
        ("Custom rate", custom, 0.0, "tax", false)
    } else {
        match SALES.iter().find(|s| s.0 == province) {
            Some(s) => (s.1, s.2, s.3, s.4, s.4 == "HST"),
            None => return bad("Choose a province or territory."),
        }
    };
    let total_rate = a + b;
    let (before, t1, t2, total) = if mode == "remove" {
        let before = r2(amount / (1.0 + total_rate / 100.0));
        let t1 = r2(before * a / 100.0);
        let t2 = r2(amount - before - t1);
        (before, t1, t2, r2(amount))
    } else {
        let t1 = r2(amount * a / 100.0);
        let t2 = r2(amount * b / 100.0);
        (r2(amount), t1, t2, r2(amount + t1 + t2))
    };
    let mut parts = vec![];
    let first = if province == "custom" { "Tax" } else if hst { "HST" } else { "GST" };
    parts.push(json!({ "label": format!("{} ({})", first, pct_trim(a)), "amount": t1, "text": money(t1) }));
    if b > 0.0 {
        let second = match province { "QC" => "QST", "MB" => "RST", _ => "PST" };
        parts.push(json!({ "label": format!("{} ({})", second, pct_trim(b)), "amount": t2, "text": money(t2) }));
    }
    let tax = r2(t1 + t2);
    let sentence = if mode == "remove" {
        format!("{} including {} is {} before tax plus {} tax", money(total), label, money(before), money(tax))
    } else {
        format!("{} plus {} ({}) is {}", money(before), label, pct_trim(total_rate), money(total))
    };
    json!({ "ok": true, "province": province, "name": name, "label": label, "rate": total_rate, "before": before, "tax": tax, "total": total,
            "parts": parts, "sentence": sentence, "before_text": money(before), "tax_text": money(tax), "total_text": money(total) })
}

fn pct_trim(x: f64) -> String {
    let s = format!("{:.3}", x);
    let s = s.trim_end_matches('0').trim_end_matches('.');
    format!("{}%", s)
}

// ---------------------------------------------------------------- compound interest, TFSA, RRSP

#[derive(Deserialize, Default, Clone)]
#[serde(default)]
pub struct GrowthOpts {
    pub start: f64,
    pub contribution: f64,
    /// Contributions per year: 1, 4, 12, 26, 52.
    pub per_year: u32,
    /// Contributions at the start of each period (true) or the end (false).
    pub at_start: bool,
    /// Annual interest rate in percent.
    pub rate: f64,
    /// Compounding periods per year: 1, 2, 4, 12, 365.
    pub compound: u32,
    pub years: u32,
    /// Yearly increase of the contribution, in percent.
    pub raise: f64,
    /// Inflation in percent, to show the result in today's dollars (0 = none).
    pub inflation: f64,
}

pub fn growth_json(o: &GrowthOpts) -> Value {
    let vals = [o.start, o.contribution, o.rate, o.raise, o.inflation];
    if vals.iter().any(|v| !v.is_finite()) || o.start < 0.0 || o.contribution < 0.0 {
        return bad("Type amounts of zero or more.");
    }
    if o.years == 0 || o.years > 100 {
        return bad("Choose between 1 and 100 years.");
    }
    if o.rate < -50.0 || o.rate > 100.0 {
        return bad("Type a yearly rate between -50% and 100%.");
    }
    let m = if [1, 2, 4, 12, 26, 52].contains(&o.per_year) { o.per_year } else { 12 } as f64;
    let n = if [1, 2, 4, 12, 52, 365].contains(&o.compound) { o.compound } else { 12 } as f64;
    // Interest per contribution period, equivalent to the stated rate compounded n times a year.
    let rp = (1.0 + o.rate / 100.0 / n).powf(n / m) - 1.0;
    let mut bal = o.start;
    let mut paid = o.start;
    let mut c = o.contribution;
    let mut rows = vec![];
    for y in 1..=o.years {
        for _ in 0..(m as u32) {
            if o.at_start {
                bal += c;
                paid += c;
            }
            bal *= 1.0 + rp;
            if !o.at_start {
                bal += c;
                paid += c;
            }
        }
        rows.push(json!({ "year": y, "balance": r2(bal), "contributed": r2(paid), "interest": r2(bal - paid) }));
        c *= 1.0 + o.raise / 100.0;
    }
    let real = if o.inflation != 0.0 { Some(r2(bal / (1.0 + o.inflation / 100.0).powi(o.years as i32))) } else { None };
    let effective = ((1.0 + o.rate / 100.0 / n).powf(n) - 1.0) * 100.0;
    json!({ "ok": true, "balance": r2(bal), "contributed": r2(paid), "interest": r2(bal - paid), "rows": rows,
            "real": real, "effective_rate": effective, "balance_text": money(bal), "interest_text": money(bal - paid), "contributed_text": money(paid) })
}

/// TFSA dollar limits by year (CRA table "TFSA and ALDA dollar limits").
pub const TFSA_LIMITS: &[(u32, f64)] = &[
    (2009, 5_000.0), (2010, 5_000.0), (2011, 5_000.0), (2012, 5_000.0), (2013, 5_500.0), (2014, 5_500.0), (2015, 10_000.0),
    (2016, 5_500.0), (2017, 5_500.0), (2018, 5_500.0), (2019, 6_000.0), (2020, 6_000.0), (2021, 6_000.0), (2022, 6_000.0),
    (2023, 6_500.0), (2024, 7_000.0), (2025, 7_000.0), (2026, 7_000.0), (2027, 7_500.0),
];

/// TFSA room for `year`: every limit from the year the person turned 18 (and no earlier than
/// 2009), less contributions, plus withdrawals made in earlier years.
pub fn tfsa_room_json(birth_year: u32, year: u32, contributed: f64, withdrawn: f64) -> Value {
    if !(1900..=2100).contains(&birth_year) {
        return bad("Type a year of birth such as 1990.");
    }
    let first = (birth_year + 18).max(2009);
    if first > year {
        return json!({ "ok": true, "room": 0.0, "limit_total": 0.0, "first_year": first, "years": 0, "room_text": money(0.0), "this_year": 0.0,
                       "note": format!("TFSA room starts in {}, the year you turn 18.", first) });
    }
    let mut total = 0.0;
    let mut years = 0;
    for &(y, l) in TFSA_LIMITS {
        if y >= first && y <= year {
            total += l;
            years += 1;
        }
    }
    let this_year = TFSA_LIMITS.iter().find(|x| x.0 == year).map(|x| x.1).unwrap_or(0.0);
    let room = total - contributed.max(0.0) + withdrawn.max(0.0);
    json!({ "ok": true, "room": r2(room), "limit_total": total, "first_year": first, "years": years, "this_year": this_year,
            "room_text": money(room), "limit_text": money(total), "over": room < 0.0 })
}

/// The tax an RRSP contribution saves this year, from the 2026 income tax calculation.
pub fn rrsp_refund_json(province: &str, income: f64, contribution: f64) -> Value {
    let base = TaxOpts { province: province.into(), employment: income, ..Default::default() };
    let with = TaxOpts { rrsp: contribution, ..base.clone() };
    match (income_tax_only(&base), income_tax_only(&with)) {
        (Ok(a), Ok(b)) => {
            let refund = r2(a - b);
            let rate = if contribution > 0.0 { refund / contribution * 100.0 } else { 0.0 };
            let cap = (income * 0.18).min(RRSP_LIMIT);
            json!({ "ok": true, "refund": refund, "refund_text": money(refund), "rate": r2(rate), "limit": RRSP_LIMIT,
                    "eighteen": r2(cap), "over": contribution > RRSP_LIMIT })
        }
        (Err(e), _) | (_, Err(e)) => bad(&e),
    }
}

// ---------------------------------------------------------------- BMI, tip, discount

pub fn bmi_json(kg: f64, m: f64) -> Value {
    if !(kg.is_finite() && m.is_finite()) || kg <= 0.0 || m <= 0.0 {
        return bad("Type your height and weight.");
    }
    if !(0.5..=2.75).contains(&m) || !(10.0..=500.0).contains(&kg) {
        return bad("Check the height and weight: they look outside the human range.");
    }
    let bmi = kg / (m * m);
    let shown = (bmi * 10.0).round() / 10.0;
    let (class, risk) = if shown < 18.5 {
        ("Underweight", "Increased")
    } else if shown < 25.0 {
        ("Normal weight", "Least")
    } else if shown < 30.0 {
        ("Overweight", "Increased")
    } else if shown < 35.0 {
        ("Obese class I", "High")
    } else if shown < 40.0 {
        ("Obese class II", "Very high")
    } else {
        ("Obese class III", "Extremely high")
    };
    let lo = 18.5 * m * m;
    let hi = 24.9 * m * m;
    json!({ "ok": true, "bmi": shown, "class": class, "risk": risk, "normal_kg": [r2(lo), r2(hi)], "normal_lb": [r2(lo / 0.45359237), r2(hi / 0.45359237)] })
}

pub fn tip_json(bill: f64, tip_pct: f64, people: u32, round_up: bool) -> Value {
    if !(bill.is_finite() && tip_pct.is_finite()) || bill < 0.0 || tip_pct < 0.0 {
        return bad("Type the bill and a tip of zero or more.");
    }
    let n = people.max(1) as i64;
    let tip = r2(bill * tip_pct / 100.0);
    let total = r2(bill + tip);
    // Shares in whole cents: dividing floats and rounding up added a cent ($2.20 / 2 gave 1.11).
    let total_c = (total * 100.0).round() as i64;
    let mut each_c = (total_c + n - 1) / n; // each pays at least their share, to the cent
    let split_c = each_c; // the share before any rounding to whole dollars
    let mut each_rounded = false;
    if round_up {
        let up = (each_c + 99) / 100 * 100;
        each_rounded = up != each_c;
        each_c = up;
    }
    let each = each_c as f64 / 100.0;
    let collected = (each_c * n) as f64 / 100.0;
    json!({ "ok": true, "tip": tip, "total": total, "each": each, "collected": collected, "extra_tip": r2(collected - total),
            // What the split itself leaves over (10.00 three ways is 3.34 each: 0.02), apart from rounding up.
            "split_extra": r2((split_c * n) as f64 / 100.0 - total),
            "tip_text": money(tip), "total_text": money(total), "each_text": money(each), "rounded": each_rounded })
}

/// A price after one or two discounts in a row, and optionally sales tax on the result.
pub fn discount_json(price: f64, first: f64, second: f64, tax: f64) -> Value {
    if !(price.is_finite() && first.is_finite() && second.is_finite() && tax.is_finite()) || price < 0.0 {
        return bad("Type a price of zero or more.");
    }
    if !(0.0..=100.0).contains(&first) || !(0.0..=100.0).contains(&second) {
        return bad("Discounts must be between 0% and 100%.");
    }
    let after1 = price * (1.0 - first / 100.0);
    let after2 = after1 * (1.0 - second / 100.0);
    let sale = r2(after2);
    let saved = r2(price - sale);
    let effective = if price > 0.0 { (1.0 - after2 / price) * 100.0 } else { 0.0 };
    let tax_amt = r2(sale * tax.max(0.0) / 100.0);
    let final_price = r2(sale + tax_amt);
    let eff_text = {
        let s = format!("{:.2}", effective);
        s.trim_end_matches('0').trim_end_matches('.').to_string() + "%"
    };
    json!({ "ok": true, "sale": sale, "saved": saved, "effective": r2(effective), "tax": tax_amt, "final": final_price,
            "sale_text": money(sale), "saved_text": money(saved), "final_text": money(final_price), "effective_text": eff_text })
}

// ---------------------------------------------------------------- wasm exports

#[wasm_bindgen]
pub fn income_tax(opts_json: &str) -> String {
    match serde_json::from_str::<TaxOpts>(opts_json) {
        Ok(o) => income_tax_json(&o).to_string(),
        Err(_) => bad("Could not read the inputs.").to_string(),
    }
}

#[wasm_bindgen]
pub fn sales_tax(province: &str, amount: f64, mode: &str, custom: f64) -> String {
    sales_tax_json(province, amount, mode, custom).to_string()
}

#[wasm_bindgen]
pub fn sales_tax_rates() -> String {
    Value::Array(SALES.iter().map(|s| json!({ "code": s.0, "name": s.1, "gst": s.2, "pst": s.3, "label": s.4 })).collect()).to_string()
}

#[wasm_bindgen]
pub fn growth(opts_json: &str) -> String {
    match serde_json::from_str::<GrowthOpts>(opts_json) {
        Ok(o) => growth_json(&o).to_string(),
        Err(_) => bad("Could not read the inputs.").to_string(),
    }
}

#[wasm_bindgen]
pub fn tfsa_room(birth_year: u32, year: u32, contributed: f64, withdrawn: f64) -> String {
    tfsa_room_json(birth_year, year, contributed, withdrawn).to_string()
}

#[wasm_bindgen]
pub fn rrsp_refund(province: &str, income: f64, contribution: f64) -> String {
    rrsp_refund_json(province, income, contribution).to_string()
}

#[wasm_bindgen]
pub fn bmi(kg: f64, metres: f64) -> String {
    bmi_json(kg, metres).to_string()
}

#[wasm_bindgen]
pub fn tip(bill: f64, tip_pct: f64, people: u32, round_up: bool) -> String {
    tip_json(bill, tip_pct, people, round_up).to_string()
}

#[wasm_bindgen]
pub fn discount(price: f64, first: f64, second: f64, tax: f64) -> String {
    discount_json(price, first, second, tax).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tax(p: &str, emp: f64) -> Value {
        income_tax_json(&TaxOpts { province: p.into(), employment: emp, ..Default::default() })
    }
    fn f(v: &Value, k: &str) -> f64 {
        v[k].as_f64().unwrap()
    }

    #[test]
    fn ontario_60k_by_hand() {
        // Worked by hand from the CRA 2026 figures (see module docs):
        // CPP 56,500 × 5.95% = 3,361.75 (base 2,796.76, enhanced 565.00); EI 978.00; taxable 59,435.00.
        // Federal: 8,193.22 + 186.96 − 0.14 × (16,452 + 1,501 + 2,796.76 + 978) = 5,338.29.
        // Ontario: 2,721.50 + 507.28 − 0.0505 × (12,989 + 2,796.76 + 978) = 2,382.21, + health premium 600.
        let r = tax("ON", 60_000.0);
        assert_eq!(f(&r, "cpp"), 3_361.75);
        assert_eq!(f(&r, "ei"), 978.0);
        assert_eq!(f(&r, "taxable"), 59_435.0);
        assert!((f(&r, "federal") - 5_338.29).abs() < 0.02, "{}", r["federal"]);
        assert!((f(&r, "provincial") - 2_982.21).abs() < 0.02, "{}", r["provincial"]);
        assert!((f(&r, "net") - 47_339.75).abs() < 0.05, "{}", r["net"]);
    }

    #[test]
    fn maximums_and_phase_outs() {
        let r = tax("AB", 300_000.0);
        assert_eq!(f(&r, "cpp"), CPP_MAX);
        assert_eq!(f(&r, "cpp2"), CPP2_MAX);
        assert_eq!(f(&r, "ei"), EI_MAX);
        assert_eq!(f(&r, "bpa_federal"), 14_829.0);
        assert_eq!(bpaf(219_961.0), r2(16_452.0 - 38_521.0 * 1_623.0 / 77_042.0));
        assert_eq!(bpamb(300_000.0), 7_890.0);
        // Ontario surtax applies at high incomes.
        let on = tax("ON", 250_000.0);
        assert!(on["provincial_lines"].as_array().unwrap().iter().any(|l| l["label"] == "Ontario surtax"));
        // Marginal rate in Ontario's top bracket: 33% + 13.16% × 1.56 = 53.53%.
        let top = tax("ON", 400_000.0);
        assert!((f(&top, "marginal_rate") - 53.53).abs() < 0.02, "{}", top["marginal_rate"]);
    }

    #[test]
    fn low_incomes_pay_little_or_nothing() {
        let r = tax("ON", 15_000.0);
        assert_eq!(f(&r, "federal"), 0.0);
        assert_eq!(f(&r, "provincial"), 0.0);
        let bc = tax("BC", 24_000.0);
        assert_eq!(f(&bc, "provincial"), 0.0, "BC tax reduction clears it");
        assert_eq!(tax("QC", 50_000.0)["ok"], false);
        // Alberta's supplemental credit needs credits over $61,200, which basic claims never reach.
        let ab = tax("AB", 70_000.0);
        assert!(ab["provincial_lines"].as_array().unwrap().is_empty());
    }

    #[test]
    fn sales_tax_both_ways() {
        let on = sales_tax_json("ON", 100.0, "add", 0.0);
        assert_eq!(on["total"], 113.0);
        assert_eq!(on["sentence"], "$100.00 plus HST (13%) is $113.00");
        let qc = sales_tax_json("QC", 100.0, "add", 0.0);
        assert_eq!(qc["total"], 114.98);
        let back = sales_tax_json("QC", 114.98, "remove", 0.0);
        assert_eq!(back["before"], 100.0);
        let bc = sales_tax_json("BC", 50.0, "add", 0.0);
        assert_eq!(bc["tax"], 6.0);
        assert_eq!(sales_tax_json("custom", 10.0, "add", 8.0)["total"], 10.8);
    }

    #[test]
    fn growth_matches_closed_form() {
        // $10,000 at 6% compounded monthly for 10 years: 10,000 × (1.005)^120.
        let g = growth_json(&GrowthOpts { start: 10_000.0, per_year: 12, rate: 6.0, compound: 12, years: 10, ..Default::default() });
        assert!((f(&g, "balance") - 18_193.97).abs() < 0.01, "{}", g["balance"]);
        // $100 a month at the end of each month, 5% monthly, 20 years: 100 × ((1+r)^240 − 1) / r.
        let r = 0.05 / 12.0;
        let fv = 100.0 * ((1.0f64 + r).powi(240) - 1.0) / r;
        let g = growth_json(&GrowthOpts { contribution: 100.0, per_year: 12, rate: 5.0, compound: 12, years: 20, ..Default::default() });
        assert!((f(&g, "balance") - fv).abs() < 0.01);
        assert_eq!(f(&g, "contributed"), 24_000.0);
    }

    #[test]
    fn tfsa_room_from_birth_year() {
        // Born 1990 (18 before 2009): every limit 2009–2026 = 109,000.
        let t = tfsa_room_json(1990, 2026, 0.0, 0.0);
        assert_eq!(f(&t, "room"), 109_000.0);
        // Born 2005: turns 18 in 2023: 6,500 + 7,000 × 3.
        assert_eq!(f(&tfsa_room_json(2005, 2026, 1_000.0, 500.0), "room"), 27_000.0);
        assert_eq!(f(&tfsa_room_json(2010, 2026, 0.0, 0.0), "room"), 0.0);
    }

    #[test]
    fn rrsp_refund_is_marginal_tax() {
        let r = rrsp_refund_json("ON", 80_000.0, 5_000.0);
        // 80k in Ontario: federal 20.5% + Ontario 9.15% = 29.65% on the last $5,000.
        assert!((f(&r, "refund") - 1_482.5).abs() < 1.0, "{}", r["refund"]);
    }

    #[test]
    fn bmi_tip_discount() {
        let b = bmi_json(70.0, 1.75);
        assert_eq!(f(&b, "bmi"), 22.9);
        assert_eq!(b["class"], "Normal weight");
        assert_eq!(bmi_json(95.0, 1.75)["class"], "Obese class I");
        // Review finding: $2.20 between two is $1.10 each, not $1.11.
        let even = tip_json(2.20, 0.0, 2, false);
        assert_eq!(even["each"], 1.1);
        assert_eq!(even["extra_tip"], 0.0);
        let thirds = tip_json(10.0, 0.0, 3, false);
        assert_eq!(thirds["each"], 3.34);
        assert_eq!(thirds["split_extra"], 0.02);
        assert_eq!(tip_json(30.0, 0.0, 1, true)["rounded"], false);
        let t = tip_json(84.0, 18.0, 3, false);
        assert_eq!(f(&t, "tip"), 15.12);
        assert_eq!(f(&t, "each"), 33.04);
        let t = tip_json(84.0, 18.0, 3, true);
        assert_eq!(f(&t, "each"), 34.0);
        let d = discount_json(80.0, 25.0, 10.0, 13.0);
        assert_eq!(f(&d, "sale"), 54.0);
        assert_eq!(d["effective_text"], "32.5%");
        assert_eq!(f(&d, "final"), 61.02);
    }
}
