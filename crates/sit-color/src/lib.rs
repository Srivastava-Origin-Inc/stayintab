//! Colour conversion and contrast for the colour converter.
//!
//! Reads any CSS colour (hex, rgb(), hsl(), hwb(), oklab(), oklch() and the CSS named colours)
//! and writes it in every common form. Contrast follows WCAG 2.2 (relative luminance and the
//! 4.5 / 3 / 7 thresholds). OKLab/OKLCH follow Björn Ottosson's published definition, as CSS
//! Color 4 does, so values match what browsers compute.

use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

pub mod palette;

/// sRGB colour with each channel 0–1, plus alpha 0–1.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Rgb {
    pub r: f64,
    pub g: f64,
    pub b: f64,
    pub a: f64,
}

/// The CSS named colours (CSS Color Module Level 4), lower case, with their sRGB values.
const NAMED: &[(&str, u32)] = &[
    ("aliceblue", 0xf0f8ff), ("antiquewhite", 0xfaebd7), ("aqua", 0x00ffff), ("aquamarine", 0x7fffd4), ("azure", 0xf0ffff),
    ("beige", 0xf5f5dc), ("bisque", 0xffe4c4), ("black", 0x000000), ("blanchedalmond", 0xffebcd), ("blue", 0x0000ff),
    ("blueviolet", 0x8a2be2), ("brown", 0xa52a2a), ("burlywood", 0xdeb887), ("cadetblue", 0x5f9ea0), ("chartreuse", 0x7fff00),
    ("chocolate", 0xd2691e), ("coral", 0xff7f50), ("cornflowerblue", 0x6495ed), ("cornsilk", 0xfff8dc), ("crimson", 0xdc143c),
    ("cyan", 0x00ffff), ("darkblue", 0x00008b), ("darkcyan", 0x008b8b), ("darkgoldenrod", 0xb8860b), ("darkgray", 0xa9a9a9),
    ("darkgreen", 0x006400), ("darkgrey", 0xa9a9a9), ("darkkhaki", 0xbdb76b), ("darkmagenta", 0x8b008b), ("darkolivegreen", 0x556b2f),
    ("darkorange", 0xff8c00), ("darkorchid", 0x9932cc), ("darkred", 0x8b0000), ("darksalmon", 0xe9967a), ("darkseagreen", 0x8fbc8f),
    ("darkslateblue", 0x483d8b), ("darkslategray", 0x2f4f4f), ("darkslategrey", 0x2f4f4f), ("darkturquoise", 0x00ced1), ("darkviolet", 0x9400d3),
    ("deeppink", 0xff1493), ("deepskyblue", 0x00bfff), ("dimgray", 0x696969), ("dimgrey", 0x696969), ("dodgerblue", 0x1e90ff),
    ("firebrick", 0xb22222), ("floralwhite", 0xfffaf0), ("forestgreen", 0x228b22), ("fuchsia", 0xff00ff), ("gainsboro", 0xdcdcdc),
    ("ghostwhite", 0xf8f8ff), ("gold", 0xffd700), ("goldenrod", 0xdaa520), ("gray", 0x808080), ("green", 0x008000),
    ("greenyellow", 0xadff2f), ("grey", 0x808080), ("honeydew", 0xf0fff0), ("hotpink", 0xff69b4), ("indianred", 0xcd5c5c),
    ("indigo", 0x4b0082), ("ivory", 0xfffff0), ("khaki", 0xf0e68c), ("lavender", 0xe6e6fa), ("lavenderblush", 0xfff0f5),
    ("lawngreen", 0x7cfc00), ("lemonchiffon", 0xfffacd), ("lightblue", 0xadd8e6), ("lightcoral", 0xf08080), ("lightcyan", 0xe0ffff),
    ("lightgoldenrodyellow", 0xfafad2), ("lightgray", 0xd3d3d3), ("lightgreen", 0x90ee90), ("lightgrey", 0xd3d3d3), ("lightpink", 0xffb6c1),
    ("lightsalmon", 0xffa07a), ("lightseagreen", 0x20b2aa), ("lightskyblue", 0x87cefa), ("lightslategray", 0x778899), ("lightslategrey", 0x778899),
    ("lightsteelblue", 0xb0c4de), ("lightyellow", 0xffffe0), ("lime", 0x00ff00), ("limegreen", 0x32cd32), ("linen", 0xfaf0e6),
    ("magenta", 0xff00ff), ("maroon", 0x800000), ("mediumaquamarine", 0x66cdaa), ("mediumblue", 0x0000cd), ("mediumorchid", 0xba55d3),
    ("mediumpurple", 0x9370db), ("mediumseagreen", 0x3cb371), ("mediumslateblue", 0x7b68ee), ("mediumspringgreen", 0x00fa9a), ("mediumturquoise", 0x48d1cc),
    ("mediumvioletred", 0xc71585), ("midnightblue", 0x191970), ("mintcream", 0xf5fffa), ("mistyrose", 0xffe4e1), ("moccasin", 0xffe4b5),
    ("navajowhite", 0xffdead), ("navy", 0x000080), ("oldlace", 0xfdf5e6), ("olive", 0x808000), ("olivedrab", 0x6b8e23),
    ("orange", 0xffa500), ("orangered", 0xff4500), ("orchid", 0xda70d6), ("palegoldenrod", 0xeee8aa), ("palegreen", 0x98fb98),
    ("paleturquoise", 0xafeeee), ("palevioletred", 0xdb7093), ("papayawhip", 0xffefd5), ("peachpuff", 0xffdab9), ("peru", 0xcd853f),
    ("pink", 0xffc0cb), ("plum", 0xdda0dd), ("powderblue", 0xb0e0e6), ("purple", 0x800080), ("rebeccapurple", 0x663399),
    ("red", 0xff0000), ("rosybrown", 0xbc8f8f), ("royalblue", 0x4169e1), ("saddlebrown", 0x8b4513), ("salmon", 0xfa8072),
    ("sandybrown", 0xf4a460), ("seagreen", 0x2e8b57), ("seashell", 0xfff5ee), ("sienna", 0xa0522d), ("silver", 0xc0c0c0),
    ("skyblue", 0x87ceeb), ("slateblue", 0x6a5acd), ("slategray", 0x708090), ("slategrey", 0x708090), ("snow", 0xfffafa),
    ("springgreen", 0x00ff7f), ("steelblue", 0x4682b4), ("tan", 0xd2b48c), ("teal", 0x008080), ("thistle", 0xd8bfd8),
    ("tomato", 0xff6347), ("turquoise", 0x40e0d0), ("violet", 0xee82ee), ("wheat", 0xf5deb3), ("white", 0xffffff),
    ("whitesmoke", 0xf5f5f5), ("yellow", 0xffff00), ("yellowgreen", 0x9acd32),
];

fn from_u32(v: u32) -> Rgb {
    Rgb { r: ((v >> 16) & 255) as f64 / 255.0, g: ((v >> 8) & 255) as f64 / 255.0, b: (v & 255) as f64 / 255.0, a: 1.0 }
}

// ---------- Conversions ----------

fn hsl_to_rgb(h: f64, s: f64, l: f64) -> (f64, f64, f64) {
    let h = h.rem_euclid(360.0);
    let f = |n: f64| {
        let k = (n + h / 30.0) % 12.0;
        let a = s * l.min(1.0 - l);
        l - a * (k - 3.0).min(9.0 - k).clamp(-1.0, 1.0)
    };
    (f(0.0), f(8.0), f(4.0))
}

pub fn rgb_to_hsl(c: Rgb) -> (f64, f64, f64) {
    let max = c.r.max(c.g).max(c.b);
    let min = c.r.min(c.g).min(c.b);
    let l = (max + min) / 2.0;
    let d = max - min;
    if d.abs() < 1e-12 {
        return (0.0, 0.0, l);
    }
    let s = d / (1.0 - (2.0 * l - 1.0).abs());
    let h = if max == c.r { ((c.g - c.b) / d).rem_euclid(6.0) } else if max == c.g { (c.b - c.r) / d + 2.0 } else { (c.r - c.g) / d + 4.0 };
    (h * 60.0, s, l)
}

fn hwb_to_rgb(h: f64, w: f64, bl: f64) -> (f64, f64, f64) {
    if w + bl >= 1.0 {
        let g = w / (w + bl);
        return (g, g, g);
    }
    let (r, g, b) = hsl_to_rgb(h, 1.0, 0.5);
    let k = 1.0 - w - bl;
    (r * k + w, g * k + w, b * k + w)
}

fn to_linear(c: f64) -> f64 {
    if c.abs() <= 0.04045 { c / 12.92 } else { c.signum() * ((c.abs() + 0.055) / 1.055).powf(2.4) }
}
fn from_linear(c: f64) -> f64 {
    if c.abs() <= 0.0031308 { c * 12.92 } else { c.signum() * (1.055 * c.abs().powf(1.0 / 2.4) - 0.055) }
}

/// OKLab (L 0–1, a, b) from sRGB.
pub fn rgb_to_oklab(c: Rgb) -> (f64, f64, f64) {
    let (r, g, b) = (to_linear(c.r), to_linear(c.g), to_linear(c.b));
    let l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b).cbrt();
    let m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b).cbrt();
    let s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b).cbrt();
    (
        0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
    )
}

pub fn oklab_to_rgb(lab: (f64, f64, f64)) -> (f64, f64, f64) {
    let (l, a, b) = lab;
    let l_ = (l + 0.3963377774 * a + 0.2158037573 * b).powi(3);
    let m_ = (l - 0.1055613458 * a - 0.0638541728 * b).powi(3);
    let s_ = (l - 0.0894841775 * a - 1.2914855480 * b).powi(3);
    (
        from_linear(4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_),
        from_linear(-1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_),
        from_linear(-0.0041960863 * l_ - 0.7034186147 * m_ + 1.7076147010 * s_),
    )
}

pub fn rgb_to_oklch(c: Rgb) -> (f64, f64, f64) {
    let (l, a, b) = rgb_to_oklab(c);
    let ch = (a * a + b * b).sqrt();
    let h = if ch < 1e-4 { 0.0 } else { b.atan2(a).to_degrees().rem_euclid(360.0) };
    (l, ch, h)
}

fn in_gamut(r: f64, g: f64, b: f64) -> bool {
    [r, g, b].iter().all(|v| (-0.0005..=1.0005).contains(v))
}

/// OKLCH to sRGB, lowering chroma until the colour fits sRGB (as CSS gamut mapping does).
pub fn oklch_to_rgb(l: f64, c: f64, h: f64) -> ((f64, f64, f64), bool) {
    let conv = |ch: f64| oklab_to_rgb((l, ch * h.to_radians().cos(), ch * h.to_radians().sin()));
    let first = conv(c);
    if in_gamut(first.0, first.1, first.2) {
        return (first, true);
    }
    let (mut lo, mut hi) = (0.0, c);
    for _ in 0..30 {
        let mid = (lo + hi) / 2.0;
        let t = conv(mid);
        if in_gamut(t.0, t.1, t.2) { lo = mid } else { hi = mid }
    }
    (conv(lo), false)
}

/// WCAG 2 relative luminance.
pub fn luminance(c: Rgb) -> f64 {
    let f = |v: f64| if v <= 0.04045 { v / 12.92 } else { ((v + 0.055) / 1.055).powf(2.4) };
    0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b)
}

/// WCAG 2 contrast ratio, 1 to 21. A translucent foreground is first blended onto the background.
pub fn contrast_ratio(fg: Rgb, bg: Rgb) -> f64 {
    let fg = blend(fg, bg);
    let (a, b) = (luminance(fg), luminance(bg));
    (a.max(b) + 0.05) / (a.min(b) + 0.05)
}

fn blend(fg: Rgb, bg: Rgb) -> Rgb {
    let a = fg.a;
    Rgb { r: fg.r * a + bg.r * (1.0 - a), g: fg.g * a + bg.g * (1.0 - a), b: fg.b * a + bg.b * (1.0 - a), a: 1.0 }
}

// ---------- Parsing ----------

fn num(s: &str, scale_pct: f64) -> Result<f64, String> {
    let s = s.trim();
    if s == "none" {
        return Ok(0.0);
    }
    if let Some(p) = s.strip_suffix('%') {
        return p.trim().parse::<f64>().map(|v| v / 100.0 * scale_pct).map_err(|_| format!("“{}” is not a number.", s));
    }
    s.parse::<f64>().map_err(|_| format!("“{}” is not a number.", s))
}

fn hue(s: &str) -> Result<f64, String> {
    let s = s.trim();
    let (v, unit) = if let Some(v) = s.strip_suffix("deg") { (v, 1.0) } else if let Some(v) = s.strip_suffix("grad") { (v, 0.9) } else if let Some(v) = s.strip_suffix("rad") { (v, 180.0 / std::f64::consts::PI) } else if let Some(v) = s.strip_suffix("turn") { (v, 360.0) } else { (s, 1.0) };
    if v.trim() == "none" {
        return Ok(0.0);
    }
    v.trim().parse::<f64>().map(|x| x * unit).map_err(|_| format!("“{}” is not an angle.", s))
}

/// Function arguments, comma or space separated, with an optional "/ alpha".
fn args(inner: &str) -> (Vec<String>, Option<String>) {
    let (main, alpha) = match inner.split_once('/') {
        Some((m, a)) => (m, Some(a.trim().to_string())),
        None => (inner, None),
    };
    let parts: Vec<String> = main.split(|c: char| c == ',' || c.is_whitespace()).filter(|p| !p.is_empty()).map(String::from).collect();
    if alpha.is_none() && parts.len() == 4 {
        return (parts[..3].to_vec(), Some(parts[3].clone()));
    }
    (parts, alpha)
}

pub fn parse(input: &str) -> Result<Rgb, String> {
    let s = input.trim().to_ascii_lowercase();
    if s.is_empty() {
        return Err("Type a colour, such as #c2185b, rgb(194 24 91) or teal.".into());
    }
    let hexpart = s.strip_prefix('#').unwrap_or(&s);
    if hexpart.chars().all(|c| c.is_ascii_hexdigit()) && matches!(hexpart.len(), 3 | 4 | 6 | 8) && (s.starts_with('#') || hexpart.chars().any(|c| c.is_ascii_digit())) {
        let full: String = if hexpart.len() <= 4 { hexpart.chars().flat_map(|c| [c, c]).collect() } else { hexpart.to_string() };
        let v = u32::from_str_radix(&full, 16).unwrap();
        let (rgb, a) = if full.len() == 8 { (v >> 8, (v & 255) as f64 / 255.0) } else { (v, 1.0) };
        let mut c = from_u32(rgb);
        c.a = a;
        return Ok(c);
    }
    if s == "transparent" {
        return Ok(Rgb { r: 0.0, g: 0.0, b: 0.0, a: 0.0 });
    }
    if let Some((_, v)) = NAMED.iter().find(|(n, _)| *n == s) {
        return Ok(from_u32(*v));
    }
    let (func, inner) = s.split_once('(').ok_or_else(|| format!("“{}” is not a colour this tool knows.", input.trim()))?;
    let inner = inner.trim_end().strip_suffix(')').ok_or("A closing bracket is missing.")?;
    let (p, alpha) = args(inner);
    if p.len() != 3 {
        return Err(format!("{}() needs three values.", func.trim()));
    }
    let a = match alpha {
        Some(a) => num(&a, 1.0)?.clamp(0.0, 1.0),
        None => 1.0,
    };
    let (r, g, b) = match func.trim() {
        "rgb" | "rgba" => (num(&p[0], 255.0)? / 255.0, num(&p[1], 255.0)? / 255.0, num(&p[2], 255.0)? / 255.0),
        "hsl" | "hsla" => hsl_to_rgb(hue(&p[0])?, num(&p[1], 100.0)? / 100.0, num(&p[2], 100.0)? / 100.0),
        "hwb" => hwb_to_rgb(hue(&p[0])?, num(&p[1], 100.0)? / 100.0, num(&p[2], 100.0)? / 100.0),
        "oklab" => oklab_to_rgb((num(&p[0], 1.0)?, num(&p[1], 0.4)?, num(&p[2], 0.4)?)),
        "oklch" => oklch_to_rgb(num(&p[0], 1.0)?, num(&p[1], 0.4)?, hue(&p[2])?).0,
        f => return Err(format!("{}() colours are not supported; use hex, rgb, hsl, hwb, oklab or oklch.", f)),
    };
    Ok(Rgb { r: r.clamp(0.0, 1.0), g: g.clamp(0.0, 1.0), b: b.clamp(0.0, 1.0), a })
}

// ---------- Output ----------

fn byte(v: f64) -> u8 {
    (v.clamp(0.0, 1.0) * 255.0).round() as u8
}

pub fn hex(c: Rgb) -> String {
    let base = format!("#{:02x}{:02x}{:02x}", byte(c.r), byte(c.g), byte(c.b));
    if c.a < 1.0 { format!("{}{:02x}", base, byte(c.a)) } else { base }
}

fn trim(v: f64, places: usize) -> String {
    let s = format!("{:.*}", places, v);
    let s = if s.contains('.') { s.trim_end_matches('0').trim_end_matches('.').to_string() } else { s };
    if s == "-0" { "0".into() } else { s }
}

fn alpha_suffix(c: Rgb) -> String {
    if c.a < 1.0 { format!(" / {}", trim(c.a, 3)) } else { String::new() }
}

pub(crate) fn nearest_name(c: Rgb) -> (String, bool) {
    let lab = rgb_to_oklab(c);
    let mut best = ("", f64::MAX);
    for (n, v) in NAMED {
        let o = rgb_to_oklab(from_u32(*v));
        let d = (lab.0 - o.0).powi(2) + (lab.1 - o.1).powi(2) + (lab.2 - o.2).powi(2);
        if d < best.1 {
            best = (n, d);
        }
    }
    (best.0.to_string(), best.1 < 1e-9)
}

pub fn convert_json(input: &str) -> Value {
    let c = match parse(input) {
        Ok(c) => c,
        Err(e) => return json!({ "ok": false, "error": e }),
    };
    let (r, g, b) = (byte(c.r), byte(c.g), byte(c.b));
    let (h, s, l) = rgb_to_hsl(c);
    let max = c.r.max(c.g).max(c.b);
    let min = c.r.min(c.g).min(c.b);
    let (ol, oa, ob) = rgb_to_oklab(c);
    let (cl, cc, ch) = rgb_to_oklch(c);
    let k = 1.0 - max;
    let cmyk = if k >= 1.0 { [0.0, 0.0, 0.0, 100.0] } else { [(1.0 - c.r - k) / (1.0 - k) * 100.0, (1.0 - c.g - k) / (1.0 - k) * 100.0, (1.0 - c.b - k) / (1.0 - k) * 100.0, k * 100.0] };
    let (name, exact) = nearest_name(c);
    let lum = luminance(c);
    let white = Rgb { r: 1.0, g: 1.0, b: 1.0, a: 1.0 };
    let black = Rgb { r: 0.0, g: 0.0, b: 0.0, a: 1.0 };
    let a = alpha_suffix(c);
    json!({
        "ok": true,
        "hex": hex(c),
        "rgb": format!("rgb({} {} {}{})", r, g, b, a),
        "rgb_legacy": if c.a < 1.0 { format!("rgba({}, {}, {}, {})", r, g, b, trim(c.a, 3)) } else { format!("rgb({}, {}, {})", r, g, b) },
        "hsl": format!("hsl({} {}% {}%{})", trim(h, 1), trim(s * 100.0, 1), trim(l * 100.0, 1), a),
        "hwb": format!("hwb({} {}% {}%{})", trim(h, 1), trim(min * 100.0, 1), trim((1.0 - max) * 100.0, 1), a),
        "oklch": format!("oklch({}% {} {}{})", trim(cl * 100.0, 2), trim(cc, 4), trim(ch, 2), a),
        "oklab": format!("oklab({}% {} {}{})", trim(ol * 100.0, 2), trim(oa, 4), trim(ob, 4), a),
        "cmyk": format!("cmyk({}% {}% {}% {}%)", trim(cmyk[0], 0), trim(cmyk[1], 0), trim(cmyk[2], 0), trim(cmyk[3], 0)),
        "channels": { "r": r, "g": g, "b": b, "a": c.a, "h": h, "s": s, "l": l },
        "name": name,
        "name_exact": exact,
        "luminance": (lum * 10000.0).round() / 10000.0,
        "on_white": (contrast_ratio(c, white) * 100.0).round() / 100.0,
        "on_black": (contrast_ratio(c, black) * 100.0).round() / 100.0,
        "text_on_it": if contrast_ratio(white, c) >= contrast_ratio(black, c) { "#ffffff" } else { "#000000" },
    })
}

/// Lightness steps of the colour in OKLCH (hue and chroma kept, gamut-mapped), light to dark.
pub fn shades_json(input: &str) -> Value {
    let c = match parse(input) {
        Ok(c) => c,
        Err(e) => return json!({ "ok": false, "error": e }),
    };
    let (_, ch, h) = rgb_to_oklch(c);
    let steps = [97.0, 93.0, 86.0, 77.0, 67.0, 57.0, 47.0, 38.0, 29.0, 21.0];
    let list: Vec<Value> = steps
        .iter()
        .map(|l| {
            let ((r, g, b), _) = oklch_to_rgb(l / 100.0, ch, h);
            let s = Rgb { r: r.clamp(0.0, 1.0), g: g.clamp(0.0, 1.0), b: b.clamp(0.0, 1.0), a: 1.0 };
            json!({ "l": l, "hex": hex(s) })
        })
        .collect();
    json!({ "ok": true, "shades": list })
}

/// The foreground's lightness moved, in OKLCH, just far enough to reach `target` on `bg`.
fn fix_lightness(fg: Rgb, bg: Rgb, target: f64) -> Option<Rgb> {
    let (_, ch, h) = rgb_to_oklch(fg);
    let (l0, _, _) = rgb_to_oklch(fg);
    let mut best: Option<(f64, Rgb)> = None;
    for dir in [-1.0, 1.0] {
        let mut l = l0;
        while (0.0..=1.0).contains(&l) {
            let ((r, g, b), _) = oklch_to_rgb(l, ch, h);
            let cand = Rgb { r: r.clamp(0.0, 1.0), g: g.clamp(0.0, 1.0), b: b.clamp(0.0, 1.0), a: 1.0 };
            if contrast_ratio(cand, bg) >= target {
                let d = (l - l0).abs();
                if best.map(|(bd, _)| d < bd).unwrap_or(true) {
                    best = Some((d, cand));
                }
                break;
            }
            l += dir * 0.005;
        }
    }
    best.map(|(_, c)| c)
}

pub fn contrast_json(fg: &str, bg: &str) -> Value {
    let (f, b) = match (parse(fg), parse(bg)) {
        (Ok(f), Ok(b)) => (f, b),
        (Err(e), _) => return json!({ "ok": false, "error": format!("Text colour: {}", e) }),
        (_, Err(e)) => return json!({ "ok": false, "error": format!("Background: {}", e) }),
    };
    let bg_opaque = blend(b, Rgb { r: 1.0, g: 1.0, b: 1.0, a: 1.0 });
    let ratio = contrast_ratio(f, bg_opaque);
    let r2 = (ratio * 100.0).floor() / 100.0; // WCAG says do not round up
    let checks = [("Normal text, AA", 4.5), ("Large text, AA", 3.0), ("Normal text, AAA", 7.0), ("Large text, AAA", 4.5), ("Icons and UI parts, AA", 3.0)];
    let suggest = |t: f64| if ratio >= t { Value::Null } else { fix_lightness(blend(f, bg_opaque), bg_opaque, t).map(|c| json!(hex(c))).unwrap_or(Value::Null) };
    json!({
        "ok": true,
        "ratio": r2,
        "checks": checks.iter().map(|(n, t)| json!({ "name": n, "need": t, "pass": ratio >= *t })).collect::<Vec<_>>(),
        "suggest_aa": suggest(4.5),
        "suggest_aaa": suggest(7.0),
        "fg": hex(f),
        "bg": hex(bg_opaque),
    })
}

#[wasm_bindgen]
pub fn convert(input: &str) -> String {
    convert_json(input).to_string()
}

#[wasm_bindgen]
pub fn contrast(fg: &str, bg: &str) -> String {
    contrast_json(fg, bg).to_string()
}

#[wasm_bindgen]
pub fn shades(input: &str) -> String {
    shades_json(input).to_string()
}

/// The main colours of a picture (RGBA pixels), `k` of them at most, largest share first.
#[wasm_bindgen]
pub fn palette(rgba: &[u8], w: u32, h: u32, k: u32) -> String {
    palette::palette_json(rgba, w, h, k).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_every_syntax_to_the_same_colour() {
        let want = "#c2185b";
        for s in ["#c2185b", "C2185B", "rgb(194, 24, 91)", "rgb(194 24 91)", "rgba(194,24,91,1)", "hsl(336.4 78% 42.7%)", "hwb(336.4 9.4% 23.9%)"] {
            assert_eq!(convert_json(s)["hex"], want, "{}", s);
        }
        assert_eq!(convert_json("#abc")["hex"], "#aabbcc");
        assert_eq!(convert_json("rebeccapurple")["hex"], "#663399");
        assert_eq!(convert_json("rgb(0 0 255 / 50%)")["hex"], "#0000ff80");
        assert_eq!(convert_json("#ff000080")["rgb_legacy"], "rgba(255, 0, 0, 0.502)");
        assert_eq!(convert_json("oklch(62.8% 0.2577 29.23)")["hex"], "#ff0000");
        assert_eq!(convert_json("oklab(100% 0 0)")["hex"], "#ffffff");
        assert_eq!(convert_json("hsl(0.5turn 100% 50%)")["hex"], "#00ffff");
        assert_eq!(convert_json("nonsense")["ok"], false);
        assert_eq!(convert_json("rgb(1 2)")["ok"], false);
    }

    #[test]
    fn writes_every_format() {
        let v = convert_json("#c2185b");
        assert_eq!(v["rgb"], "rgb(194 24 91)");
        assert_eq!(v["hsl"], "hsl(336.4 78% 42.7%)");
        assert_eq!(v["cmyk"], "cmyk(0% 88% 53% 24%)");
        assert!(v["oklch"].as_str().unwrap().starts_with("oklch(53.1"), "{}", v["oklch"]);
        assert_eq!(convert_json("#ff0000")["oklch"], "oklch(62.8% 0.2577 29.23)");
        assert_eq!(convert_json("teal")["name"], "teal");
        assert_eq!(convert_json("teal")["name_exact"], true);
        assert_eq!(convert_json("#ffffff")["text_on_it"], "#000000");
        assert_eq!(convert_json("#000000")["cmyk"], "cmyk(0% 0% 0% 100%)");
    }

    #[test]
    fn named_colours_are_complete_and_sorted() {
        assert_eq!(NAMED.len(), 148);
        assert!(NAMED.windows(2).all(|w| w[0].0 < w[1].0));
    }

    #[test]
    fn wcag_contrast() {
        let v = contrast_json("#000", "#fff");
        assert_eq!(v["ratio"], 21.0);
        let v = contrast_json("#777777", "#ffffff");
        assert_eq!(v["ratio"], 4.47, "the classic just-fails grey");
        assert_eq!(v["checks"][0]["pass"], false);
        assert_eq!(v["checks"][1]["pass"], true);
        let fix = v["suggest_aa"].as_str().unwrap();
        let ratio = contrast_json(fix, "#ffffff")["ratio"].as_f64().unwrap();
        assert!((4.5..4.7).contains(&ratio), "{} {}", fix, ratio);
        assert!(contrast_json("#000", "#fff")["suggest_aa"].is_null());
        // Translucent text is blended first.
        assert!(contrast_json("rgb(0 0 0 / 0.5)", "#fff")["ratio"].as_f64().unwrap() < 5.0);
    }

    #[test]
    fn shades_run_light_to_dark() {
        let v = shades_json("#c2185b");
        let s = v["shades"].as_array().unwrap();
        assert_eq!(s.len(), 10);
        let lum: Vec<f64> = s.iter().map(|x| luminance(parse(x["hex"].as_str().unwrap()).unwrap())).collect();
        assert!(lum.windows(2).all(|w| w[0] > w[1]), "{:?}", lum);
    }
}
