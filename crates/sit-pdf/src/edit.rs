//! Editing tools: add text, ticks and white-out boxes; fill and flatten form fields; replace
//! pages with pictures (for redaction); and pull the pictures out of a PDF.

use super::*;
use lopdf::StringFormat;
use std::cell::RefCell;
use std::collections::{BTreeMap, HashMap};

fn num(o: &Object) -> Option<f64> {
    o.as_float().ok().map(|f| f as f64).or_else(|| o.as_i64().ok().map(|i| i as f64))
}

fn resolve<'a>(doc: &'a Document, o: &'a Object) -> &'a Object {
    match o {
        Object::Reference(r) => doc.get_object(*r).unwrap_or(o),
        _ => o,
    }
}

fn invert(m: [f64; 6]) -> [f64; 6] {
    let det = m[0] * m[3] - m[1] * m[2];
    let (a, b, c, d) = (m[3] / det, -m[1] / det, -m[2] / det, m[0] / det);
    [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])]
}

fn apply(m: &[f64; 6], x: f64, y: f64) -> (f64, f64) {
    (m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5])
}

fn rect_of(doc: &Document, o: Option<&Object>) -> Option<[f64; 4]> {
    let a = resolve(doc, o?).as_array().ok()?;
    let v: Vec<f64> = a.iter().filter_map(|x| num(resolve(doc, x))).collect();
    if v.len() != 4 {
        return None;
    }
    Some([v[0].min(v[2]), v[1].min(v[3]), v[0].max(v[2]), v[1].max(v[3])])
}

/// A PDF text string as Rust text (UTF-16 with a byte-order mark, or PDFDocEncoding ~ Latin-1).
fn text_of(b: &[u8]) -> String {
    if b.starts_with(&[0xFE, 0xFF]) {
        let u: Vec<u16> = b[2..].chunks_exact(2).map(|c| u16::from_be_bytes([c[0], c[1]])).collect();
        String::from_utf16_lossy(&u)
    } else if b.starts_with(&[0xEF, 0xBB, 0xBF]) {
        String::from_utf8_lossy(&b[3..]).into_owned()
    } else {
        b.iter().map(|&c| c as char).collect()
    }
}

/// Rust text as a PDF text string: plain when it is ASCII, UTF-16 otherwise.
fn text_obj(s: &str) -> Object {
    if s.chars().all(|c| (c as u32) < 127) {
        Object::String(s.as_bytes().to_vec(), StringFormat::Literal)
    } else {
        let mut b = vec![0xFE, 0xFF];
        for u in s.encode_utf16() {
            b.extend_from_slice(&u.to_be_bytes());
        }
        Object::String(b, StringFormat::Hexadecimal)
    }
}

fn stroke(it: &EditItem) -> f64 {
    if it.stroke > 0.0 { it.stroke.min(40.0) } else { 2.0 }
}

fn f(x: f64) -> String {
    let s = format!("{:.3}", x);
    let s = s.trim_end_matches('0').trim_end_matches('.');
    if s == "-0" { "0".into() } else { s.into() }
}

// ---------- Edit: text, ticks, crosses and boxes ----------

/// One thing to draw. Position and size are fractions of the page as displayed (origin top-left).
#[derive(serde::Deserialize, Debug, Clone, Default)]
#[serde(default)]
pub struct EditItem {
    pub page: u32,
    /// "text", "check", "cross", "box" (filled rectangle, e.g. white-out), "outline", "ellipse"
    /// (in the box), "line" and "arrow" (from points[0] to points[1]) or "ink" (through points).
    pub kind: String,
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
    pub text: String,
    /// Text size in points.
    pub size: f64,
    pub color: String,
    pub bold: bool,
    /// For line, arrow and ink: points as fractions of the page as displayed (origin top-left).
    pub points: Vec<[f64; 2]>,
    /// Line width in points for outline, ellipse, line, arrow and ink (default 2; outline 1.5).
    pub stroke: f64,
    /// Text: "helvetica" (default), "times" or "courier", the fonts every PDF reader has.
    pub font: String,
    pub italic: bool,
    pub underline: bool,
    /// Text: each line's width in points, as measured where it was typed (for the underline).
    pub widths: Vec<f64>,
    /// Text: "right" puts the end of each line at x instead of its start (amounts in a column).
    pub align: String,
}

/// The standard font for a family and style: its PDF name, the resource name used for it, and
/// where its first baseline sits in a line box 1.2 × the size (as browsers lay out the same
/// metric-compatible fonts: Arial, Times New Roman, Courier New).
fn std_font(family: &str, bold: bool, italic: bool) -> (&'static str, &'static str, f64) {
    match (family, bold, italic) {
        ("times", false, false) => ("Times-Roman", "SitETR", 0.94),
        ("times", true, false) => ("Times-Bold", "SitETB", 0.94),
        ("times", false, true) => ("Times-Italic", "SitETI", 0.94),
        ("times", true, true) => ("Times-BoldItalic", "SitETJ", 0.94),
        ("courier", false, false) => ("Courier", "SitECR", 0.87),
        ("courier", true, false) => ("Courier-Bold", "SitECB", 0.87),
        ("courier", false, true) => ("Courier-Oblique", "SitECI", 0.87),
        ("courier", true, true) => ("Courier-BoldOblique", "SitECJ", 0.87),
        (_, false, false) => ("Helvetica", "SitER", BASELINE),
        (_, true, false) => ("Helvetica-Bold", "SitEB", BASELINE),
        (_, false, true) => ("Helvetica-Oblique", "SitEI", BASELINE),
        (_, true, true) => ("Helvetica-BoldOblique", "SitEJ", BASELINE),
    }
}

/// The ratio of Helvetica's first baseline to its size, inside a line box 1.2 × the size
/// (the same box the browser preview uses), so the saved text lands where it was shown.
const BASELINE: f64 = 0.95;
const LINE: f64 = 1.2;

pub fn edit_pdf(bytes: &[u8], items: &[EditItem]) -> Result<(Vec<u8>, bool), String> {
    if items.is_empty() {
        return Err("Add something to the page first.".into());
    }
    let mut doc = load(bytes, "The file")?;
    let pages = doc.get_pages();
    // Fonts are added as they are used, one object per family and style.
    let mut fonts: BTreeMap<&'static str, ObjectId> = BTreeMap::new();
    let mut by_page: BTreeMap<u32, Vec<&EditItem>> = BTreeMap::new();
    for it in items {
        by_page.entry(it.page).or_default().push(it);
    }
    let mut lost = false;
    for (p, list) in by_page {
        let pid = *pages.get(&p).ok_or(format!("Page {} does not exist.", p))?;
        let (pw, ph, _) = display_frame(&doc, pid)?;
        let mut s = String::new();
        for it in list {
            let (x, top, w, h) = (it.x * pw, ph - it.y * ph, it.w * pw, it.h * ph);
            let (r, g, b) = hex_rgb(if it.color.is_empty() { "#000000" } else { &it.color });
            let pt = |fx: f64, fy: f64| format!("{} {}", f(x + fx * w), f(top - fy * h));
            let lw = (0.12 * w.min(h)).max(0.5);
            match it.kind.as_str() {
                "box" => s += &format!("q {} {} {} rg {} {} {} {} re f Q\n", f(r), f(g), f(b), f(x), f(top - h), f(w), f(h)),
                "outline" => s += &format!("q {} {} {} RG {} w {} {} {} {} re S Q\n", f(r), f(g), f(b), f(if it.stroke > 0.0 { it.stroke } else { 1.5 }), f(x), f(top - h), f(w), f(h)),
                "ellipse" => {
                    // Four Bézier curves (k = 0.5523 places the control points on a circle).
                    let (cx, cy, rx, ry, k) = (x + w / 2.0, top - h / 2.0, w / 2.0, h / 2.0, 0.552_284_7);
                    s += &format!(
                        "q {} {} {} RG {} w {} {} m {} {} {} {} {} {} c {} {} {} {} {} {} c {} {} {} {} {} {} c {} {} {} {} {} {} c S Q\n",
                        f(r), f(g), f(b), f(stroke(it)),
                        f(cx + rx), f(cy),
                        f(cx + rx), f(cy + k * ry), f(cx + k * rx), f(cy + ry), f(cx), f(cy + ry),
                        f(cx - k * rx), f(cy + ry), f(cx - rx), f(cy + k * ry), f(cx - rx), f(cy),
                        f(cx - rx), f(cy - k * ry), f(cx - k * rx), f(cy - ry), f(cx), f(cy - ry),
                        f(cx + k * rx), f(cy - ry), f(cx + rx), f(cy - k * ry), f(cx + rx), f(cy)
                    );
                }
                "line" | "arrow" | "ink" => {
                    let ps: Vec<(f64, f64)> = it.points.iter().map(|q| (q[0] * pw, ph - q[1] * ph)).collect();
                    if ps.len() < 2 {
                        return Err(format!("A {} needs at least two points.", it.kind));
                    }
                    let lw = stroke(it);
                    let mut path = format!("{} {} m", f(ps[0].0), f(ps[0].1));
                    for q in &ps[1..] {
                        path += &format!(" {} {} l", f(q.0), f(q.1));
                    }
                    s += &format!("q {} {} {} RG {} w 1 J 1 j {} S Q\n", f(r), f(g), f(b), f(lw), path);
                    if it.kind == "arrow" {
                        // A head at the end, its size following the line width.
                        let (a, z) = (ps[ps.len() - 2], ps[ps.len() - 1]);
                        let ang = (z.1 - a.1).atan2(z.0 - a.0);
                        let len = 7.0 + 3.0 * lw;
                        let wing = |t: f64| (z.0 - len * (ang + t).cos(), z.1 - len * (ang + t).sin());
                        let (l, rr) = (wing(0.45), wing(-0.45));
                        s += &format!("q {} {} {} rg {} {} m {} {} l {} {} l h f Q\n", f(r), f(g), f(b), f(z.0), f(z.1), f(l.0), f(l.1), f(rr.0), f(rr.1));
                    }
                }
                "check" => s += &format!("q {} {} {} RG {} w 1 J 1 j {} m {} l {} l S Q\n", f(r), f(g), f(b), f(lw), pt(0.12, 0.55), pt(0.4, 0.85), pt(0.88, 0.15)),
                "cross" => s += &format!("q {} {} {} RG {} w 1 J {} m {} l S {} m {} l S Q\n", f(r), f(g), f(b), f(lw), pt(0.15, 0.15), pt(0.85, 0.85), pt(0.85, 0.15), pt(0.15, 0.85)),
                "text" => {
                    let size = if it.size > 0.0 { it.size } else { 12.0 };
                    let (base_font, font, baseline) = std_font(it.font.as_str(), it.bold, it.italic);
                    if !fonts.contains_key(font) {
                        let id = doc.add_object(dictionary! { "Type" => "Font", "Subtype" => "Type1", "BaseFont" => base_font, "Encoding" => "WinAnsiEncoding" });
                        fonts.insert(font, id);
                    }
                    for (i, line) in it.text.split('\n').enumerate() {
                        let (enc, l) = encode_winansi(line.trim_end_matches('\r'));
                        lost |= l;
                        if enc.is_empty() {
                            continue;
                        }
                        let base = top - size * (baseline + LINE * i as f64);
                        let width = || match it.font.as_str() {
                            "courier" => enc.len() as f64 * 0.6 * size,
                            "times" => text_width(&enc, it.bold, size) * 0.9,
                            _ => text_width(&enc, it.bold, size),
                        };
                        let x = if it.align == "right" { x - width() } else { x };
                        s += &format!("BT /{} {} Tf {} {} {} rg {} {} Td {} Tj ET\n", font, f(size), f(r), f(g), f(b), f(x), f(base), pdf_string(&enc));
                        if it.underline {
                            // As measured where it was typed; otherwise from the font's widths
                            // (Courier: every character 0.6 em; Times: near Helvetica's).
                            let w = match it.widths.get(i) {
                                Some(&w) if w > 0.0 => w,
                                _ if it.font == "courier" => enc.len() as f64 * 0.6 * size,
                                _ => text_width(&enc, it.bold, size) * if it.font == "times" { 0.9 } else { 1.0 },
                            };
                            let (uy, ut) = (base - size * 0.12, (size * 0.06).max(0.5));
                            s += &format!("q {} {} {} rg {} {} {} {} re f Q\n", f(r), f(g), f(b), f(x), f(uy - ut / 2.0), f(w), f(ut));
                        }
                    }
                }
                k => return Err(format!("Unknown item: {}", k)),
            }
        }
        let res: Vec<(&[u8], &str, Object)> = fonts.iter().map(|(name, id)| (b"Font".as_slice(), *name, Object::Reference(*id))).collect();
        overlay(&mut doc, pid, &s, &res, false)?;
    }
    Ok((save(&mut doc)?, lost))
}

// ---------- Forms ----------

#[derive(Clone, Default)]
struct Inh {
    ft: Vec<u8>,
    ff: i64,
    v: Option<Object>,
    da: Option<Vec<u8>>,
    q: i64,
    opt: Option<Object>,
    maxlen: i64,
}

struct FieldNode {
    id: ObjectId,
    name: String,
    label: String,
    inh: Inh,
    widgets: Vec<ObjectId>,
}

fn walk(doc: &Document, id: ObjectId, parent: &str, up: &Inh, out: &mut Vec<FieldNode>, depth: u32, seen: &mut HashSet<ObjectId>) {
    // Each object once: a field tree that reuses children (a hostile file) would otherwise be
    // walked an exponential number of times.
    if depth > 30 || !seen.insert(id) {
        return;
    }
    let d = match doc.get_dictionary(id) {
        Ok(d) => d,
        Err(_) => return,
    };
    let part = d.get(b"T").ok().and_then(|t| t.as_str().ok()).map(text_of);
    let name = match (&part, parent.is_empty()) {
        (Some(p), true) => p.clone(),
        (Some(p), false) => format!("{}.{}", parent, p),
        (None, _) => parent.to_string(),
    };
    let mut inh = up.clone();
    if let Ok(n) = d.get(b"FT").and_then(|o| o.as_name()) {
        inh.ft = n.to_vec();
    }
    if let Some(n) = d.get(b"Ff").ok().and_then(|o| resolve(doc, o).as_i64().ok()) {
        inh.ff = n;
    }
    if let Ok(v) = d.get(b"V") {
        inh.v = Some(resolve(doc, v).clone());
    }
    if let Ok(s) = d.get(b"DA").and_then(|o| o.as_str()) {
        inh.da = Some(s.to_vec());
    }
    if let Some(n) = d.get(b"Q").ok().and_then(|o| o.as_i64().ok()) {
        inh.q = n;
    }
    if let Ok(o) = d.get(b"Opt") {
        inh.opt = Some(resolve(doc, o).clone());
    }
    if let Some(n) = d.get(b"MaxLen").ok().and_then(|o| resolve(doc, o).as_i64().ok()) {
        inh.maxlen = n;
    }
    let kids: Vec<ObjectId> = d
        .get(b"Kids")
        .ok()
        .and_then(|k| resolve(doc, k).as_array().ok())
        .map(|a| a.iter().filter_map(|o| o.as_reference().ok()).collect())
        .unwrap_or_default();
    let (fields, widgets): (Vec<ObjectId>, Vec<ObjectId>) = kids.into_iter().partition(|k| doc.get_dictionary(*k).map(|kd| kd.has(b"T")).unwrap_or(false));
    for k in &fields {
        walk(doc, *k, &name, &inh, out, depth + 1, seen);
    }
    let widgets = if d.get(b"Kids").is_err() || (fields.is_empty() && widgets.is_empty()) {
        if d.get(b"Subtype").and_then(|o| o.as_name()).map(|n| n == b"Widget").unwrap_or(false) || d.has(b"Rect") { vec![id] } else { vec![] }
    } else {
        widgets
    };
    if !widgets.is_empty() && part.is_some() {
        let label = d.get(b"TU").ok().and_then(|t| t.as_str().ok()).map(text_of).unwrap_or_default();
        out.push(FieldNode { id, name, label, inh, widgets });
    }
}

fn fields(doc: &Document) -> Vec<FieldNode> {
    let mut out = vec![];
    let form = doc.catalog().ok().and_then(|c| c.get(b"AcroForm").ok()).map(|o| resolve(doc, o).clone());
    let (list, top) = match form {
        Some(Object::Dictionary(f)) => {
            let mut top = Inh::default();
            if let Ok(s) = f.get(b"DA").and_then(|o| o.as_str()) {
                top.da = Some(s.to_vec());
            }
            if let Some(q) = f.get(b"Q").ok().and_then(|o| o.as_i64().ok()) {
                top.q = q;
            }
            (f.get(b"Fields").ok().and_then(|o| resolve(doc, o).as_array().ok().cloned()).unwrap_or_default(), top)
        }
        _ => return out,
    };
    let mut seen = HashSet::new();
    for o in list {
        if let Ok(id) = o.as_reference() {
            walk(doc, id, "", &top, &mut out, 0, &mut seen);
        }
    }
    out
}

fn kind_of(n: &FieldNode) -> &'static str {
    let ff = n.inh.ff;
    match n.inh.ft.as_slice() {
        b"Tx" => "text",
        b"Btn" if ff & (1 << 16) != 0 => "button",
        b"Btn" if ff & (1 << 15) != 0 => "radio",
        b"Btn" => "checkbox",
        b"Ch" if ff & (1 << 17) != 0 => "dropdown",
        b"Ch" => "list",
        b"Sig" => "signature",
        _ => "other",
    }
}

/// The "on" appearance name of a check box or radio button widget.
fn on_state(doc: &Document, w: ObjectId) -> String {
    let d = match doc.get_dictionary(w) {
        Ok(d) => d,
        Err(_) => return "Yes".into(),
    };
    let n = d.get(b"AP").ok().map(|o| resolve(doc, o)).and_then(|o| o.as_dict().ok()).and_then(|ap| ap.get(b"N").ok()).map(|o| resolve(doc, o));
    if let Some(Object::Dictionary(n)) = n {
        for (k, _) in n.iter() {
            if k != b"Off" {
                return String::from_utf8_lossy(k).into_owned();
            }
        }
    }
    "Yes".into()
}

fn options(doc: &Document, n: &FieldNode) -> Vec<[String; 2]> {
    let mut out = vec![];
    if let Some(Object::Array(a)) = &n.inh.opt {
        for o in a {
            match resolve(doc, o) {
                Object::String(s, _) => out.push([text_of(s), text_of(s)]),
                Object::Array(p) if p.len() == 2 => {
                    let e = resolve(doc, &p[0]).as_str().map(text_of).unwrap_or_default();
                    let v = resolve(doc, &p[1]).as_str().map(text_of).unwrap_or_default();
                    out.push([e, v]);
                }
                _ => {}
            }
        }
    }
    out
}

fn page_of_annots(doc: &Document) -> HashMap<ObjectId, u32> {
    let mut m = HashMap::new();
    for (no, pid) in doc.get_pages() {
        if let Ok(d) = doc.get_dictionary(pid) {
            if let Some(a) = d.get(b"Annots").ok().and_then(|o| resolve(doc, o).as_array().ok()) {
                for o in a {
                    if let Ok(r) = o.as_reference() {
                        m.insert(r, no);
                    }
                }
            }
        }
    }
    m
}

fn value_json(doc: &Document, n: &FieldNode, kind: &str) -> Value {
    match (&n.inh.v, kind) {
        (Some(Object::Name(v)), "checkbox") => Value::Bool(v != b"Off"),
        (_, "checkbox") => Value::Bool(false),
        (Some(Object::Name(v)), _) => Value::String(if v == b"Off" { String::new() } else { String::from_utf8_lossy(v).into_owned() }),
        (Some(Object::String(s, _)), _) => Value::String(text_of(s)),
        (Some(Object::Array(a)), _) => Value::String(a.first().and_then(|o| resolve(doc, o).as_str().ok()).map(text_of).unwrap_or_default()),
        _ => Value::String(String::new()),
    }
}

/// The form's fields as JSON: name, label, kind, current value, choices, flags, and where each
/// of its boxes sits on the page as displayed (fractions, origin top-left).
pub fn form_json(bytes: &[u8]) -> Result<Value, String> {
    let doc = load(bytes, "The file")?;
    let pages = doc.get_pages();
    let annot_page = page_of_annots(&doc);
    let mut frames: HashMap<u32, (f64, f64, [f64; 6])> = HashMap::new();
    let mut list = vec![];
    let xfa = doc.catalog().ok().and_then(|c| c.get(b"AcroForm").ok()).map(|o| resolve(&doc, o)).and_then(|o| o.as_dict().ok()).map(|f| f.has(b"XFA")).unwrap_or(false);
    // A dynamic XFA form (Adobe LiveCycle, e.g. Canada's IRCC forms): the real form exists only in
    // its XFA data, built by Adobe Reader; the ordinary PDF pages hold a "Please wait..." stand-in.
    let dynamic_xfa = doc.catalog().ok().and_then(|c| c.get(b"NeedsRendering").ok()).and_then(|o| o.as_bool().ok()).unwrap_or(false);
    for n in fields(&doc) {
        let kind = kind_of(&n);
        if kind == "button" || kind == "other" {
            continue;
        }
        let mut ws = vec![];
        for w in &n.widgets {
            let wd = match doc.get_dictionary(*w) {
                Ok(d) => d,
                Err(_) => continue,
            };
            let page = annot_page.get(w).copied().or_else(|| wd.get(b"P").ok().and_then(|p| p.as_reference().ok()).and_then(|r| pages.iter().find(|(_, id)| **id == r).map(|(n, _)| *n)));
            let (Some(page), Some(r)) = (page, rect_of(&doc, wd.get(b"Rect").ok())) else { continue };
            if !frames.contains_key(&page) {
                frames.insert(page, display_frame(&doc, pages[&page])?);
            }
            let (pw, ph, m) = frames[&page];
            let inv = invert(m);
            let c = [apply(&inv, r[0], r[1]), apply(&inv, r[2], r[3]), apply(&inv, r[0], r[3]), apply(&inv, r[2], r[1])];
            let x0 = c.iter().map(|p| p.0).fold(f64::MAX, f64::min);
            let x1 = c.iter().map(|p| p.0).fold(f64::MIN, f64::max);
            let y0 = c.iter().map(|p| p.1).fold(f64::MAX, f64::min);
            let y1 = c.iter().map(|p| p.1).fold(f64::MIN, f64::max);
            let hidden = wd.get(b"F").ok().and_then(|o| o.as_i64().ok()).map(|f| f & 2 != 0).unwrap_or(false);
            // Hidden, or with no size (a placeholder such as an invisible signature field).
            if hidden || (r[2] - r[0]).abs() < 1.0 || (r[3] - r[1]).abs() < 1.0 {
                continue;
            }
            ws.push(json!({ "page": page, "rect": [x0 / pw, (ph - y1) / ph, x1 / pw, (ph - y0) / ph], "on": on_state(&doc, *w), "h": y1 - y0 }));
        }
        if ws.is_empty() {
            continue; // nothing on any page to fill in
        }
        let ff = n.inh.ff;
        list.push(json!({
            "name": n.name, "label": n.label, "kind": kind,
            "value": value_json(&doc, &n, kind),
            "options": options(&doc, &n),
            "readonly": ff & 1 != 0, "required": ff & 2 != 0,
            "multiline": kind == "text" && ff & (1 << 12) != 0,
            "password": kind == "text" && ff & (1 << 13) != 0,
            "comb": kind == "text" && ff & (1 << 24) != 0 && n.inh.maxlen > 0,
            "maxlen": n.inh.maxlen,
            "widgets": ws,
        }));
    }
    Ok(json!({ "pages": pages.len(), "fields": list, "xfa": xfa, "dynamic_xfa": dynamic_xfa }))
}

/// Size and colour from a default-appearance string such as "/Helv 0 Tf 0 g".
fn parse_da(da: &[u8]) -> (f64, String) {
    let s = String::from_utf8_lossy(da);
    let t: Vec<&str> = s.split_whitespace().collect();
    let mut size = 0.0;
    let mut color = "0 g".to_string();
    for (i, w) in t.iter().enumerate() {
        match *w {
            "Tf" if i >= 1 => size = t[i - 1].parse().unwrap_or(0.0),
            "g" if i >= 1 => color = format!("{} g", t[i - 1]),
            "rg" if i >= 3 => color = format!("{} {} {} rg", t[i - 3], t[i - 2], t[i - 1]),
            _ => {}
        }
    }
    (size, color)
}

fn wrap(text: &str, width: f64, size: f64) -> Vec<Vec<u8>> {
    let mut lines = vec![];
    for para in text.split('\n') {
        let mut cur: Vec<u8> = vec![];
        for word in para.split(' ') {
            let (wb, _) = encode_winansi(word);
            let mut try_line = cur.clone();
            if !try_line.is_empty() {
                try_line.push(b' ');
            }
            try_line.extend_from_slice(&wb);
            if text_width(&try_line, false, size) <= width || cur.is_empty() {
                cur = try_line;
            } else {
                lines.push(std::mem::take(&mut cur));
                cur = wb;
            }
        }
        lines.push(cur);
    }
    lines
}

/// A text box's appearance: the value in Helvetica, sized and aligned as the field asks.
fn text_appearance(text: &str, w: f64, h: f64, da: &[u8], q: i64, multiline: bool, comb: i64, password: bool) -> (String, bool) {
    let (da_size, color) = parse_da(da);
    let shown: String = if password { "*".repeat(text.chars().count()) } else { text.to_string() };
    let (enc, lost) = encode_winansi(&shown.replace('\n', " "));
    let mut s = format!("/Tx BMC q 1 1 {} {} re W n BT /SitHelv ", f((w - 2.0).max(0.0)), f((h - 2.0).max(0.0)));
    if multiline {
        let size = if da_size > 0.0 { da_size } else { 10.0f64.min((h - 4.0).max(4.0)) };
        let lines = wrap(&shown, w - 4.0, size);
        s += &format!("{} Tf {}", f(size), color);
        for (i, l) in lines.iter().enumerate() {
            let y = h - 2.0 - size * (0.9 + 1.15 * i as f64);
            if y < -size {
                break;
            }
            s += &format!(" 1 0 0 1 2 {} Tm {} Tj", f(y), pdf_string(l));
        }
    } else if comb > 0 {
        let cell = w / comb as f64;
        let size = if da_size > 0.0 { da_size } else { ((h - 2.0) * 0.7).clamp(4.0, 12.0).min(cell * 1.4) };
        let y = (h - size * 0.72) / 2.0;
        s += &format!("{} Tf {}", f(size), color);
        for (i, c) in enc.iter().take(comb as usize).enumerate() {
            let cw = text_width(&[*c], false, size);
            s += &format!(" 1 0 0 1 {} {} Tm {} Tj", f(cell * i as f64 + (cell - cw) / 2.0), f(y), pdf_string(&[*c]));
        }
    } else {
        let mut size = if da_size > 0.0 { da_size } else { ((h - 2.0) * 0.72).clamp(4.0, 12.0) };
        if da_size <= 0.0 {
            let tw = text_width(&enc, false, size);
            if tw > w - 4.0 && tw > 0.0 {
                size = (size * (w - 4.0) / tw).max(4.0);
            }
        }
        let tw = text_width(&enc, false, size);
        let x = match q {
            1 => (w - tw) / 2.0,
            2 => w - 2.0 - tw,
            _ => 2.0,
        };
        let y = (h - size * 0.72) / 2.0;
        s += &format!("{} Tf {} 1 0 0 1 {} {} Tm {} Tj", f(size), color, f(x), f(y), pdf_string(&enc));
    }
    s += " ET Q EMC";
    (s, lost)
}

/// The widget's rotation (its /MK /R: 0, 90, 180 or 270 degrees, counter-clockwise).
fn widget_rotation(doc: &Document, w: ObjectId) -> i64 {
    doc.get_dictionary(w)
        .ok()
        .and_then(|d| d.get(b"MK").ok())
        .map(|o| resolve(doc, o))
        .and_then(|o| o.as_dict().ok())
        .and_then(|mk| mk.get(b"R").ok())
        .and_then(|o| o.as_i64().ok())
        .map(|r| r.rem_euclid(360))
        .filter(|r| r % 90 == 0)
        .unwrap_or(0)
}

/// An appearance of `bw` x `bh` (already in the widget's rotated frame), turned by `rot` degrees:
/// readers fit the turned box to the widget's rectangle.
fn set_ap(doc: &mut Document, w: ObjectId, content: String, bw: f64, bh: f64, font: ObjectId, rot: i64) {
    let mut d = dictionary! {
        "Type" => "XObject", "Subtype" => "Form",
        "BBox" => vec![0.into(), 0.into(), Object::Real(bw), Object::Real(bh)],
        "Resources" => dictionary! { "Font" => dictionary! { "SitHelv" => font } },
    };
    let m: Option<[i64; 4]> = match rot { 90 => Some([0, 1, -1, 0]), 180 => Some([-1, 0, 0, -1]), 270 => Some([0, -1, 1, 0]), _ => None };
    if let Some(m) = m {
        d.set("Matrix", vec![m[0].into(), m[1].into(), m[2].into(), m[3].into(), 0.into(), 0.into()]);
    }
    let st = Stream::new(d, content.into_bytes());
    let ap = doc.add_object(st);
    if let Ok(d) = doc.get_dictionary_mut(w) {
        d.set("AP", dictionary! { "N" => ap });
    }
}

/// Fill the form with `values` (field name → text, or true/false for check boxes, or the chosen
/// option for radio buttons). With `flatten`, the fields become part of the page and stop being
/// editable. Returns the PDF and whether any character could not be shown in the standard font.
pub fn fill_form(bytes: &[u8], values: &serde_json::Map<String, Value>, flatten: bool) -> Result<(Vec<u8>, bool), String> {
    let mut doc = load(bytes, "The file")?;
    let list = fields(&doc);
    if list.is_empty() {
        return Err("This PDF has no fillable fields. Use Edit PDF to type on it instead.".into());
    }
    let font = helvetica(&mut doc, false);
    let mut lost = false;
    for n in &list {
        let kind = kind_of(n);
        let given = values.get(&n.name);
        match kind {
            "text" | "dropdown" | "list" => {
                let text = match given {
                    Some(Value::String(s)) => {
                        let s = if n.inh.maxlen > 0 { s.chars().take(n.inh.maxlen as usize).collect() } else { s.clone() };
                        if let Ok(d) = doc.get_dictionary_mut(n.id) {
                            d.set("V", text_obj(&s));
                        }
                        Some(s)
                    }
                    _ if flatten => match value_json(&doc, n, kind) {
                        Value::String(s) if !s.is_empty() => Some(s),
                        _ => None,
                    },
                    _ => None,
                };
                let Some(text) = text else { continue };
                // A choice shows its display text, not its export value.
                let shown = if kind == "text" { text.clone() } else { options(&doc, n).into_iter().find(|o| o[0] == text).map(|o| o[1].clone()).unwrap_or(text.clone()) };
                let ff = n.inh.ff;
                for w in &n.widgets {
                    let Some(r) = rect_of(&doc, doc.get_dictionary(*w).ok().and_then(|d| d.get(b"Rect").ok())) else { continue };
                    // A field turned on its side (/MK /R) is laid out in its own, turned frame.
                    let rot = widget_rotation(&doc, *w);
                    let (wd, hd) = if rot == 90 || rot == 270 { (r[3] - r[1], r[2] - r[0]) } else { (r[2] - r[0], r[3] - r[1]) };
                    let comb = if kind == "text" && ff & (1 << 24) != 0 { n.inh.maxlen } else { 0 };
                    let (c, l) = text_appearance(&shown, wd, hd, n.inh.da.as_deref().unwrap_or(b"/Helv 0 Tf 0 g"), n.inh.q, kind == "text" && ff & (1 << 12) != 0, comb, kind == "text" && ff & (1 << 13) != 0);
                    lost |= l;
                    set_ap(&mut doc, *w, c, wd, hd, font, rot);
                }
            }
            "checkbox" | "radio" => {
                let Some(v) = given else { continue };
                let chosen: Option<String> = match (kind, v) {
                    (_, Value::Bool(true)) => Some(String::new()),
                    (_, Value::Bool(false)) => None,
                    (_, Value::String(s)) if s.is_empty() || s == "Off" => None,
                    (_, Value::String(s)) => Some(s.clone()),
                    _ => None,
                };
                let mut field_v = b"Off".to_vec();
                // "Ticked" with no value: the first box's own "on" name. Boxes of one field that
                // share it (the same box shown twice) turn on together; a group whose boxes each
                // have their own name (one box per answer) gets only that one.
                let first_on = n.widgets.first().map(|w| on_state(&doc, *w));
                for w in &n.widgets {
                    let on = on_state(&doc, *w);
                    // A box with no drawing for its states would be ticked but show nothing.
                    ensure_button_ap(&mut doc, *w, &on, kind == "radio");
                    let set = match &chosen {
                        Some(s) if s.is_empty() => first_on.as_deref() == Some(on.as_str()),
                        Some(s) => *s == on,
                        None => false,
                    };
                    if set {
                        field_v = on.as_bytes().to_vec();
                    }
                    if let Ok(d) = doc.get_dictionary_mut(*w) {
                        d.set("AS", Object::Name(if set { on.into_bytes() } else { b"Off".to_vec() }));
                    }
                }
                if let Ok(d) = doc.get_dictionary_mut(n.id) {
                    d.set("V", Object::Name(field_v));
                }
            }
            _ => {}
        }
    }
    if flatten {
        flatten_form(&mut doc, &list)?;
    } else if lost {
        // Readers that can draw the missing characters will redraw the fields themselves.
        if let Some(Object::Reference(r)) = doc.catalog().ok().and_then(|c| c.get(b"AcroForm").ok()).cloned() {
            if let Ok(d) = doc.get_dictionary_mut(r) {
                d.set("NeedAppearances", true);
            }
        } else if let Ok(c) = doc.catalog_mut() {
            if let Ok(Object::Dictionary(d)) = c.get_mut(b"AcroForm") {
                d.set("NeedAppearances", true);
            }
        }
    }
    Ok((save(&mut doc)?, lost))
}

/// Draw each field's current appearance onto its page and remove the fields.
/// Give a check box or radio button that has no drawing for its "on" state one: a tick, or a dot
/// for a radio button, sized to the box, and an empty "Off". Existing drawings are left alone.
fn ensure_button_ap(doc: &mut Document, w: ObjectId, on: &str, radio: bool) {
    let has = doc
        .get_dictionary(w)
        .ok()
        .and_then(|d| d.get(b"AP").ok())
        .map(|o| resolve(doc, o))
        .and_then(|o| o.as_dict().ok())
        .and_then(|ap| ap.get(b"N").ok())
        .map(|o| resolve(doc, o))
        .and_then(|n| n.as_dict().ok())
        .map(|n| n.has(on.as_bytes()))
        .unwrap_or(false);
    if has {
        return;
    }
    let Some(r) = rect_of(doc, doc.get_dictionary(w).ok().and_then(|d| d.get(b"Rect").ok())) else { return };
    let (wd, hd) = (r[2] - r[0], r[3] - r[1]);
    if wd <= 0.0 || hd <= 0.0 {
        return;
    }
    // Drawn for a 14 x 14 box, scaled and centred.
    let k = wd.min(hd) / 14.0;
    let (ox, oy) = ((wd - 14.0 * k) / 2.0, (hd - 14.0 * k) / 2.0);
    let mark = if radio {
        "0 g 7 3.5 m 8.93 3.5 10.5 5.07 10.5 7 c 10.5 8.93 8.93 10.5 7 10.5 c 5.07 10.5 3.5 8.93 3.5 7 c 3.5 5.07 5.07 3.5 7 3.5 c f"
    } else {
        "0 g 1.8 w 1 J 1 j 3 7.5 m 6 4 l 11.5 11 l S"
    };
    let bbox = || vec![0.into(), 0.into(), Object::Real(wd), Object::Real(hd)];
    let on_st = doc.add_object(Stream::new(
        dictionary! { "Type" => "XObject", "Subtype" => "Form", "BBox" => bbox() },
        format!("q {} 0 0 {} {} {} cm {} Q", f(k), f(k), f(ox), f(oy), mark).into_bytes(),
    ));
    let off_st = doc.add_object(Stream::new(dictionary! { "Type" => "XObject", "Subtype" => "Form", "BBox" => bbox() }, vec![]));
    let mut n = Dictionary::new();
    n.set(on.as_bytes().to_vec(), on_st);
    n.set("Off", off_st);
    if let Ok(d) = doc.get_dictionary_mut(w) {
        d.set("AP", dictionary! { "N" => n });
    }
}

fn flatten_form(doc: &mut Document, list: &[FieldNode]) -> Result<(), String> {
    let widgets: HashSet<ObjectId> = list.iter().flat_map(|n| n.widgets.iter().copied()).collect();
    for (_, pid) in doc.get_pages() {
        let annots: Vec<Object> = doc.get_dictionary(pid).ok().and_then(|d| d.get(b"Annots").ok()).map(|o| resolve(doc, o)).and_then(|o| o.as_array().ok().cloned()).unwrap_or_default();
        if annots.is_empty() {
            continue;
        }
        let mut keep = vec![];
        let mut draw = String::new();
        let mut res: Vec<(String, ObjectId)> = vec![];
        for a in annots {
            let Ok(r) = a.as_reference() else {
                keep.push(a);
                continue;
            };
            let is_widget = widgets.contains(&r) || doc.get_dictionary(r).ok().and_then(|d| d.get(b"Subtype").ok()).and_then(|o| o.as_name().ok()).map(|n| n == b"Widget").unwrap_or(false);
            if !is_widget {
                keep.push(a);
                continue;
            }
            let Ok(wd) = doc.get_dictionary(r) else { continue };
            let hidden = wd.get(b"F").ok().and_then(|o| o.as_i64().ok()).map(|f| f & 2 != 0).unwrap_or(false);
            let rect = rect_of(doc, wd.get(b"Rect").ok());
            let n = wd.get(b"AP").ok().map(|o| resolve(doc, o)).and_then(|o| o.as_dict().ok()).and_then(|ap| ap.get(b"N").ok()).cloned();
            let ap = match n {
                Some(Object::Reference(id)) => match doc.get_object(id) {
                    Ok(Object::Dictionary(states)) => {
                        let st = wd.get(b"AS").ok().and_then(|o| o.as_name().ok()).unwrap_or(b"Off");
                        states.get(st).ok().and_then(|o| o.as_reference().ok())
                    }
                    Ok(Object::Stream(_)) => Some(id),
                    _ => None,
                },
                Some(Object::Dictionary(states)) => {
                    let st = wd.get(b"AS").ok().and_then(|o| o.as_name().ok()).unwrap_or(b"Off");
                    states.get(st).ok().and_then(|o| o.as_reference().ok())
                }
                _ => None,
            };
            let (Some(rect), Some(ap), false) = (rect, ap, hidden) else { continue };
            let Ok(Object::Stream(st)) = doc.get_object_mut(ap) else { continue };
            st.dict.set("Type", "XObject");
            st.dict.set("Subtype", "Form");
            let bbox = rect_of_dict(&st.dict, b"BBox").unwrap_or([0.0, 0.0, rect[2] - rect[0], rect[3] - rect[1]]);
            let m = st.dict.get(b"Matrix").ok().and_then(|o| o.as_array().ok()).map(|a| a.iter().filter_map(num).collect::<Vec<f64>>()).filter(|v| v.len() == 6).map(|v| [v[0], v[1], v[2], v[3], v[4], v[5]]).unwrap_or([1.0, 0.0, 0.0, 1.0, 0.0, 0.0]);
            let c = [apply(&m, bbox[0], bbox[1]), apply(&m, bbox[2], bbox[3]), apply(&m, bbox[0], bbox[3]), apply(&m, bbox[2], bbox[1])];
            let bx0 = c.iter().map(|p| p.0).fold(f64::MAX, f64::min);
            let bx1 = c.iter().map(|p| p.0).fold(f64::MIN, f64::max);
            let by0 = c.iter().map(|p| p.1).fold(f64::MAX, f64::min);
            let by1 = c.iter().map(|p| p.1).fold(f64::MIN, f64::max);
            if bx1 - bx0 <= 0.0 || by1 - by0 <= 0.0 {
                continue;
            }
            let (sx, sy) = ((rect[2] - rect[0]) / (bx1 - bx0), (rect[3] - rect[1]) / (by1 - by0));
            let name = format!("SitFld{}", res.len());
            draw += &format!("q {} 0 0 {} {} {} cm /{} Do Q\n", f(sx), f(sy), f(rect[0] - sx * bx0), f(rect[1] - sy * by0), name);
            res.push((name, ap));
        }
        if !draw.is_empty() {
            let objs: Vec<(&[u8], &str, Object)> = res.iter().map(|(n, id)| (b"XObject".as_slice(), n.as_str(), Object::Reference(*id))).collect();
            overlay_m(doc, pid, &draw, &objs, false, [1.0, 0.0, 0.0, 1.0, 0.0, 0.0])?;
        }
        if let Ok(d) = doc.get_dictionary_mut(pid) {
            if keep.is_empty() { d.remove(b"Annots"); } else { d.set("Annots", Object::Array(keep)); }
        }
    }
    if let Ok(c) = doc.catalog_mut() {
        c.remove(b"AcroForm");
    }
    doc.prune_objects();
    Ok(())
}

fn rect_of_dict(d: &Dictionary, key: &[u8]) -> Option<[f64; 4]> {
    let v: Vec<f64> = d.get(key).ok()?.as_array().ok()?.iter().filter_map(num).collect();
    if v.len() != 4 {
        return None;
    }
    Some([v[0].min(v[2]), v[1].min(v[3]), v[0].max(v[2]), v[1].max(v[3])])
}

/// A one-page made-up membership form with every kind of field, for trying the form filler.
pub fn sample_form() -> Vec<u8> {
    let mut doc = Document::with_version("1.7");
    let pages_id = doc.new_object_id();
    let page_id = doc.new_object_id();
    let font = doc.add_object(dictionary! { "Type" => "Font", "Subtype" => "Type1", "BaseFont" => "Helvetica", "Encoding" => "WinAnsiEncoding" });
    let bold = doc.add_object(dictionary! { "Type" => "Font", "Subtype" => "Type1", "BaseFont" => "Helvetica-Bold", "Encoding" => "WinAnsiEncoding" });
    let mut page = String::from("0.13 0.16 0.22 rg BT /FB 22 Tf 72 712 Td (Community Garden Membership) Tj ET BT /F 10 Tf 0.4 g 72 694 Td (Sample form made up by StayInTab. Fill it in to try the tool.) Tj ET\n");
    let mut annots: Vec<Object> = vec![];
    let mut fields_arr: Vec<Object> = vec![];
    let box_ = |s: &mut String, r: [f64; 4]| *s += &format!("0.6 G 0.75 w {} {} {} {} re S\n", f(r[0]), f(r[1]), f(r[2] - r[0]), f(r[3] - r[1]));
    let label = |s: &mut String, t: &str, y: f64| *s += &format!("0 g BT /F 11 Tf 72 {} Td {} Tj ET\n", f(y), pdf_string(t.as_bytes()));
    let rect = |r: [f64; 4]| -> Object { Object::Array(r.iter().map(|v| Object::Real(*v)).collect()) };
    let texts: [(&str, &str, [f64; 4], i64, i64); 5] = [
        ("full_name", "Full name", [180.0, 640.0, 540.0, 662.0], 0, 0),
        ("email", "Email", [180.0, 604.0, 540.0, 626.0], 0, 0),
        ("date_of_birth", "Date of birth", [180.0, 568.0, 330.0, 590.0], 0, 0),
        ("postal_code", "Postal code", [180.0, 532.0, 300.0, 554.0], 1 << 24, 6),
        ("notes", "Notes", [180.0, 340.0, 540.0, 430.0], 1 << 12, 0),
    ];
    for (name, lab, r, ff, maxlen) in texts {
        label(&mut page, lab, if ff & (1 << 12) != 0 { r[3] - 14.0 } else { r[1] + 6.0 });
        box_(&mut page, r);
        let mut d = dictionary! {
            "Type" => "Annot", "Subtype" => "Widget", "FT" => "Tx", "T" => Object::string_literal(name), "TU" => Object::string_literal(lab),
            "Rect" => rect(r), "P" => page_id, "F" => 4, "DA" => Object::string_literal("/Helv 0 Tf 0 g"),
        };
        if ff != 0 {
            d.set("Ff", ff);
        }
        if maxlen > 0 {
            d.set("MaxLen", maxlen);
        }
        let id = doc.add_object(d);
        annots.push(id.into());
        fields_arr.push(id.into());
    }
    // Province: a drop-down list.
    let pr = [180.0, 496.0, 330.0, 518.0];
    label(&mut page, "Province", pr[1] + 6.0);
    box_(&mut page, pr);
    let opts: Vec<Object> = ["AB", "BC", "MB", "NB", "NL", "NS", "ON", "PE", "QC", "SK"].iter().map(|s| Object::string_literal(*s)).collect();
    let id = doc.add_object(dictionary! {
        "Type" => "Annot", "Subtype" => "Widget", "FT" => "Ch", "Ff" => 1 << 17, "T" => Object::string_literal("province"), "TU" => Object::string_literal("Province"),
        "Opt" => opts, "Rect" => rect(pr), "P" => page_id, "F" => 4, "DA" => Object::string_literal("/Helv 0 Tf 0 g"),
    });
    annots.push(id.into());
    fields_arr.push(id.into());
    // Check box and radio appearances, drawn as vector shapes.
    let mk = |doc: &mut Document, body: &str| doc.add_object(Stream::new(dictionary! { "Type" => "XObject", "Subtype" => "Form", "BBox" => vec![0.into(), 0.into(), 14.into(), 14.into()] }, body.as_bytes().to_vec()));
    let tick = mk(&mut doc, "0 g 1.8 w 1 J 1 j 3 7.5 m 6 4 l 11.5 11 l S");
    let dot = mk(&mut doc, "0 g 7 3.5 m 8.93 3.5 10.5 5.07 10.5 7 c 10.5 8.93 8.93 10.5 7 10.5 c 5.07 10.5 3.5 8.93 3.5 7 c 3.5 5.07 5.07 3.5 7 3.5 c f");
    let off = mk(&mut doc, "");
    // Membership: radio buttons.
    label(&mut page, "Membership", 466.0);
    let radio = doc.new_object_id();
    let mut kids: Vec<Object> = vec![];
    for (k, (state, lab)) in [("Individual", "Individual"), ("Family", "Family")].iter().enumerate() {
        let x = 180.0 + k as f64 * 110.0;
        let r = [x, 462.0, x + 14.0, 476.0];
        page += &format!("0.6 G 0.75 w {} 469 m {} 472.87 {} 476 {} 476 c {} 476 {} 472.87 {} 469 c {} 465.13 {} 462 {} 462 c {} 462 {} 465.13 {} 469 c S\n",
            f(x), f(x), f(x + 3.13), f(x + 7.0), f(x + 10.87), f(x + 14.0), f(x + 14.0), f(x + 14.0), f(x + 10.87), f(x + 7.0), f(x + 3.13), f(x), f(x));
        page += &format!("0 g BT /F 11 Tf {} 466 Td {} Tj ET\n", f(x + 20.0), pdf_string(lab.as_bytes()));
        let mut n = Dictionary::new();
        n.set(state.as_bytes().to_vec(), dot);
        n.set("Off", off);
        let w = doc.add_object(dictionary! { "Type" => "Annot", "Subtype" => "Widget", "Parent" => radio, "Rect" => rect(r), "P" => page_id, "F" => 4, "AS" => "Off", "AP" => dictionary! { "N" => n } });
        annots.push(w.into());
        kids.push(w.into());
    }
    doc.objects.insert(radio, Object::Dictionary(dictionary! { "FT" => "Btn", "Ff" => (1 << 15) | (1 << 14), "T" => Object::string_literal("membership"), "TU" => Object::string_literal("Membership"), "V" => "Off", "Kids" => kids }));
    fields_arr.push(radio.into());
    // Newsletter: a check box.
    let cr = [180.0, 438.0 - 0.0, 194.0, 452.0];
    page += &format!("0.6 G 0.75 w {} {} 14 14 re S\n", f(cr[0]), f(cr[1]));
    page += "0 g BT /F 11 Tf 200 442 Td (Send me the monthly newsletter) Tj ET\n";
    let mut n = Dictionary::new();
    n.set("Yes", tick);
    n.set("Off", off);
    let cb = doc.add_object(dictionary! { "Type" => "Annot", "Subtype" => "Widget", "FT" => "Btn", "T" => Object::string_literal("newsletter"), "TU" => Object::string_literal("Newsletter"), "V" => "Off", "AS" => "Off", "Rect" => rect(cr), "P" => page_id, "F" => 4, "AP" => dictionary! { "N" => n } });
    annots.push(cb.into());
    fields_arr.push(cb.into());
    let content = doc.add_object(Stream::new(dictionary! {}, page.into_bytes()));
    doc.objects.insert(page_id, Object::Dictionary(dictionary! {
        "Type" => "Page", "Parent" => pages_id, "MediaBox" => vec![0.into(), 0.into(), 612.into(), 792.into()],
        "Resources" => dictionary! { "Font" => dictionary! { "F" => font, "FB" => bold } },
        "Contents" => content, "Annots" => annots,
    }));
    doc.objects.insert(pages_id, Object::Dictionary(dictionary! { "Type" => "Pages", "Kids" => vec![page_id.into()], "Count" => 1 }));
    let form = doc.add_object(dictionary! { "Fields" => fields_arr, "DA" => Object::string_literal("/Helv 0 Tf 0 g"), "DR" => dictionary! { "Font" => dictionary! { "Helv" => font } } });
    let catalog = doc.add_object(dictionary! { "Type" => "Catalog", "Pages" => pages_id, "AcroForm" => form });
    doc.trailer.set("Root", catalog);
    let mut buf = vec![];
    doc.save_to(&mut buf).expect("write sample form");
    buf
}

// ---------- Redaction: pages replaced by pictures ----------

/// Replace each listed page with a picture of it (JPEG or PNG). Everything the page contained —
/// text, fonts, links, form fields, comments — is removed from the file, so what was blacked out
/// on the picture cannot be recovered. With `strip_meta`, the title, author and other document
/// properties are removed too.
pub fn rasterize_pages(bytes: &[u8], pictures: &[&[u8]], pages: &[u32], strip_meta: bool) -> Result<Vec<u8>, String> {
    if pictures.len() != pages.len() {
        return Err("Each page needs its picture.".into());
    }
    let mut doc = load(bytes, "The file")?;
    let all = doc.get_pages();
    // Resources a page inherits from the page tree stay referenced by the tree even after the page
    // is replaced, and with them the pictures and fonts under the boxes. Give every page its own
    // copy of what it uses, then take resources off the tree's nodes.
    own_resources(&mut doc);
    for (k, p) in pages.iter().enumerate() {
        let pid = *all.get(p).ok_or(format!("Page {} does not exist.", p))?;
        let (w, h, _) = display_frame(&doc, pid)?;
        let img = image(pictures[k], &format!("page {}", p))?;
        let mut x = img.xobject;
        if let Some(sm) = img.smask {
            let sid = doc.add_object(sm);
            x.dict.set("SMask", sid);
        }
        let xid = doc.add_object(x);
        let content = doc.add_object(Stream::new(dictionary! {}, format!("q {} 0 0 {} 0 0 cm /SitPage Do Q", f(w), f(h)).into_bytes()));
        let parent = doc.get_dictionary(pid).ok().and_then(|d| d.get(b"Parent").ok().cloned()).ok_or("Broken page tree.")?;
        doc.objects.insert(pid, Object::Dictionary(dictionary! {
            "Type" => "Page", "Parent" => parent,
            "MediaBox" => vec![0.into(), 0.into(), Object::Real(w), Object::Real(h)],
            "Rotate" => 0,
            "Resources" => dictionary! { "XObject" => dictionary! { "SitPage" => xid } },
            "Contents" => content,
        }));
    }
    if strip_meta {
        doc.trailer.remove(b"Info");
        if let Ok(c) = doc.catalog_mut() {
            c.remove(b"Metadata");
        }
    }
    // Places outside the page that can repeat what was on it:
    // - the tag tree (tagged PDFs from Word and Acrobat): /ActualText, /Alt, and references that
    //   keep the page's old form fields alive;
    // - bookmarks, whose titles are often the very heading that was blacked out;
    // - XFA form data, an XML copy of every field's value.
    // None can be edited safely page by page, so they go when anything is redacted.
    if let Ok(c) = doc.catalog_mut() {
        c.remove(b"StructTreeRoot");
        c.remove(b"MarkInfo");
        c.remove(b"Outlines");
        if c.get(b"PageMode").and_then(|m| m.as_name()).ok() == Some(b"UseOutlines") {
            c.set("PageMode", "UseNone");
        }
    }
    if let Some(form) = acroform_id(&doc) {
        if let Ok(d) = doc.get_dictionary_mut(form) {
            d.remove(b"XFA");
        }
    } else if let Ok(c) = doc.catalog_mut() {
        if let Ok(Object::Dictionary(d)) = c.get_mut(b"AcroForm") {
            d.remove(b"XFA");
        }
    }
    // Form fields whose boxes were only on the replaced pages, wherever they sit in the field tree.
    remove_dead_fields(&mut doc);
    doc.prune_objects();
    save(&mut doc)
}

/// Every page gets its own /Resources (its inherited ones, copied); the page tree's nodes lose
/// theirs, so nothing outside a page keeps its resources alive.
fn own_resources(doc: &mut Document) {
    let pages: Vec<ObjectId> = doc.get_pages().values().copied().collect();
    for pid in &pages {
        let has = doc.get_dictionary(*pid).map(|d| d.has(b"Resources")).unwrap_or(true);
        if has {
            continue;
        }
        if let Ok(inh) = page_with_inherited(doc, *pid) {
            if let Ok(r) = inh.get(b"Resources") {
                let r = r.clone();
                if let Ok(d) = doc.get_dictionary_mut(*pid) {
                    d.set("Resources", r);
                }
            }
        }
    }
    // The tree's nodes: every /Parent up from each page.
    let mut nodes = HashSet::new();
    for pid in &pages {
        let mut cur = doc.get_dictionary(*pid).ok().and_then(|d| d.get(b"Parent").ok()).and_then(|o| o.as_reference().ok());
        while let Some(n) = cur {
            if !nodes.insert(n) {
                break;
            }
            cur = doc.get_dictionary(n).ok().and_then(|d| d.get(b"Parent").ok()).and_then(|o| o.as_reference().ok());
        }
    }
    for n in nodes {
        if let Ok(d) = doc.get_dictionary_mut(n) {
            d.remove(b"Resources");
        }
    }
}

/// The form dictionary's object id, when the catalog refers to it (rather than holding it inline).
fn acroform_id(doc: &Document) -> Option<ObjectId> {
    doc.catalog().ok()?.get(b"AcroForm").ok()?.as_reference().ok()
}

/// Remove form fields whose boxes are no longer on any page, anywhere in the field tree (a field
/// such as person.ssn sits in its parent's /Kids, not in /Fields), and their entries in the
/// calculation order (/CO), so neither keeps a removed value in the file.
fn remove_dead_fields(doc: &mut Document) {
    let on_pages: HashSet<ObjectId> = page_of_annots(doc).keys().copied().collect();
    // Does this node (a field, a widget, or both) still have a box on some page?
    fn alive(doc: &Document, id: ObjectId, on_pages: &HashSet<ObjectId>, seen: &mut HashSet<ObjectId>, depth: u32) -> bool {
        if depth > 40 || !seen.insert(id) {
            return false;
        }
        if on_pages.contains(&id) {
            return true;
        }
        let Ok(d) = doc.get_dictionary(id) else { return false };
        match d.get(b"Kids") {
            Ok(k) => {
                let kids: Vec<ObjectId> = match resolve(doc, k) { Object::Array(a) => a.iter().filter_map(|o| o.as_reference().ok()).collect(), _ => vec![] };
                kids.into_iter().fold(false, |any, c| alive(doc, c, on_pages, seen, depth + 1) || any)
            }
            Err(_) => false,
        }
    }
    // Rewrite a /Kids or /Fields array to the living entries, recursing into the survivors.
    fn prune_tree(doc: &mut Document, ids: Vec<ObjectId>, on_pages: &HashSet<ObjectId>, visited: &mut HashSet<ObjectId>, depth: u32) -> Vec<ObjectId> {
        let mut keep = vec![];
        for id in ids {
            if !alive(doc, id, on_pages, &mut HashSet::new(), 0) {
                continue;
            }
            keep.push(id);
            if depth > 40 || !visited.insert(id) {
                continue;
            }
            let kids: Option<Vec<ObjectId>> = doc.get_dictionary(id).ok().and_then(|d| d.get(b"Kids").ok()).map(|k| match resolve(doc, k) {
                Object::Array(a) => a.iter().filter_map(|o| o.as_reference().ok()).collect(),
                _ => vec![],
            });
            if let Some(kids) = kids {
                let left = prune_tree(doc, kids, on_pages, visited, depth + 1);
                if let Ok(d) = doc.get_dictionary_mut(id) {
                    d.set("Kids", Object::Array(left.into_iter().map(Object::Reference).collect()));
                }
            }
        }
        keep
    }
    let refs = |o: Option<&Object>, doc: &Document| -> Vec<ObjectId> {
        match o.map(|o| resolve(doc, o)) { Some(Object::Array(a)) => a.iter().filter_map(|o| o.as_reference().ok()).collect(), _ => vec![] }
    };
    let form = doc.catalog().ok().and_then(|c| c.get(b"AcroForm").ok()).cloned();
    let form_dict = match &form {
        Some(Object::Reference(r)) => doc.get_dictionary(*r).ok().cloned(),
        Some(Object::Dictionary(d)) => Some(d.clone()),
        _ => None,
    };
    let Some(fd) = form_dict else { return };
    let top = refs(fd.get(b"Fields").ok(), doc);
    let co = refs(fd.get(b"CO").ok(), doc);
    let fields = prune_tree(doc, top, &on_pages, &mut HashSet::new(), 0);
    let co: Vec<ObjectId> = co.into_iter().filter(|id| alive(doc, *id, &on_pages, &mut HashSet::new(), 0)).collect();
    let set = |d: &mut Dictionary| {
        d.set("Fields", Object::Array(fields.iter().copied().map(Object::Reference).collect()));
        if d.has(b"CO") {
            d.set("CO", Object::Array(co.iter().copied().map(Object::Reference).collect()));
        }
    };
    match form {
        Some(Object::Reference(r)) => {
            if let Ok(d) = doc.get_dictionary_mut(r) {
                set(d);
            }
        }
        _ => {
            if let Ok(c) = doc.catalog_mut() {
                if let Ok(Object::Dictionary(d)) = c.get_mut(b"AcroForm") {
                    set(d);
                }
            }
        }
    }
}

/// Which of `terms` still appear anywhere in the file: in every string and every stream, decoded
/// (compressed or not), as plain text or UTF-16 (big or little endian), ignoring case. The check
/// Redact runs on its own output, so it never reports a clean file that is not.
pub fn terms_left(bytes: &[u8], terms: &[String]) -> Result<Vec<String>, String> {
    let doc = load(bytes, "The file")?;
    let needles: Vec<(String, Vec<Vec<u8>>)> = terms
        .iter()
        .map(|t| t.trim().to_lowercase())
        .filter(|t| t.chars().count() >= 2)
        .map(|t| {
            let be: Vec<u8> = t.encode_utf16().flat_map(|u| u.to_be_bytes()).collect();
            let le: Vec<u8> = t.encode_utf16().flat_map(|u| u.to_le_bytes()).collect();
            (t.clone(), vec![t.into_bytes(), be, le])
        })
        .collect();
    let lower = |b: &[u8]| -> Vec<u8> { b.iter().map(|c| c.to_ascii_lowercase()).collect() };
    let mut haystacks: Vec<Vec<u8>> = vec![];
    fn strings(o: &Object, out: &mut Vec<Vec<u8>>, depth: u8) {
        if depth > 32 {
            return;
        }
        match o {
            Object::String(s, _) => out.push(s.clone()),
            Object::Array(a) => a.iter().for_each(|v| strings(v, out, depth + 1)),
            Object::Dictionary(d) => d.iter().for_each(|(_, v)| strings(v, out, depth + 1)),
            Object::Stream(st) => st.dict.iter().for_each(|(_, v)| strings(v, out, depth + 1)),
            _ => {}
        }
    }
    // Picture and font programs are binary: words do not live there, and short terms would match
    // pixel or glyph data by chance. Every other stream is searched decoded.
    let binary = |st: &Stream| {
        let name = |k: &[u8]| st.dict.get(k).and_then(|v| v.as_name()).ok().map(|n| n.to_vec());
        name(b"Subtype").map(|n| matches!(n.as_slice(), b"Image" | b"Type1C" | b"CIDFontType0C" | b"OpenType")).unwrap_or(false)
            || st.dict.has(b"Length1") || st.dict.has(b"Length2") || st.dict.has(b"Length3")
    };
    let mut font_files = HashSet::new();
    for o in doc.objects.values() {
        if let Ok(d) = o.as_dict() {
            for k in [&b"FontFile"[..], b"FontFile2", b"FontFile3"] {
                if let Ok(r) = d.get(k).and_then(|v| v.as_reference()) {
                    font_files.insert(r);
                }
            }
        }
    }
    for (id, o) in doc.objects.iter() {
        strings(o, &mut haystacks, 0);
        if let Ok(st) = o.as_stream() {
            if binary(st) || font_files.contains(id) {
                continue;
            }
            haystacks.push(st.decompressed_content().unwrap_or_else(|_| st.content.clone()));
        }
    }
    for (_, v) in doc.trailer.iter() {
        strings(v, &mut haystacks, 0);
    }
    let hay: Vec<Vec<u8>> = haystacks.iter().map(|h| lower(h)).collect();
    // UTF-16 text lowercased byte by byte keeps its zero bytes, so the needles above still match.
    Ok(needles
        .into_iter()
        .filter(|(_, forms)| hay.iter().any(|h| forms.iter().any(|n| !n.is_empty() && h.windows(n.len()).any(|w| w == n.as_slice()))))
        .map(|(t, _)| t)
        .collect())
}

// ---------- Extract images ----------

#[derive(serde::Serialize, Default, Clone)]
pub struct ExtractReport {
    pub files: Vec<Value>,
    pub small: usize,
    pub unsupported: usize,
}

thread_local! {
    static LAST_EXTRACT: RefCell<ExtractReport> = RefCell::new(ExtractReport::default());
}

fn collect_images(doc: &Document, res: &Dictionary, seen: &mut HashSet<ObjectId>, out: &mut Vec<ObjectId>, depth: u32) {
    if depth > 6 {
        return;
    }
    let xo = match res.get(b"XObject").ok().map(|o| resolve(doc, o)) {
        Some(Object::Dictionary(d)) => d.clone(),
        _ => return,
    };
    for (_, o) in xo.iter() {
        let Ok(id) = o.as_reference() else { continue };
        if !seen.insert(id) {
            continue;
        }
        let Ok(Object::Stream(st)) = doc.get_object(id) else { continue };
        match st.dict.get(b"Subtype").and_then(|o| o.as_name()) {
            Ok(b"Image") => out.push(id),
            Ok(b"Form") => {
                if let Some(Object::Dictionary(r)) = st.dict.get(b"Resources").ok().map(|o| resolve(doc, o)) {
                    collect_images(doc, r, seen, out, depth + 1);
                }
            }
            _ => {}
        }
    }
}

/// Pixels of an image as 8-bit grey, RGB or RGBA, when we know how to decode it.
fn decode_any(doc: &Document, st: &Stream) -> Option<(u32, u32, png::ColorType, Vec<u8>)> {
    decode_image(doc, st, true)
}

/// `with_mask`: also apply the picture's soft mask. A mask cannot have a mask of its own, so masks
/// are decoded without one: a mask that points back at itself (hostile files do) cannot recurse.
pub(crate) fn decode_image(doc: &Document, st: &Stream, with_mask: bool) -> Option<(u32, u32, png::ColorType, Vec<u8>)> {
    let d = &st.dict;
    let w = resolve(doc, d.get(b"Width").ok()?).as_i64().ok()? as u32;
    let h = resolve(doc, d.get(b"Height").ok()?).as_i64().ok()? as u32;
    // 25 million pixels: decoding, alpha and PNG writing each hold a full copy, and wasm memory is
    // finite; past this the picture is skipped (JPEGs are taken out as they are, without decoding).
    if w == 0 || h == 0 || w as u64 * h as u64 > 25_000_000 {
        return None;
    }
    let bpc = d.get(b"BitsPerComponent").ok().map(|o| resolve(doc, o)).and_then(|o| o.as_i64().ok()).unwrap_or(8);
    let mask = d.get(b"ImageMask").and_then(|o| o.as_bool()).unwrap_or(false);
    let filters: Vec<Vec<u8>> = st.filters().map(|f| f.iter().map(|x| x.to_vec()).collect()).unwrap_or_default();
    if filters.iter().any(|f| f != b"FlateDecode" && f != b"LZWDecode" && f != b"ASCII85Decode" && f != b"ASCIIHexDecode" && f != b"RunLengthDecode") {
        return None;
    }
    let raw = if filters.is_empty() { st.content.clone() } else { st.decompressed_content().ok()? };
    let cs = d.get(b"ColorSpace").ok().map(|o| resolve(doc, o).clone());
    // Colour space → (components, palette for Indexed).
    let (comps, palette, base_comps): (usize, Option<Vec<u8>>, usize) = if mask {
        (1, None, 1)
    } else {
        match &cs {
            Some(Object::Name(n)) if n == b"DeviceGray" || n == b"CalGray" => (1, None, 1),
            Some(Object::Name(n)) if n == b"DeviceRGB" || n == b"CalRGB" => (3, None, 3),
            Some(Object::Name(n)) if n == b"DeviceCMYK" => (4, None, 4),
            Some(Object::Array(a)) if a.first().and_then(|o| o.as_name().ok()) == Some(b"ICCBased") => {
                let n = a.get(1).map(|o| resolve(doc, o)).and_then(|o| o.as_stream().ok()).and_then(|s| s.dict.get(b"N").ok()).and_then(|o| o.as_i64().ok()).unwrap_or(3) as usize;
                (n, None, n)
            }
            Some(Object::Array(a)) if a.first().and_then(|o| o.as_name().ok()) == Some(b"Indexed") && a.len() == 4 => {
                let base = resolve(doc, &a[1]);
                let bc = match base {
                    Object::Name(n) if n == b"DeviceGray" => 1,
                    Object::Name(n) if n == b"DeviceRGB" => 3,
                    Object::Array(b) if b.first().and_then(|o| o.as_name().ok()) == Some(b"ICCBased") => b.get(1).map(|o| resolve(doc, o)).and_then(|o| o.as_stream().ok()).and_then(|s| s.dict.get(b"N").ok()).and_then(|o| o.as_i64().ok()).unwrap_or(3) as usize,
                    _ => return None,
                };
                if bc != 1 && bc != 3 {
                    return None;
                }
                let lut = match resolve(doc, &a[3]) {
                    Object::String(s, _) => s.clone(),
                    Object::Stream(s) => s.decompressed_content().unwrap_or_else(|_| s.content.clone()),
                    _ => return None,
                };
                (1, Some(lut), bc)
            }
            _ => return None,
        }
    };
    if ![1, 2, 4, 8].contains(&bpc) || (palette.is_none() && bpc != 8 && comps != 1) {
        return None;
    }
    let row = (w as usize * comps * bpc as usize + 7) / 8;
    if raw.len() < row * h as usize {
        return None;
    }
    // Unpack to one byte per component.
    let mut vals = Vec::with_capacity(w as usize * h as usize * comps);
    for y in 0..h as usize {
        let r = &raw[y * row..(y + 1) * row];
        for i in 0..w as usize * comps {
            let v = match bpc {
                8 => r[i],
                _ => {
                    let bit = i * bpc as usize;
                    let byte = r[bit / 8];
                    let shift = 8 - bpc as usize - (bit % 8);
                    (byte >> shift) & ((1u16 << bpc) - 1) as u8
                }
            };
            vals.push(v);
        }
    }
    let scale = |v: u8| if bpc == 8 { v } else { (v as u32 * 255 / ((1u32 << bpc) - 1)) as u8 };
    let decode_inverted = d.get(b"Decode").ok().and_then(|o| o.as_array().ok()).and_then(|a| a.first().and_then(num)).map(|v| v > 0.5).unwrap_or(false);
    let (ct, px): (png::ColorType, Vec<u8>) = if let Some(lut) = palette {
        if base_comps == 1 {
            (png::ColorType::Grayscale, vals.iter().map(|&i| *lut.get(i as usize).unwrap_or(&0)).collect())
        } else {
            (png::ColorType::Rgb, vals.iter().flat_map(|&i| { let k = i as usize * 3; [*lut.get(k).unwrap_or(&0), *lut.get(k + 1).unwrap_or(&0), *lut.get(k + 2).unwrap_or(&0)] }).collect())
        }
    } else if mask {
        // Image masks paint where the bit is 0 (by default): black on white.
        (png::ColorType::Grayscale, vals.iter().map(|&v| if (v != 0) ^ decode_inverted { 255 } else { 0 }).collect())
    } else {
        match comps {
            1 => (png::ColorType::Grayscale, vals.iter().map(|&v| { let g = scale(v); if decode_inverted { 255 - g } else { g } }).collect()),
            3 => (png::ColorType::Rgb, vals),
            4 => (png::ColorType::Rgb, vals.chunks_exact(4).flat_map(|c| { let k = 255 - c[3] as u32; [((255 - c[0] as u32) * k / 255) as u8, ((255 - c[1] as u32) * k / 255) as u8, ((255 - c[2] as u32) * k / 255) as u8] }).collect()),
            _ => return None,
        }
    };
    // A soft mask of the same size becomes the alpha channel.
    if let Some(sm) = d.get(b"SMask").ok().filter(|_| with_mask).and_then(|o| o.as_reference().ok()).and_then(|r| doc.get_object(r).ok()).and_then(|o| o.as_stream().ok()) {
        if let Some((mw, mh, png::ColorType::Grayscale, a)) = decode_image(doc, sm, false) {
            if mw == w && mh == h {
                let out: Vec<u8> = match ct {
                    png::ColorType::Grayscale => px.iter().zip(a.iter()).flat_map(|(g, a)| [*g, *g, *g, *a]).collect(),
                    _ => px.chunks_exact(3).zip(a.iter()).flat_map(|(c, a)| [c[0], c[1], c[2], *a]).collect(),
                };
                return Some((w, h, png::ColorType::Rgba, out));
            }
        }
    }
    Some((w, h, ct, px))
}

fn png_bytes(w: u32, h: u32, ct: png::ColorType, px: &[u8]) -> Option<Vec<u8>> {
    let mut out = vec![];
    {
        let mut e = png::Encoder::new(&mut out, w, h);
        e.set_color(ct);
        e.set_depth(png::BitDepth::Eight);
        let mut wr = e.write_header().ok()?;
        wr.write_image_data(px).ok()?;
    }
    Some(out)
}

/// Every picture in the PDF, in page order, as its original JPEG (or JPEG 2000) where it is one,
/// and as PNG otherwise. Pictures smaller than `min_side` pixels on both sides (icons, rules,
/// bullets) are skipped. The files are returned end to end; [`extract_report`] lists them.
pub fn extract_images_pdf(bytes: &[u8], min_side: u32) -> Result<(Vec<u8>, ExtractReport), String> {
    let doc = load(bytes, "The file")?;
    let mut rep = ExtractReport::default();
    let mut blob = vec![];
    let mut seen = HashSet::new();
    for (no, pid) in doc.get_pages() {
        let inherited = page_with_inherited(&doc, pid)?;
        let res = deref_dict(&doc, inherited.get(b"Resources").unwrap_or(&Object::Dictionary(Dictionary::new())));
        let mut ids = vec![];
        collect_images(&doc, &res, &mut seen, &mut ids, 0);
        let mut k = 0;
        for id in ids {
            let Ok(Object::Stream(st)) = doc.get_object(id) else { continue };
            // Soft masks are attached to their picture, not separate pictures.
            let w = st.dict.get(b"Width").ok().map(|o| resolve(&doc, o)).and_then(|o| o.as_i64().ok()).unwrap_or(0) as u32;
            let h = st.dict.get(b"Height").ok().map(|o| resolve(&doc, o)).and_then(|o| o.as_i64().ok()).unwrap_or(0) as u32;
            if w < min_side && h < min_side {
                rep.small += 1;
                continue;
            }
            let filters: Vec<Vec<u8>> = st.filters().map(|f| f.iter().map(|x| x.to_vec()).collect()).unwrap_or_default();
            let last = filters.last().cloned().unwrap_or_default();
            let (ext, data) = if last == b"DCTDecode" && filters.len() == 1 {
                ("jpg", Some(st.content.clone()))
            } else if last == b"JPXDecode" && filters.len() == 1 {
                ("jp2", Some(st.content.clone()))
            } else {
                ("png", decode_any(&doc, st).and_then(|(w, h, ct, px)| png_bytes(w, h, ct, &px)))
            };
            let Some(data) = data else {
                rep.unsupported += 1;
                continue;
            };
            k += 1;
            let name = format!("page-{}-image-{}.{}", no, k, ext);
            rep.files.push(json!({ "name": name, "page": no, "w": w, "h": h, "size": data.len() }));
            blob.extend_from_slice(&data);
        }
    }
    Ok((blob, rep))
}

// ---------- wasm exports ----------

#[wasm_bindgen]
pub fn edit(bytes: &[u8], items_json: &str) -> Result<Vec<u8>, JsError> {
    let items: Vec<EditItem> = serde_json::from_str(items_json).map_err(|e| JsError::new(&e.to_string()))?;
    edit_pdf(bytes, &items).map(|r| r.0).map_err(js)
}

#[wasm_bindgen]
pub fn form_fields(bytes: &[u8]) -> String {
    match form_json(bytes) {
        Ok(v) => json!({ "ok": true, "form": v }).to_string(),
        Err(e) => json!({ "ok": false, "error": e }).to_string(),
    }
}

#[wasm_bindgen]
pub fn fill(bytes: &[u8], values_json: &str, flatten: bool) -> Result<Vec<u8>, JsError> {
    let v: serde_json::Map<String, Value> = serde_json::from_str(values_json).map_err(|e| JsError::new(&e.to_string()))?;
    fill_form(bytes, &v, flatten).map(|r| r.0).map_err(js)
}

#[wasm_bindgen]
pub fn sample_form_pdf() -> Vec<u8> {
    sample_form()
}

#[wasm_bindgen]
pub fn redact_pages(bytes: &[u8], blob: &[u8], lens: &[u32], pages: &[u32], strip_meta: bool) -> Result<Vec<u8>, JsError> {
    let pics = split_blob(blob, lens).map_err(js)?;
    rasterize_pages(bytes, &pics, pages, strip_meta).map_err(js)
}

/// JSON list of the `terms_json` strings still found anywhere in the PDF (see `terms_left`).
#[wasm_bindgen]
pub fn redaction_leftovers(bytes: &[u8], terms_json: &str) -> Result<String, JsError> {
    let terms: Vec<String> = serde_json::from_str(terms_json).map_err(|e| JsError::new(&e.to_string()))?;
    terms_left(bytes, &terms).map(|v| serde_json::to_string(&v).unwrap()).map_err(|e| JsError::new(&e))
}

#[wasm_bindgen]
pub fn extract_images(bytes: &[u8], min_side: u32) -> Result<Vec<u8>, JsError> {
    let (blob, rep) = extract_images_pdf(bytes, min_side).map_err(js)?;
    LAST_EXTRACT.with(|r| *r.borrow_mut() = rep);
    Ok(blob)
}

#[wasm_bindgen]
pub fn extract_report() -> String {
    LAST_EXTRACT.with(|r| serde_json::to_string(&*r.borrow()).unwrap_or_default())
}

/// Files end to end (with their lengths and newline-separated names) as one ZIP.
#[wasm_bindgen]
pub fn zip_files(blob: &[u8], lens: &[u32], names: &str) -> Result<Vec<u8>, JsError> {
    let parts = split_blob(blob, lens).map_err(js)?;
    let names: Vec<&str> = names.split('\n').collect();
    Ok(zip_store(&parts.iter().enumerate().map(|(i, p)| (names.get(i).unwrap_or(&"file").to_string(), p.to_vec())).collect::<Vec<_>>()))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn all_text(bytes: &[u8]) -> String {
        let doc = Document::load_mem(bytes).unwrap();
        let mut s = String::new();
        for (_, o) in doc.objects.iter() {
            if let Ok(st) = o.as_stream() {
                let c = st.decompressed_content().unwrap_or_else(|_| st.content.clone());
                s += &String::from_utf8_lossy(&c);
            }
        }
        s
    }

    #[test]
    fn text_fonts_styles_and_underline() {
        let pdf = sample("Fonts", 1);
        let t = |font: &str, bold: bool, italic: bool, underline: bool, y: f64| EditItem { page: 1, kind: "text".into(), x: 0.1, y, w: 0.4, h: 0.03, text: "Hello".into(), size: 14.0, font: font.into(), bold, italic, underline, widths: vec![40.0], ..Default::default() };
        let items = vec![t("times", true, true, true, 0.3), t("courier", false, true, false, 0.4), t("", false, true, false, 0.5), t("", true, false, false, 0.6)];
        let (out, _) = edit_pdf(&pdf, &items).unwrap();
        let all = all_text(&out);
        let d = Document::load_mem(&out).unwrap();
        let names: Vec<String> = d.objects.values().filter_map(|o| o.as_dict().ok()).filter_map(|d| d.get(b"BaseFont").ok()).map(|n| String::from_utf8_lossy(n.as_name().unwrap()).into_owned()).collect();
        for f in ["Times-BoldItalic", "Courier-Oblique", "Helvetica-Oblique", "Helvetica-Bold"] {
            assert!(names.iter().any(|n| n == f), "{} in {:?}", f, names);
        }
        // The underline: a filled bar 40 pt long, under the Times line only.
        assert_eq!(all.matches(" 40 ").count(), 1, "one underline of the measured width");
        assert!(all.contains("/SitETJ 14 Tf") && all.contains("/SitECI 14 Tf") && all.contains("/SitEI 14 Tf"));
    }

    #[test]
    fn right_aligned_text_ends_at_x() {
        let pdf = blank_pdf_bytes(612.0, 792.0, 1).unwrap();
        let t = |align: &str, text: &str| EditItem { page: 1, kind: "text".into(), x: 0.5, y: 0.5, text: text.into(), size: 10.0, align: align.into(), ..Default::default() };
        let (out, _) = edit_pdf(&pdf, &[t("", "1250.00"), t("right", "1250.00"), t("right", "9.00")]).unwrap();
        let content = all_text(&out);
        let xs: Vec<f64> = content.lines().filter(|l| l.contains(" Td ")).map(|l| { let p: Vec<&str> = l.split(' ').collect(); let i = p.iter().position(|w| *w == "Td").unwrap(); p[i - 2].parse().unwrap() }).collect();
        assert_eq!(xs.len(), 3, "{content}");
        assert!((xs[0] - 306.0).abs() < 0.01, "{xs:?}");
        let w_long = text_width(b"1250.00", false, 10.0);
        let w_short = text_width(b"9.00", false, 10.0);
        assert!((xs[1] + w_long - 306.0).abs() < 0.01 && (xs[2] + w_short - 306.0).abs() < 0.01, "{xs:?}");
    }

    #[test]
    fn edit_adds_text_ticks_and_boxes() {
        let pdf = sample("Edit", 2);
        let items = vec![
            EditItem { page: 1, kind: "text".into(), x: 0.1, y: 0.5, w: 0.5, h: 0.05, text: "Hello (there)\nSecond line €".into(), size: 14.0, color: "#1a3d9e".into(), ..Default::default() },
            EditItem { page: 2, kind: "check".into(), x: 0.1, y: 0.1, w: 0.03, h: 0.03, ..Default::default() },
            EditItem { page: 2, kind: "box".into(), x: 0.2, y: 0.2, w: 0.3, h: 0.05, color: "#ffffff".into(), ..Default::default() },
        ];
        let (out, lost) = edit_pdf(&pdf, &items).unwrap();
        assert!(!lost);
        let t = all_text(&out);
        assert!(t.contains("(Hello \\(there\\)) Tj"), "{}", t);
        assert!(t.contains("(Second line \\200) Tj"));
        // Top of the text box is at 0.5 of 792 = 396; first baseline 14 × 0.95 below it.
        assert!(t.contains("61.2 382.7 Td"), "{}", t);
        assert!(t.contains("re f Q"));
        assert!(t.contains(" l S Q"));
    }

    #[test]
    fn form_fields_are_listed_filled_and_flattened() {
        let pdf = sample_form();
        let v = form_json(&pdf).unwrap();
        let fs = v["fields"].as_array().unwrap();
        let kinds: Vec<&str> = fs.iter().map(|f| f["kind"].as_str().unwrap()).collect();
        assert_eq!(kinds.len(), 8, "{:?}", kinds);
        assert!(kinds.contains(&"radio") && kinds.contains(&"checkbox") && kinds.contains(&"dropdown"));
        let pc = fs.iter().find(|f| f["name"] == "postal_code").unwrap();
        assert_eq!(pc["comb"], true);
        let r = pc["widgets"][0]["rect"].as_array().unwrap();
        // x 180/612, top (792-554)/792
        assert!((r[0].as_f64().unwrap() - 180.0 / 612.0).abs() < 1e-6 && (r[1].as_f64().unwrap() - 238.0 / 792.0).abs() < 1e-6);
        let radio = fs.iter().find(|f| f["kind"] == "radio").unwrap();
        assert_eq!(radio["widgets"].as_array().unwrap().len(), 2);
        assert_eq!(radio["widgets"][1]["on"], "Family");

        let vals: serde_json::Map<String, Value> = serde_json::from_value(json!({
            "full_name": "Alex Sample", "postal_code": "M5V3L9", "province": "ON", "membership": "Family", "newsletter": true, "notes": "Plot near the shed, please."
        })).unwrap();
        let (filled, _) = fill_form(&pdf, &vals, false).unwrap();
        let v2 = form_json(&filled).unwrap();
        let get = |n: &str| v2["fields"].as_array().unwrap().iter().find(|f| f["name"] == n).unwrap()["value"].clone();
        assert_eq!(get("full_name"), "Alex Sample");
        assert_eq!(get("membership"), "Family");
        assert_eq!(get("newsletter"), true);
        assert!(all_text(&filled).contains("(Alex Sample) Tj"));

        let (flat, _) = fill_form(&pdf, &vals, true).unwrap();
        let d = Document::load_mem(&flat).unwrap();
        assert!(d.catalog().unwrap().get(b"AcroForm").is_err());
        assert_eq!(form_json(&flat).unwrap()["fields"].as_array().unwrap().len(), 0);
        let t = all_text(&flat);
        assert!(t.contains("(Alex Sample) Tj") && t.contains("/SitFld0 Do"));
        // The comb field puts each character in its own cell.
        assert!(t.contains("(M) Tj") && t.contains("(9) Tj"));
    }

    #[test]
    fn redaction_removes_the_page_text() {
        let pdf = sample("Secret", 2);
        // A tiny white JPEG stands in for the rendered page.
        let jpg: &[u8] = &[
            0xFF, 0xD8, 0xFF, 0xE0, 0, 16, b'J', b'F', b'I', b'F', 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xFF, 0xDB, 0, 67, 0, 8, 6, 6, 7, 6, 5, 8, 7, 7, 7, 9, 9, 8, 10, 12, 20, 13, 12, 11, 11, 12, 25, 18, 19, 15, 20, 29, 26, 31, 30, 29, 26, 28, 28, 32, 36, 46, 39, 32, 34, 44, 35, 28, 28, 40, 55, 41, 44, 48, 49, 52, 52, 52, 31, 39, 57, 61, 56, 50, 60, 46, 51, 52, 50,
            0xFF, 0xC0, 0, 11, 8, 0, 1, 0, 1, 1, 1, 17, 0, 0xFF, 0xC4, 0, 20, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9, 0xFF, 0xC4, 0, 20, 16, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xFF, 0xDA, 0, 8, 1, 1, 0, 0, 63, 0, 0x2A, 0x9F, 0xFF, 0xD9,
        ];
        let out = rasterize_pages(&pdf, &[jpg], &[1], true).unwrap();
        let t = all_text(&out);
        assert!(!t.contains("Secret - page 1"), "page 1 text still in the file");
        assert!(t.contains("Secret - page 2"));
        let d = Document::load_mem(&out).unwrap();
        assert_eq!(d.get_pages().len(), 2);
    }

    #[test]
    #[ignore]
    fn write_samples_for_inspection() {
        let dir = std::env::var("SIT_OUT").unwrap();
        let pdf = sample_form();
        std::fs::write(format!("{}/form.pdf", dir), &pdf).unwrap();
        let vals: serde_json::Map<String, Value> = serde_json::from_value(json!({
            "full_name": "Alex Sample", "email": "alex@example.com", "date_of_birth": "1990-04-14", "postal_code": "M5V3L9", "province": "ON", "membership": "Family", "newsletter": true, "notes": "Plot near the shed, please. We have two small children and would love a raised bed if one is free this season."
        })).unwrap();
        std::fs::write(format!("{}/filled.pdf", dir), fill_form(&pdf, &vals, false).unwrap().0).unwrap();
        std::fs::write(format!("{}/flat.pdf", dir), fill_form(&pdf, &vals, true).unwrap().0).unwrap();
    }

    #[test]
    fn images_come_out_as_their_own_files() {
        let pdf = sample_with_photos(2);
        let (blob, rep) = extract_images_pdf(&pdf, 32).unwrap();
        assert!(!rep.files.is_empty());
        let total: usize = rep.files.iter().map(|f| f["size"].as_u64().unwrap() as usize).sum();
        assert_eq!(total, blob.len());
        assert!(blob.starts_with(&[0xFF, 0xD8]) || blob.starts_with(&[0x89, b'P', b'N', b'G']));
    }
}
