//! Page tools: crop pages, change the page size, convert to grayscale, and turn a PDF's text
//! into a Word document (with sit-docx). Also a sample article to try them on.

use super::*;
use lopdf::content::{Content, Operation};
use lopdf::StringFormat;
use std::cell::RefCell;

fn num(o: &Object) -> Option<f64> {
    o.as_float().ok().map(|f| f as f64).or_else(|| o.as_i64().ok().map(|i| i as f64))
}

fn get<'a>(doc: &'a Document, o: &'a Object) -> &'a Object {
    match o {
        Object::Reference(r) => doc.get_object(*r).unwrap_or(o),
        _ => o,
    }
}

fn reals(v: &[f64]) -> Object {
    Object::Array(v.iter().map(|x| Object::Real((x * 1000.0).round() / 1000.0)).collect())
}

fn rect_from(doc: &Document, o: Option<&Object>) -> Option<[f64; 4]> {
    let a = get(doc, o?).as_array().ok()?;
    let v: Vec<f64> = a.iter().filter_map(|x| num(get(doc, x))).collect();
    if v.len() != 4 {
        return None;
    }
    Some([v[0].min(v[2]), v[1].min(v[3]), v[0].max(v[2]), v[1].max(v[3])])
}

fn invert6(m: [f64; 6]) -> [f64; 6] {
    let det = m[0] * m[3] - m[1] * m[2];
    let (a, b, c, d) = (m[3] / det, -m[1] / det, -m[2] / det, m[0] / det);
    [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])]
}

fn tf(m: &[f64; 6], x: f64, y: f64) -> (f64, f64) {
    (m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5])
}

/// `a` then `b`.
fn compose(a: [f64; 6], b: [f64; 6]) -> [f64; 6] {
    [
        a[0] * b[0] + a[1] * b[2],
        a[0] * b[1] + a[1] * b[3],
        a[2] * b[0] + a[3] * b[2],
        a[2] * b[1] + a[3] * b[3],
        a[4] * b[0] + a[5] * b[2] + b[4],
        a[4] * b[1] + a[5] * b[3] + b[5],
    ]
}

fn bounds(m: &[f64; 6], r: [f64; 4]) -> [f64; 4] {
    let c = [tf(m, r[0], r[1]), tf(m, r[2], r[3]), tf(m, r[0], r[3]), tf(m, r[2], r[1])];
    [
        c.iter().map(|p| p.0).fold(f64::MAX, f64::min),
        c.iter().map(|p| p.1).fold(f64::MAX, f64::min),
        c.iter().map(|p| p.0).fold(f64::MIN, f64::max),
        c.iter().map(|p| p.1).fold(f64::MIN, f64::max),
    ]
}

/// The page's visible area in its own coordinates: CropBox within MediaBox.
fn visible(doc: &Document, inh: &Dictionary) -> [f64; 4] {
    let media = rect_from(doc, inh.get(b"MediaBox").ok()).unwrap_or([0.0, 0.0, 612.0, 792.0]);
    match rect_from(doc, inh.get(b"CropBox").ok()) {
        Some(c) => {
            let r = [c[0].max(media[0]), c[1].max(media[1]), c[2].min(media[2]), c[3].min(media[3])];
            if r[2] - r[0] > 1.0 && r[3] - r[1] > 1.0 { r } else { media }
        }
        None => media,
    }
}

// ---------- Crop ----------

/// A crop for one page: fractions of the page as displayed (origin top-left).
#[derive(serde::Deserialize, Debug, Clone)]
pub struct CropRect {
    pub page: u32,
    pub x0: f64,
    pub y0: f64,
    pub x1: f64,
    pub y1: f64,
}

#[derive(serde::Deserialize, Debug, Clone, Default)]
#[serde(default)]
pub struct CropOpts {
    pub boxes: Vec<CropRect>,
    /// Also set the MediaBox, so every program (including print and edit tools) sees the new size.
    pub media: bool,
}

pub fn crop_pdf(bytes: &[u8], o: &CropOpts) -> Result<(Vec<u8>, usize), String> {
    if o.boxes.is_empty() {
        return Err("Choose an area to keep first.".into());
    }
    let mut doc = load(bytes, "The file")?;
    let pages = doc.get_pages();
    let mut done = 0;
    for b in &o.boxes {
        let pid = *pages.get(&b.page).ok_or(format!("Page {} does not exist.", b.page))?;
        let (x0, x1) = (b.x0.min(b.x1).clamp(0.0, 1.0), b.x0.max(b.x1).clamp(0.0, 1.0));
        let (y0, y1) = (b.y0.min(b.y1).clamp(0.0, 1.0), b.y0.max(b.y1).clamp(0.0, 1.0));
        let (w, h, m) = display_frame(&doc, pid)?;
        let disp = [x0 * w, (1.0 - y1) * h, x1 * w, (1.0 - y0) * h];
        let inh = page_with_inherited(&doc, pid)?;
        let media = rect_from(&doc, inh.get(b"MediaBox").ok()).unwrap_or([0.0, 0.0, 612.0, 792.0]);
        let r = bounds(&m, disp);
        let r = [r[0].max(media[0]), r[1].max(media[1]), r[2].min(media[2]), r[3].min(media[3])];
        if r[2] - r[0] < 9.0 || r[3] - r[1] < 9.0 {
            return Err(format!("The area for page {} is too small to keep.", b.page));
        }
        let d = doc.get_dictionary_mut(pid).map_err(|e| e.to_string())?;
        if o.media {
            d.set("MediaBox", reals(&r));
            for k in [&b"CropBox"[..], b"BleedBox", b"TrimBox", b"ArtBox"] {
                d.remove(k);
            }
        } else {
            d.set("CropBox", reals(&r));
            // Boxes for printers that reach outside the new visible area would contradict it.
            for k in [&b"BleedBox"[..], b"TrimBox", b"ArtBox"] {
                d.remove(k);
            }
        }
        done += 1;
    }
    Ok((save(&mut doc)?, done))
}

// ---------- Change the page size ----------

#[derive(serde::Deserialize, Debug, Clone)]
#[serde(default)]
pub struct ResizeOpts {
    /// Target size in points (portrait: width ≤ height is not required).
    pub width: f64,
    pub height: f64,
    /// "auto" (follow each page), "portrait" or "landscape".
    pub orientation: String,
    /// "fit" (scale to fit inside the margins) or "actual" (keep the size, centred).
    pub fit: String,
    /// Margin in points.
    pub margin: f64,
    /// Pages to change (empty: all).
    pub pages: String,
}

impl Default for ResizeOpts {
    fn default() -> Self {
        ResizeOpts { width: 595.28, height: 841.89, orientation: "auto".into(), fit: "fit".into(), margin: 0.0, pages: String::new() }
    }
}

fn transform_annots(doc: &mut Document, pid: ObjectId, t: &[f64; 6]) {
    let annots = match doc.get_dictionary(pid).ok().and_then(|d| d.get(b"Annots").ok()).cloned() {
        Some(Object::Reference(r)) => doc.get_object(r).ok().and_then(|o| o.as_array().ok().cloned()).unwrap_or_default(),
        Some(Object::Array(a)) => a,
        _ => return,
    };
    let fix = |d: &mut Dictionary| {
        if let Some(r) = d.get(b"Rect").ok().and_then(|o| o.as_array().ok()).map(|a| a.iter().filter_map(num).collect::<Vec<f64>>()) {
            if r.len() == 4 {
                d.set("Rect", reals(&bounds(t, [r[0].min(r[2]), r[1].min(r[3]), r[0].max(r[2]), r[1].max(r[3])])));
            }
        }
        if let Some(q) = d.get(b"QuadPoints").ok().and_then(|o| o.as_array().ok()).map(|a| a.iter().filter_map(num).collect::<Vec<f64>>()) {
            let mut out = vec![];
            for p in q.chunks_exact(2) {
                let (x, y) = tf(t, p[0], p[1]);
                out.push(x);
                out.push(y);
            }
            d.set("QuadPoints", reals(&out));
        }
    };
    let mut direct = vec![];
    for a in annots {
        match a {
            Object::Reference(r) => {
                if let Ok(d) = doc.get_dictionary_mut(r) {
                    fix(d);
                }
                direct.push(Object::Reference(r));
            }
            Object::Dictionary(mut d) => {
                fix(&mut d);
                direct.push(Object::Dictionary(d));
            }
            o => direct.push(o),
        }
    }
    if let Ok(d) = doc.get_dictionary_mut(pid) {
        if matches!(d.get(b"Annots"), Ok(Object::Array(_))) {
            d.set("Annots", Object::Array(direct));
        }
    }
}

/// Each chosen page becomes a page of the new size, with its old content placed on it as a
/// whole (a Form XObject): scaled to fit inside the margins, or at its actual size, centred.
/// Rotated pages are turned upright. Links and comments move with the content.
pub fn resize_pdf(bytes: &[u8], o: &ResizeOpts) -> Result<(Vec<u8>, usize), String> {
    if !(o.width >= 72.0 && o.height >= 72.0 && o.width <= 14400.0 && o.height <= 14400.0) {
        return Err("Choose a page size between 1 and 200 inches.".into());
    }
    let mut doc = load(bytes, "The file")?;
    let all = doc.get_pages();
    let chosen = chosen_pages(&o.pages, all.len() as u32)?;
    let (short, long) = (o.width.min(o.height), o.width.max(o.height));
    for no in &chosen {
        let pid = all[no];
        let inh = page_with_inherited(&doc, pid)?;
        let (w, h, m) = display_frame(&doc, pid)?;
        let landscape = match o.orientation.as_str() {
            "portrait" => false,
            "landscape" => true,
            _ => w > h,
        };
        let (tw, th) = if landscape { (long, short) } else { (short, long) };
        let mg = o.margin.max(0.0).min(tw.min(th) / 2.0 - 18.0).max(0.0);
        let (aw, ah) = (tw - 2.0 * mg, th - 2.0 * mg);
        let s = if o.fit == "actual" { 1.0 } else { (aw / w).min(ah / h) };
        let (tx, ty) = ((tw - s * w) / 2.0, (th - s * h) / 2.0);
        let t = compose(invert6(m), [s, 0.0, 0.0, s, tx, ty]);
        let content = doc.get_page_content_with_limit(pid, 256 << 20).map_err(|e| format!("Page {} could not be read: {}", no, e))?;
        let vis = visible(&doc, &inh);
        let resources = inh.get(b"Resources").cloned().unwrap_or(Object::Dictionary(Dictionary::new()));
        let mut fd = dictionary! { "Type" => "XObject", "Subtype" => "Form", "FormType" => 1, "BBox" => reals(&vis), "Resources" => resources };
        if let Ok(g) = inh.get(b"Group") {
            fd.set("Group", g.clone());
        }
        let form = doc.add_object(Stream::new(fd, content));
        let draw = format!("q {} {} {} {} {} {} cm /SitPage Do Q", f6(t[0]), f6(t[1]), f6(t[2]), f6(t[3]), f6(t[4]), f6(t[5]));
        let cid = doc.add_object(Stream::new(dictionary! {}, draw.into_bytes()));
        transform_annots(&mut doc, pid, &t);
        let d = doc.get_dictionary_mut(pid).map_err(|e| e.to_string())?;
        d.set("MediaBox", reals(&[0.0, 0.0, tw, th]));
        for k in [&b"BleedBox"[..], b"TrimBox", b"ArtBox"] {
            d.remove(k);
        }
        // Set, not removed: a CropBox inherited from the page tree would otherwise still apply,
        // in the old page's coordinates, and cut off part of the new page.
        d.set("CropBox", reals(&[0.0, 0.0, tw, th]));
        d.set("Rotate", 0);
        d.set("Resources", dictionary! { "XObject" => dictionary! { "SitPage" => form } });
        d.set("Contents", cid);
    }
    doc.prune_objects();
    Ok((save(&mut doc)?, chosen.len()))
}

fn f6(x: f64) -> String {
    let s = format!("{:.5}", x);
    let s = s.trim_end_matches('0').trim_end_matches('.');
    if s == "-0" || s.is_empty() { "0".into() } else { s.into() }
}

// ---------- Grayscale ----------

#[derive(serde::Serialize, Default, Debug, Clone)]
pub struct GrayReport {
    pub pages: usize,
    /// Colour settings in page content changed to gray.
    pub colours: usize,
    pub images: usize,
    pub images_left: usize,
    pub gradients: usize,
    pub gradients_left: usize,
    /// Other colour we could not convert (special inks, some patterns, unreadable content).
    pub other_left: usize,
    /// Pages that still have colour we could not convert.
    pub pages_left: Vec<u32>,
}

thread_local! {
    static LAST_GRAY: RefCell<GrayReport> = RefCell::new(GrayReport::default());
    static LAST_DOCX: RefCell<String> = RefCell::new(String::new());
}

#[derive(Clone, Debug)]
enum Cs {
    Gray,
    Rgb,
    Cmyk,
    Lab,
    /// Gray for each palette entry.
    Idx(Vec<f64>),
    /// A spot colour: gray at full tint.
    Sep(f64),
    Pattern,
    Other,
}

fn luma(r: f64, g: f64, b: f64) -> f64 {
    (0.299 * r + 0.587 * g + 0.114 * b).clamp(0.0, 1.0)
}

fn cmyk_gray(c: f64, m: f64, y: f64, k: f64) -> f64 {
    (1.0 - (0.3 * c + 0.59 * m + 0.11 * y + k).min(1.0)).clamp(0.0, 1.0)
}

fn gray_of(cs: &Cs, v: &[f64]) -> Option<f64> {
    Some(match cs {
        Cs::Gray => *v.first()?,
        Cs::Rgb if v.len() >= 3 => luma(v[0], v[1], v[2]),
        Cs::Cmyk if v.len() >= 4 => cmyk_gray(v[0], v[1], v[2], v[3]),
        Cs::Lab => (*v.first()? / 100.0).clamp(0.0, 1.0),
        Cs::Idx(lut) => *lut.get(v.first()?.max(0.0) as usize).unwrap_or(&0.0),
        Cs::Sep(full) => 1.0 - v.first()?.clamp(0.0, 1.0) * (1.0 - full),
        _ => return None,
    })
}

/// The colour a space starts with when it is selected.
fn initial_gray(cs: &Cs) -> f64 {
    match cs {
        Cs::Idx(lut) => *lut.first().unwrap_or(&0.0),
        Cs::Sep(full) => *full,
        _ => 0.0,
    }
}

/// Evaluate a PDF function at `x` (types 2 and 3 only).
fn eval_fn(doc: &Document, f: &Object, x: f64, depth: u32) -> Option<Vec<f64>> {
    if depth > 8 {
        return None;
    }
    let d = match get(doc, f) {
        Object::Dictionary(d) => d,
        Object::Stream(s) => &s.dict,
        Object::Array(a) => {
            let mut out = vec![];
            for g in a {
                out.extend(eval_fn(doc, g, x, depth + 1)?);
            }
            return Some(out);
        }
        _ => return None,
    };
    let arr = |k: &[u8], dflt: Vec<f64>| d.get(k).ok().map(|o| get(doc, o)).and_then(|o| o.as_array().ok()).map(|a| a.iter().filter_map(|v| num(get(doc, v))).collect()).unwrap_or(dflt);
    match d.get(b"FunctionType").ok().and_then(|o| o.as_i64().ok())? {
        2 => {
            let c0 = arr(b"C0", vec![0.0]);
            let c1 = arr(b"C1", vec![1.0]);
            let n = d.get(b"N").ok().and_then(num).unwrap_or(1.0);
            let t = x.max(0.0).powf(n);
            Some(c0.iter().zip(c1.iter()).map(|(a, b)| a + t * (b - a)).collect())
        }
        3 => {
            let dom = arr(b"Domain", vec![0.0, 1.0]);
            let fns = get(doc, d.get(b"Functions").ok()?).as_array().ok()?.clone();
            let bnd = arr(b"Bounds", vec![]);
            let enc = arr(b"Encode", vec![]);
            let k = bnd.iter().position(|b| x < *b).unwrap_or(bnd.len()).min(fns.len().saturating_sub(1));
            let lo = if k == 0 { dom[0] } else { bnd[k - 1] };
            let hi = if k < bnd.len() { bnd[k] } else { *dom.get(1).unwrap_or(&1.0) };
            let (e0, e1) = (*enc.get(2 * k).unwrap_or(&0.0), *enc.get(2 * k + 1).unwrap_or(&1.0));
            let t = if hi > lo { e0 + (x - lo) / (hi - lo) * (e1 - e0) } else { e0 };
            eval_fn(doc, &fns[k], t, depth + 1)
        }
        _ => None,
    }
}

fn cs_kind(doc: &Document, o: &Object, named: Option<&Dictionary>, depth: u32) -> Cs {
    if depth > 6 {
        return Cs::Other;
    }
    match get(doc, o) {
        Object::Name(n) => match n.as_slice() {
            b"DeviceGray" | b"G" | b"CalGray" => Cs::Gray,
            b"DeviceRGB" | b"RGB" => Cs::Rgb,
            b"DeviceCMYK" | b"CMYK" => Cs::Cmyk,
            b"Pattern" => Cs::Pattern,
            other => match named.and_then(|r| r.get(other).ok()) {
                Some(v) => cs_kind(doc, v, None, depth + 1),
                None => Cs::Other,
            },
        },
        Object::Array(a) => {
            let first = a.first().and_then(|o| o.as_name().ok()).unwrap_or(b"");
            match first {
                b"ICCBased" => {
                    let n = a.get(1).map(|o| get(doc, o)).and_then(|o| o.as_stream().ok()).and_then(|s| s.dict.get(b"N").ok()).and_then(|o| o.as_i64().ok()).unwrap_or(3);
                    match n {
                        1 => Cs::Gray,
                        3 => Cs::Rgb,
                        4 => Cs::Cmyk,
                        _ => Cs::Other,
                    }
                }
                b"CalRGB" => Cs::Rgb,
                b"CalGray" => Cs::Gray,
                b"Lab" => Cs::Lab,
                b"Indexed" | b"I" if a.len() == 4 => {
                    let base = cs_kind(doc, &a[1], named, depth + 1);
                    let comps = match base {
                        Cs::Gray => 1,
                        Cs::Rgb | Cs::Lab => 3,
                        Cs::Cmyk => 4,
                        _ => return Cs::Other,
                    };
                    let hival = num(get(doc, &a[2])).unwrap_or(0.0).clamp(0.0, 255.0) as usize;
                    let lut: Vec<u8> = match get(doc, &a[3]) {
                        Object::String(s, _) => s.clone(),
                        Object::Stream(s) => s.decompressed_content().unwrap_or_else(|_| s.content.clone()),
                        _ => return Cs::Other,
                    };
                    let mut out = vec![];
                    for i in 0..=hival {
                        let v: Vec<f64> = (0..comps).map(|c| *lut.get(i * comps + c).unwrap_or(&0) as f64 / 255.0).collect();
                        let v = if matches!(base, Cs::Lab) { vec![v[0] * 100.0] } else { v };
                        out.push(gray_of(&base, &v).unwrap_or(0.0));
                    }
                    Cs::Idx(out)
                }
                b"Separation" if a.len() >= 4 => {
                    let name = a[1].as_name().unwrap_or(b"");
                    if name == b"All" {
                        return Cs::Sep(0.0);
                    }
                    let alt = cs_kind(doc, &a[2], named, depth + 1);
                    let full = eval_fn(doc, &a[3], 1.0, 0).and_then(|v| gray_of(&alt, &v)).unwrap_or(0.0);
                    Cs::Sep(full)
                }
                b"Pattern" => Cs::Other,
                _ => Cs::Other,
            }
        }
        _ => Cs::Other,
    }
}

fn nums(ops: &[Object]) -> Vec<f64> {
    ops.iter().filter_map(num).collect()
}

struct Gray {
    seen: HashSet<ObjectId>,
    rep: GrayReport,
    /// Something on the current page could not be converted.
    left_here: bool,
}

impl Gray {
    fn left(&mut self, which: &str) {
        match which {
            "image" => self.rep.images_left += 1,
            "gradient" => self.rep.gradients_left += 1,
            _ => self.rep.other_left += 1,
        }
        self.left_here = true;
    }

    /// Rewrite colour operators in a content stream. None: unchanged (or unreadable).
    fn content(&mut self, bytes: &[u8], res: &Dictionary, doc: &Document) -> Option<Vec<u8>> {
        let named = res.get(b"ColorSpace").ok().map(|o| get(doc, o)).and_then(|o| o.as_dict().ok()).cloned();
        let content = match Content::decode(bytes) {
            Ok(c) => c,
            Err(_) => {
                self.left("other");
                return None;
            }
        };
        let mut changed = false;
        let (mut fill, mut stroke) = (Cs::Gray, Cs::Gray);
        let mut stack: Vec<(Cs, Cs)> = vec![];
        let mut out: Vec<Operation> = Vec::with_capacity(content.operations.len());
        let g = |v: f64| Object::Real((v * 10000.0).round() / 10000.0);
        for op in content.operations {
            let name = op.operator.as_str();
            match name {
                "q" => {
                    stack.push((fill.clone(), stroke.clone()));
                    out.push(op);
                }
                "Q" => {
                    if let Some((f, s)) = stack.pop() {
                        fill = f;
                        stroke = s;
                    }
                    out.push(op);
                }
                "rg" | "RG" | "k" | "K" => {
                    let v = nums(&op.operands);
                    let gv = if name.eq_ignore_ascii_case("rg") && v.len() >= 3 { luma(v[0], v[1], v[2]) } else if v.len() >= 4 { cmyk_gray(v[0], v[1], v[2], v[3]) } else { 0.0 };
                    let stroking = name.chars().all(|c| c.is_uppercase());
                    if stroking { stroke = Cs::Gray } else { fill = Cs::Gray }
                    out.push(Operation::new(if stroking { "G" } else { "g" }, vec![g(gv)]));
                    self.rep.colours += 1;
                    changed = true;
                }
                "g" | "G" => {
                    if name == "g" { fill = Cs::Gray } else { stroke = Cs::Gray }
                    out.push(op);
                }
                "cs" | "CS" => {
                    let stroking = name == "CS";
                    let kind = op.operands.first().map(|o| cs_kind(doc, o, named.as_ref(), 0)).unwrap_or(Cs::Other);
                    match kind {
                        Cs::Rgb | Cs::Cmyk | Cs::Lab | Cs::Idx(_) | Cs::Sep(_) => {
                            out.push(Operation::new(if stroking { "G" } else { "g" }, vec![g(initial_gray(&kind))]));
                            self.rep.colours += 1;
                            changed = true;
                        }
                        Cs::Other => {
                            self.left("other");
                            out.push(op);
                        }
                        _ => out.push(op),
                    }
                    if stroking { stroke = kind } else { fill = kind }
                }
                "sc" | "scn" | "SC" | "SCN" => {
                    let stroking = name.starts_with('S');
                    let cur = if stroking { &stroke } else { &fill };
                    match cur {
                        Cs::Rgb | Cs::Cmyk | Cs::Lab | Cs::Idx(_) | Cs::Sep(_) => {
                            let v = gray_of(cur, &nums(&op.operands)).unwrap_or(0.0);
                            out.push(Operation::new(if stroking { "G" } else { "g" }, vec![g(v)]));
                            self.rep.colours += 1;
                            changed = true;
                        }
                        _ => out.push(op),
                    }
                }
                "BI" => {
                    let mut op = op;
                    if let Some(Object::Stream(img)) = op.operands.first_mut() {
                        match self.inline_image(img, named.as_ref(), doc) {
                            Some(true) => changed = true,
                            Some(false) => {}
                            None => self.left("image"),
                        }
                    }
                    out.push(op);
                }
                _ => out.push(op),
            }
        }
        if !changed {
            return None;
        }
        Content { operations: out }.encode().ok()
    }

    /// Some(true): converted; Some(false): nothing to do; None: colour left.
    fn inline_image(&mut self, img: &mut Stream, named: Option<&Dictionary>, doc: &Document) -> Option<bool> {
        let d = &img.dict;
        if d.get(b"IM").or_else(|_| d.get(b"ImageMask")).and_then(|o| o.as_bool()).unwrap_or(false) {
            return Some(false);
        }
        let cs = d.get(b"CS").or_else(|_| d.get(b"ColorSpace")).ok().cloned().unwrap_or(Object::Name(b"DeviceGray".to_vec()));
        let kind = cs_kind(doc, &cs, named, 0);
        let bpc = d.get(b"BPC").or_else(|_| d.get(b"BitsPerComponent")).ok().and_then(|o| o.as_i64().ok()).unwrap_or(8);
        let filtered = d.has(b"F") || d.has(b"Filter");
        let (w, h) = (d.get(b"W").or_else(|_| d.get(b"Width")).ok().and_then(|o| o.as_i64().ok()).unwrap_or(0) as usize, d.get(b"H").or_else(|_| d.get(b"Height")).ok().and_then(|o| o.as_i64().ok()).unwrap_or(0) as usize);
        match kind {
            Cs::Gray => Some(false),
            Cs::Rgb | Cs::Cmyk if bpc == 8 && !filtered && w > 0 && h > 0 && !d.has(b"D") && !d.has(b"Decode") => {
                let comps = if matches!(kind, Cs::Rgb) { 3 } else { 4 };
                if img.content.len() < w * h * comps {
                    return None;
                }
                let px: Vec<u8> = img.content[..w * h * comps].chunks_exact(comps).map(|c| {
                    let v: Vec<f64> = c.iter().map(|b| *b as f64 / 255.0).collect();
                    (gray_of(&kind, &v).unwrap_or(0.0) * 255.0).round() as u8
                }).collect();
                img.content = px;
                img.dict.remove(b"CS");
                img.dict.set("ColorSpace", Object::Name(b"DeviceGray".to_vec()));
                self.rep.images += 1;
                Some(true)
            }
            _ => None,
        }
    }

    fn image(&mut self, doc: &mut Document, id: ObjectId) {
        let Ok(Object::Stream(st)) = doc.get_object(id) else { return };
        let st = st.clone();
        let d = &st.dict;
        if d.get(b"ImageMask").and_then(|o| o.as_bool()).unwrap_or(false) {
            return;
        }
        let cs = match d.get(b"ColorSpace") {
            Ok(o) => o.clone(),
            // JPEG 2000 pictures can carry their colour space inside the data.
            Err(_) => {
                if st.filters().map(|f| f.iter().any(|x| *x == b"JPXDecode")).unwrap_or(false) {
                    self.left("image");
                }
                return;
            }
        };
        let kind = cs_kind(doc, &cs, None, 0);
        let filters: Vec<Vec<u8>> = st.filters().map(|f| f.iter().map(|x| x.to_vec()).collect()).unwrap_or_default();
        match kind {
            Cs::Gray => {}
            Cs::Idx(lut) => {
                // Only the palette changes: the picture data stays as it is.
                let hival = lut.len().saturating_sub(1) as i64;
                let bytes: Vec<u8> = lut.iter().map(|g| (g * 255.0).round() as u8).collect();
                if let Ok(Object::Stream(s)) = doc.get_object_mut(id) {
                    s.dict.set("ColorSpace", Object::Array(vec![Object::Name(b"Indexed".to_vec()), Object::Name(b"DeviceGray".to_vec()), Object::Integer(hival), Object::String(bytes, StringFormat::Hexadecimal)]));
                }
                self.rep.images += 1;
            }
            Cs::Rgb | Cs::Cmyk if d.has(b"Decode") => self.left("image"),
            Cs::Rgb if filters == [b"DCTDecode".to_vec()] => {
                use zune_jpeg::zune_core::{bytestream::ZCursor, colorspace::ColorSpace, options::DecoderOptions};
                let mut dec = zune_jpeg::JpegDecoder::new_with_options(ZCursor::new(&st.content), DecoderOptions::default().jpeg_set_out_colorspace(ColorSpace::Luma));
                let ok = dec.decode_headers().is_ok() && matches!(dec.input_colorspace(), Some(ColorSpace::YCbCr) | Some(ColorSpace::RGB) | Some(ColorSpace::Luma));
                let px = if ok { dec.decode().ok() } else { None };
                let dims = dec.dimensions();
                match (px, dims) {
                    (Some(px), Some((w, h))) if px.len() >= w * h => match sit_image::encode_jpeg_gray(&px[..w * h], w as u32, h as u32, 90) {
                        Ok(jpg) => {
                            if let Ok(Object::Stream(s)) = doc.get_object_mut(id) {
                                s.set_content(jpg);
                                s.dict.set("ColorSpace", Object::Name(b"DeviceGray".to_vec()));
                                s.dict.set("BitsPerComponent", 8);
                                s.dict.set("Filter", Object::Name(b"DCTDecode".to_vec()));
                                s.dict.remove(b"DecodeParms");
                                s.dict.set("Width", w as i64);
                                s.dict.set("Height", h as i64);
                            }
                            self.rep.images += 1;
                        }
                        Err(_) => self.left("image"),
                    },
                    _ => self.left("image"),
                }
            }
            Cs::Rgb | Cs::Cmyk => match edit::decode_image(doc, &st, false) {
                Some((w, h, ct, px)) => {
                    let gray: Vec<u8> = match ct {
                        png::ColorType::Grayscale => px,
                        png::ColorType::Rgb => px.chunks_exact(3).map(|c| (0.299 * c[0] as f64 + 0.587 * c[1] as f64 + 0.114 * c[2] as f64).round().clamp(0.0, 255.0) as u8).collect(),
                        _ => {
                            self.left("image");
                            return;
                        }
                    };
                    let z = miniz_oxide::deflate::compress_to_vec_zlib(&gray, 6);
                    if let Ok(Object::Stream(s)) = doc.get_object_mut(id) {
                        s.set_content(z);
                        s.dict.set("ColorSpace", Object::Name(b"DeviceGray".to_vec()));
                        s.dict.set("BitsPerComponent", 8);
                        s.dict.set("Filter", Object::Name(b"FlateDecode".to_vec()));
                        s.dict.remove(b"DecodeParms");
                        s.dict.set("Width", w as i64);
                        s.dict.set("Height", h as i64);
                    }
                    self.rep.images += 1;
                }
                None => self.left("image"),
            },
            _ => self.left("image"),
        }
    }

    /// A function giving gray instead of `kind`'s components. Streams (sampled functions) are
    /// added to the document; the result is the object to put in its place.
    fn function(&mut self, doc: &mut Document, f: &Object, kind: &Cs, depth: u32) -> Option<Object> {
        if depth > 8 {
            return None;
        }
        let comps_in = |v: &[f64]| -> Option<f64> { gray_of(kind, v) };
        let resolved = get(doc, f).clone();
        let d = match &resolved {
            Object::Dictionary(d) => d.clone(),
            Object::Stream(s) => s.dict.clone(),
            _ => return None,
        };
        let arr = |k: &[u8]| d.get(k).ok().and_then(|o| o.as_array().ok()).map(|a| a.iter().filter_map(num).collect::<Vec<f64>>());
        match d.get(b"FunctionType").ok().and_then(|o| o.as_i64().ok())? {
            2 => {
                let mut nd = d.clone();
                let c0 = arr(b"C0").unwrap_or(vec![0.0]);
                let c1 = arr(b"C1").unwrap_or(vec![1.0]);
                nd.set("C0", reals(&[comps_in(&c0)?]));
                nd.set("C1", reals(&[comps_in(&c1)?]));
                nd.remove(b"Range");
                Some(Object::Dictionary(nd))
            }
            3 => {
                let fns = get(doc, d.get(b"Functions").ok()?).as_array().ok()?.clone();
                let mut out = vec![];
                for g in &fns {
                    out.push(self.function(doc, g, kind, depth + 1)?);
                }
                let mut nd = d.clone();
                nd.set("Functions", Object::Array(out));
                nd.remove(b"Range");
                Some(Object::Dictionary(nd))
            }
            0 => {
                let Object::Stream(s) = &resolved else { return None };
                if d.get(b"BitsPerSample").ok().and_then(|o| o.as_i64().ok()) != Some(8) {
                    return None;
                }
                let range = arr(b"Range")?;
                let n = range.len() / 2;
                let dec = arr(b"Decode").unwrap_or(range.clone());
                let data = s.decompressed_content().unwrap_or_else(|_| s.content.clone());
                if n == 0 || data.len() % n != 0 {
                    return None;
                }
                let mut out = vec![];
                for c in data.chunks_exact(n) {
                    let v: Vec<f64> = c.iter().enumerate().map(|(i, b)| dec[2 * i] + *b as f64 / 255.0 * (dec[2 * i + 1] - dec[2 * i])).collect();
                    out.push((comps_in(&v)?.clamp(0.0, 1.0) * 255.0).round() as u8);
                }
                let mut nd = d.clone();
                nd.set("Range", reals(&[0.0, 1.0]));
                nd.set("Decode", reals(&[0.0, 1.0]));
                nd.remove(b"Filter");
                nd.remove(b"DecodeParms");
                nd.remove(b"Length");
                let id = doc.add_object(Stream::new(nd, out));
                Some(Object::Reference(id))
            }
            _ => None,
        }
    }

    /// Convert a shading dictionary in place. False: it keeps its colour.
    fn shading_dict(&mut self, doc: &mut Document, d: &mut Dictionary) -> bool {
        let cs = match d.get(b"ColorSpace") {
            Ok(o) => o.clone(),
            Err(_) => return true,
        };
        let kind = cs_kind(doc, &cs, None, 0);
        if matches!(kind, Cs::Gray) {
            return true;
        }
        if matches!(kind, Cs::Other | Cs::Pattern) {
            return false;
        }
        let f = match d.get(b"Function") {
            Ok(f) => f.clone(),
            // Mesh shadings with colours at each corner: not converted.
            Err(_) => return false,
        };
        let Some(nf) = self.function(doc, &f, &kind, 0) else { return false };
        d.set("Function", nf);
        if let Some(bg) = d.get(b"Background").ok().and_then(|o| o.as_array().ok()).map(|a| nums(a)) {
            if let Some(gv) = gray_of(&kind, &bg) {
                d.set("Background", reals(&[gv]));
            }
        }
        d.set("ColorSpace", Object::Name(b"DeviceGray".to_vec()));
        true
    }

    fn shading_id(&mut self, doc: &mut Document, id: ObjectId) {
        if !self.seen.insert(id) {
            return;
        }
        let mut d = match doc.get_object(id) {
            Ok(Object::Dictionary(d)) => d.clone(),
            Ok(Object::Stream(s)) => s.dict.clone(),
            _ => return,
        };
        if self.shading_dict(doc, &mut d) {
            self.rep.gradients += 1;
            match doc.get_object_mut(id) {
                Ok(Object::Dictionary(o)) => *o = d,
                Ok(Object::Stream(s)) => s.dict = d,
                _ => {}
            }
        } else {
            self.left("gradient");
        }
    }

    fn pattern(&mut self, doc: &mut Document, id: ObjectId, parent_res: &Dictionary) {
        if !self.seen.insert(id) {
            return;
        }
        let obj = match doc.get_object(id) {
            Ok(o) => o.clone(),
            _ => return,
        };
        let d = match &obj {
            Object::Dictionary(d) => d.clone(),
            Object::Stream(s) => s.dict.clone(),
            _ => return,
        };
        match d.get(b"PatternType").ok().and_then(|o| o.as_i64().ok()) {
            Some(2) => match d.get(b"Shading") {
                Ok(Object::Reference(r)) => {
                    let r = *r;
                    self.shading_id(doc, r);
                }
                Ok(Object::Dictionary(sd)) => {
                    let mut sd = sd.clone();
                    if self.shading_dict(doc, &mut sd) {
                        self.rep.gradients += 1;
                        if let Ok(Object::Dictionary(pd)) = doc.get_object_mut(id) {
                            pd.set("Shading", Object::Dictionary(sd));
                        }
                    } else {
                        self.left("gradient");
                    }
                }
                _ => {}
            },
            Some(1) => {
                // Coloured tiling patterns draw with their own colours; uncoloured ones take theirs
                // from where they are used.
                if d.get(b"PaintType").ok().and_then(|o| o.as_i64().ok()) == Some(1) {
                    self.form(doc, id, parent_res);
                }
            }
            _ => {}
        }
    }

    /// A content stream object with its own resources (form, tiling pattern, Type 3 glyph,
    /// appearance): its colour operators, then everything its resources use.
    fn form(&mut self, doc: &mut Document, id: ObjectId, parent_res: &Dictionary) {
        let Ok(Object::Stream(st)) = doc.get_object(id) else { return };
        let st = st.clone();
        let res_obj = st.dict.get(b"Resources").ok().cloned();
        let res = res_obj.as_ref().map(|o| deref_dict(doc, o)).unwrap_or_else(|| parent_res.clone());
        let data = st.decompressed_content().unwrap_or_else(|_| st.content.clone());
        let new = self.content(&data, &res, doc);
        if let Some(new) = new {
            if let Ok(Object::Stream(s)) = doc.get_object_mut(id) {
                s.dict.remove(b"Filter");
                s.dict.remove(b"DecodeParms");
                s.set_content(new);
            }
        }
        if let Ok(Object::Stream(s)) = doc.get_object_mut(id) {
            if let Ok(Object::Dictionary(g)) = s.dict.get_mut(b"Group") {
                if g.has(b"CS") {
                    g.set("CS", Object::Name(b"DeviceGray".to_vec()));
                }
            }
        }
        match res_obj {
            Some(Object::Reference(r)) => self.resources_id(doc, r, parent_res),
            Some(Object::Dictionary(_)) => {
                let mut d = res.clone();
                self.resources(doc, &mut d, parent_res);
                if let Ok(Object::Stream(s)) = doc.get_object_mut(id) {
                    s.dict.set("Resources", Object::Dictionary(d));
                }
            }
            _ => {}
        }
    }

    fn resources_id(&mut self, doc: &mut Document, id: ObjectId, parent: &Dictionary) {
        if !self.seen.insert(id) {
            return;
        }
        let Ok(Object::Dictionary(d)) = doc.get_object(id) else { return };
        let mut d = d.clone();
        self.resources(doc, &mut d, parent);
        if let Ok(Object::Dictionary(o)) = doc.get_object_mut(id) {
            *o = d;
        }
    }

    /// Everything a resource dictionary refers to: pictures, forms, gradients, patterns and
    /// Type 3 font glyphs.
    fn resources(&mut self, doc: &mut Document, res: &mut Dictionary, parent: &Dictionary) {
        let sub = |doc: &Document, res: &Dictionary, k: &[u8]| res.get(k).ok().map(|o| deref_dict(doc, o)).unwrap_or_default();
        for (_, o) in sub(doc, res, b"XObject").iter() {
            let Ok(id) = o.as_reference() else { continue };
            if !self.seen.insert(id) {
                continue;
            }
            match doc.get_object(id).ok().and_then(|o| o.as_stream().ok()).and_then(|s| s.dict.get(b"Subtype").ok()).and_then(|o| o.as_name().ok()) {
                Some(b"Image") => self.image(doc, id),
                Some(b"Form") => self.form(doc, id, res),
                _ => {}
            }
        }
        // Gradients: by reference, or written into the resources directly.
        if let Ok(sh) = res.get(b"Shading").cloned() {
            let mut d = deref_dict(doc, &sh);
            let mut direct_changed = false;
            let keys: Vec<Vec<u8>> = d.iter().map(|(k, _)| k.clone()).collect();
            for k in keys {
                match d.get(&k).cloned() {
                    Ok(Object::Reference(r)) => self.shading_id(doc, r),
                    Ok(Object::Dictionary(mut s)) => {
                        if self.shading_dict(doc, &mut s) {
                            self.rep.gradients += 1;
                            d.set(k, Object::Dictionary(s));
                            direct_changed = true;
                        } else {
                            self.left("gradient");
                        }
                    }
                    _ => {}
                }
            }
            if direct_changed {
                match sh {
                    Object::Reference(r) => {
                        if let Ok(Object::Dictionary(o)) = doc.get_object_mut(r) {
                            *o = d;
                        }
                    }
                    _ => res.set("Shading", Object::Dictionary(d)),
                }
            }
        }
        for (_, o) in sub(doc, res, b"Pattern").iter() {
            if let Ok(id) = o.as_reference() {
                self.pattern(doc, id, res);
            }
        }
        for (_, o) in sub(doc, res, b"Font").iter() {
            let Ok(fid) = o.as_reference() else { continue };
            if !self.seen.insert(fid) {
                continue;
            }
            let Ok(fd) = doc.get_dictionary(fid) else { continue };
            if fd.get(b"Subtype").ok().and_then(|o| o.as_name().ok()) != Some(b"Type3") {
                continue;
            }
            let font_res = fd.get(b"Resources").ok().map(|o| deref_dict(doc, o)).unwrap_or_else(|| res.clone());
            let procs = fd.get(b"CharProcs").ok().map(|o| deref_dict(doc, o)).unwrap_or_default();
            for (_, p) in procs.iter() {
                if let Ok(pid) = p.as_reference() {
                    if self.seen.insert(pid) {
                        self.form(doc, pid, &font_res);
                    }
                }
            }
        }
        let _ = parent;
    }

    fn annots(&mut self, doc: &mut Document, page: ObjectId, res: &Dictionary) {
        let list: Vec<Object> = match doc.get_dictionary(page).ok().and_then(|d| d.get(b"Annots").ok()).cloned() {
            Some(Object::Reference(r)) => doc.get_object(r).ok().and_then(|o| o.as_array().ok().cloned()).unwrap_or_default(),
            Some(Object::Array(a)) => a,
            _ => return,
        };
        for a in list {
            let Ok(aid) = a.as_reference() else { continue };
            let Ok(d) = doc.get_dictionary(aid) else { continue };
            let mut d = d.clone();
            for key in [&b"C"[..], b"IC"] {
                if let Some(v) = d.get(key).ok().and_then(|o| o.as_array().ok()).map(|a| nums(a)) {
                    let gv = match v.len() {
                        3 => Some(luma(v[0], v[1], v[2])),
                        4 => Some(cmyk_gray(v[0], v[1], v[2], v[3])),
                        _ => None,
                    };
                    if let Some(gv) = gv {
                        d.set(key, reals(&[gv]));
                        self.rep.colours += 1;
                    }
                }
            }
            if let Ok(Object::Dictionary(mk)) = d.get_mut(b"MK") {
                for key in [&b"BG"[..], b"BC"] {
                    if let Some(v) = mk.get(key).ok().and_then(|o| o.as_array().ok()).map(|a| nums(a)) {
                        if v.len() == 3 {
                            mk.set(key, reals(&[luma(v[0], v[1], v[2])]));
                        } else if v.len() == 4 {
                            mk.set(key, reals(&[cmyk_gray(v[0], v[1], v[2], v[3])]));
                        }
                    }
                }
            }
            if let Some(da) = d.get(b"DA").ok().and_then(|o| o.as_str().ok()).map(|s| s.to_vec()) {
                if let Some(nd) = gray_da(&da) {
                    d.set("DA", Object::String(nd, StringFormat::Literal));
                }
            }
            let ap = d.get(b"AP").ok().map(|o| deref_dict(doc, o));
            if let Ok(o) = doc.get_object_mut(aid) {
                *o = Object::Dictionary(d);
            }
            if let Some(ap) = ap {
                for (_, v) in ap.iter() {
                    match v {
                        Object::Reference(r) => {
                            let r = *r;
                            match doc.get_object(r) {
                                Ok(Object::Stream(_)) => {
                                    if self.seen.insert(r) {
                                        self.form(doc, r, res);
                                    }
                                }
                                Ok(Object::Dictionary(states)) => {
                                    let ids: Vec<ObjectId> = states.iter().filter_map(|(_, s)| s.as_reference().ok()).collect();
                                    for s in ids {
                                        if self.seen.insert(s) {
                                            self.form(doc, s, res);
                                        }
                                    }
                                }
                                _ => {}
                            }
                        }
                        Object::Dictionary(states) => {
                            let ids: Vec<ObjectId> = states.iter().filter_map(|(_, s)| s.as_reference().ok()).collect();
                            for s in ids {
                                if self.seen.insert(s) {
                                    self.form(doc, s, res);
                                }
                            }
                        }
                        _ => {}
                    }
                }
            }
        }
    }
}

/// A default-appearance string ("/Helv 10 Tf 0 0 1 rg") with its colour made gray.
fn gray_da(da: &[u8]) -> Option<Vec<u8>> {
    let s = String::from_utf8_lossy(da);
    let t: Vec<&str> = s.split_whitespace().collect();
    let mut out: Vec<String> = vec![];
    let mut changed = false;
    let mut i = 0;
    while i < t.len() {
        if t[i] == "rg" && out.len() >= 3 {
            let v: Vec<f64> = out[out.len() - 3..].iter().filter_map(|x| x.parse().ok()).collect();
            if v.len() == 3 {
                out.truncate(out.len() - 3);
                out.push(f6(luma(v[0], v[1], v[2])));
                out.push("g".into());
                changed = true;
                i += 1;
                continue;
            }
        }
        if t[i] == "k" && out.len() >= 4 {
            let v: Vec<f64> = out[out.len() - 4..].iter().filter_map(|x| x.parse().ok()).collect();
            if v.len() == 4 {
                out.truncate(out.len() - 4);
                out.push(f6(cmyk_gray(v[0], v[1], v[2], v[3])));
                out.push("g".into());
                changed = true;
                i += 1;
                continue;
            }
        }
        out.push(t[i].to_string());
        i += 1;
    }
    if changed { Some(out.join(" ").into_bytes()) } else { None }
}

/// The PDF with its colour turned to shades of gray, keeping text, drawings and links as they
/// are: colour settings in page content, pictures, gradients, patterns, form appearances and
/// comment colours. What cannot be converted is counted, by page, so the person can choose to
/// turn those pages into gray pictures instead.
pub fn grayscale_pdf(bytes: &[u8]) -> Result<(Vec<u8>, GrayReport), String> {
    let mut doc = load(bytes, "The file")?;
    let pages = doc.get_pages();
    let mut gr = Gray { seen: HashSet::new(), rep: GrayReport { pages: pages.len(), ..Default::default() }, left_here: false };
    for (no, pid) in pages {
        gr.left_here = false;
        let inh = page_with_inherited(&doc, pid)?;
        let res_obj = inh.get(b"Resources").ok().cloned();
        let res = res_obj.as_ref().map(|o| deref_dict(&doc, o)).unwrap_or_default();
        let content = doc.get_page_content_with_limit(pid, 256 << 20).map_err(|e| format!("Page {} could not be read: {}", no, e))?;
        if let Some(new) = gr.content(&content, &res, &doc) {
            let cid = doc.add_object(Stream::new(dictionary! {}, new));
            if let Ok(d) = doc.get_dictionary_mut(pid) {
                d.set("Contents", cid);
            }
        }
        match res_obj {
            Some(Object::Reference(r)) => gr.resources_id(&mut doc, r, &res),
            Some(Object::Dictionary(_)) => {
                let mut d = res.clone();
                gr.resources(&mut doc, &mut d, &Dictionary::new());
                // Resources inherited from a parent are written on the page itself.
                if let Ok(pd) = doc.get_dictionary_mut(pid) {
                    pd.set("Resources", Object::Dictionary(d));
                }
            }
            _ => {}
        }
        gr.annots(&mut doc, pid, &res);
        if let Ok(pd) = doc.get_dictionary_mut(pid) {
            if let Ok(Object::Dictionary(g)) = pd.get_mut(b"Group") {
                if g.has(b"CS") {
                    g.set("CS", Object::Name(b"DeviceGray".to_vec()));
                }
            }
        }
        if gr.left_here {
            gr.rep.pages_left.push(no);
        }
    }
    doc.prune_objects();
    Ok((save(&mut doc)?, gr.rep))
}

// ---------- PDF to Word ----------

/// `pages_json`: the text of each page as pdf.js lays it out (see sit-docx `PageIn`);
/// `blob`/`lens`: pictures end to end; `pics_json`: `[{page, w, h, png}]` for each picture.
pub fn docx_from(pages_json: &str, blob: &[u8], lens: &[u32], pics_json: &str, opts_json: &str) -> Result<(Vec<u8>, sit_docx::Report), String> {
    let pages: Vec<sit_docx::PageIn> = serde_json::from_str(pages_json).map_err(|e| e.to_string())?;
    #[derive(serde::Deserialize)]
    struct P {
        page: u32,
        w: u32,
        h: u32,
        png: bool,
    }
    let meta: Vec<P> = serde_json::from_str(pics_json).map_err(|e| e.to_string())?;
    let parts = split_blob(blob, lens)?;
    if parts.len() != meta.len() {
        return Err("Each picture needs its details.".into());
    }
    let pics: Vec<sit_docx::Picture> = meta.iter().zip(parts).map(|(m, b)| sit_docx::Picture { page: m.page, w: m.w, h: m.h, png: m.png, bytes: b.to_vec() }).collect();
    let opts: sit_docx::Opts = if opts_json.trim().is_empty() { Default::default() } else { serde_json::from_str(opts_json).map_err(|e| e.to_string())? };
    sit_docx::build(&pages, &pics, &opts)
}

// ---------- A sample article ----------

fn wrap_words(text: &str, width: f64, size: f64, bold: bool) -> Vec<Vec<u8>> {
    let mut lines = vec![];
    let mut cur: Vec<u8> = vec![];
    for w in text.split(' ') {
        let (wb, _) = encode_winansi(w);
        let mut t = cur.clone();
        if !t.is_empty() {
            t.push(b' ');
        }
        t.extend_from_slice(&wb);
        if text_width(&t, bold, size) > width && !cur.is_empty() {
            lines.push(std::mem::take(&mut cur));
            cur = wb;
        } else {
            cur = t;
        }
    }
    if !cur.is_empty() {
        lines.push(cur);
    }
    lines
}

/// A made-up two-page newsletter with a coloured title band, headings, paragraphs, lists, a
/// photo, a coloured chart and a gradient: something to try the page tools on.
pub fn sample_article() -> Vec<u8> {
    let mut doc = Document::with_version("1.7");
    let pages_id = doc.new_object_id();
    let f_reg = doc.add_object(dictionary! { "Type" => "Font", "Subtype" => "Type1", "BaseFont" => "Helvetica", "Encoding" => "WinAnsiEncoding" });
    let f_bold = doc.add_object(dictionary! { "Type" => "Font", "Subtype" => "Type1", "BaseFont" => "Helvetica-Bold", "Encoding" => "WinAnsiEncoding" });
    let f_it = doc.add_object(dictionary! { "Type" => "Font", "Subtype" => "Type1", "BaseFont" => "Helvetica-Oblique", "Encoding" => "WinAnsiEncoding" });
    // A small photo-like picture: sky, sun and hills.
    let (pw, ph) = (480u32, 270u32);
    let mut px = Vec::with_capacity((pw * ph * 4) as usize);
    for y in 0..ph {
        for x in 0..pw {
            let (fx, fy) = (x as f64 / pw as f64, y as f64 / ph as f64);
            let hill = 0.62 + 0.08 * (fx * 7.0).sin() + 0.04 * (fx * 17.0).cos();
            let sun = ((fx - 0.72).powi(2) + (fy - 0.3).powi(2)).sqrt() < 0.09;
            let (r, g, b) = if sun {
                (250.0, 214.0, 90.0)
            } else if fy > hill {
                (60.0 + 40.0 * fy, 130.0 - 30.0 * fy, 60.0)
            } else {
                (90.0 + 120.0 * fy, 150.0 + 70.0 * fy, 230.0 - 40.0 * fy)
            };
            px.extend_from_slice(&[r as u8, g as u8, b as u8, 255]);
        }
    }
    let jpg = sit_image::encode_jpeg(&sit_image::Rgba::new(pw, ph, px).expect("sample size"), 88, false, [255, 255, 255]).expect("sample jpeg");
    let photo = doc.add_object(Stream::new(dictionary! { "Type" => "XObject", "Subtype" => "Image", "Width" => pw as i64, "Height" => ph as i64, "ColorSpace" => "DeviceRGB", "BitsPerComponent" => 8, "Filter" => "DCTDecode" }, jpg));
    let shading = doc.add_object(dictionary! {
        "ShadingType" => 2, "ColorSpace" => "DeviceRGB", "Coords" => reals(&[72.0, 0.0, 540.0, 0.0]),
        "Function" => dictionary! { "FunctionType" => 2, "Domain" => reals(&[0.0, 1.0]), "C0" => reals(&[0.13, 0.55, 0.33]), "C1" => reals(&[0.95, 0.75, 0.2]), "N" => 1 },
        "Extend" => vec![true.into(), true.into()],
    });

    let body = 11.0;
    let lh = 15.0;
    let mut kids: Vec<Object> = vec![];
    let page_texts: [Vec<(&str, &str)>; 2] = [
        vec![
            ("p", "Spring is here, and the Riverside Community Garden opens for the season on Saturday. This issue covers what changed over the winter, how to book a bed, and a few tips for growing tomatoes in our clay soil."),
            ("h", "What changed this winter"),
            ("p", "Volunteers rebuilt the north fence, added a second water tap near the shed, and laid wood chips on every path. The tool library now has twelve spades, six forks and two wheelbarrows, all marked with green paint."),
            ("li", "New raised beds for members who use wheelchairs"),
            ("li", "A shared compost bay, emptied every other Sunday"),
            ("li", "Rain barrels at both ends of the garden"),
            ("h", "How to book a bed"),
            ("ol", "Fill in the membership form at the shed or online."),
            ("ol", "Pay the season fee of $25, or ask about a fee waiver."),
            ("ol", "Choose a bed on the map at the gate on opening day."),
        ],
        vec![
            ("h", "Growing tomatoes in clay"),
            ("p", "Clay holds water well but warms slowly. Dig in a bucket of compost for each plant, set stakes before planting, and water deeply twice a week rather than a little every day. Mulch keeps the soil from cracking in July."),
            ("chart", ""),
            ("p", "Last year members harvested more than 400 kilograms of vegetables. Tomatoes and beans led again; squash had its best year since the garden opened."),
            ("h", "Dates for your calendar"),
            ("p", "Opening day is Saturday at 10 a.m. Seed swap mornings follow on the first Sunday of each month until July. This newsletter is a made-up sample from StayInTab."),
        ],
    ];
    for (p, items) in page_texts.iter().enumerate() {
        let mut c = String::new();
        let mut y;
        if p == 0 {
            c += "0.76 0.09 0.36 rg 54 690 504 72 re f\n";
            c += "BT /FB 26 Tf 1 g 72 718 Td (Riverside Garden News) Tj ET\n";
            c += "BT /FI 12 Tf 1 g 72 700 Td (Spring issue \\225 Neighbours growing food together) Tj ET\n";
            y = 662.0;
        } else {
            y = 740.0;
        }
        let mut n_ol = 0;
        for (kind, text) in items {
            match *kind {
                "h" => {
                    y -= 10.0;
                    c += &format!("BT /FB 15 Tf 0.1 0.3 0.6 rg 72 {} Td {} Tj ET\n", f6(y), pdf_string(&encode_winansi(text).0));
                    y -= 22.0;
                }
                "p" => {
                    for line in wrap_words(text, 468.0, body, false) {
                        c += &format!("BT /F {} Tf 0.13 g 72 {} Td {} Tj ET\n", body, f6(y), pdf_string(&line));
                        y -= lh;
                    }
                    y -= 8.0;
                }
                "li" | "ol" => {
                    let marker = if *kind == "li" { "\u{2022}".to_string() } else { n_ol += 1; format!("{}.", n_ol) };
                    c += &format!("BT /F {} Tf 0.13 g 84 {} Td {} Tj ET\n", body, f6(y), pdf_string(&encode_winansi(&marker).0));
                    for (k, line) in wrap_words(text, 440.0, body, false).into_iter().enumerate() {
                        c += &format!("BT /F {} Tf 0.13 g 100 {} Td {} Tj ET\n", body, f6(y - k as f64 * lh), pdf_string(&line));
                        if k > 0 {
                            y -= lh;
                        }
                    }
                    y -= lh + 2.0;
                }
                "chart" => {
                    // A bar chart in colour and a gradient band.
                    let bars = [("Tomatoes", 0.85, "0.84 0.22 0.18"), ("Beans", 0.62, "0.18 0.55 0.24"), ("Squash", 0.48, "0.95 0.62 0.12"), ("Greens", 0.35, "0.2 0.45 0.8")];
                    c += &format!("BT /FB 11 Tf 0.13 g 72 {} Td (Harvest by crop, 2026) Tj ET\n", f6(y));
                    y -= 18.0;
                    for (name, v, col) in bars {
                        c += &format!("BT /F 10 Tf 0.13 g 72 {} Td {} Tj ET\n", f6(y - 9.0), pdf_string(name.as_bytes()));
                        c += &format!("{} rg 140 {} {} 12 re f\n", col, f6(y - 11.0), f6(v * 380.0));
                        y -= 18.0;
                    }
                    y -= 6.0;
                    c += &format!("q 72 {} 468 10 re W n /SitGrad sh Q\n", f6(y - 10.0));
                    y -= 24.0;
                }
                _ => {}
            }
        }
        if p == 0 {
            // The photo with a caption.
            let (w, h) = (300.0, 168.75);
            y -= h;
            c += &format!("q {} 0 0 {} 156 {} cm /Photo Do Q\n", f6(w), f6(h), f6(y));
            y -= 16.0;
            c += &format!("BT /FI 10 Tf 0.35 g 156 {} Td (The garden on a spring evening.) Tj ET\n", f6(y));
        }
        c += &format!("BT /F 9 Tf 0.4 g 300 40 Td ({}) Tj ET\n", p + 1);
        let content = doc.add_object(Stream::new(dictionary! {}, c.into_bytes()));
        let page = doc.add_object(dictionary! {
            "Type" => "Page", "Parent" => pages_id,
            "MediaBox" => vec![0.into(), 0.into(), 612.into(), 792.into()],
            "Resources" => dictionary! {
                "Font" => dictionary! { "F" => f_reg, "FB" => f_bold, "FI" => f_it },
                "XObject" => dictionary! { "Photo" => photo },
                "Shading" => dictionary! { "SitGrad" => shading },
            },
            "Contents" => content,
        });
        kids.push(page.into());
    }
    doc.objects.insert(pages_id, Object::Dictionary(dictionary! { "Type" => "Pages", "Kids" => kids, "Count" => 2 }));
    let catalog = doc.add_object(dictionary! { "Type" => "Catalog", "Pages" => pages_id });
    doc.trailer.set("Root", catalog);
    doc.compress();
    let mut buf = vec![];
    doc.save_to(&mut buf).expect("write sample");
    buf
}

// ---------- wasm exports ----------

#[wasm_bindgen]
pub fn crop(bytes: &[u8], opts_json: &str) -> Result<Vec<u8>, JsError> {
    let o: CropOpts = serde_json::from_str(opts_json).map_err(|e| JsError::new(&e.to_string()))?;
    crop_pdf(bytes, &o).map(|r| r.0).map_err(js)
}

#[wasm_bindgen]
pub fn resize(bytes: &[u8], opts_json: &str) -> Result<Vec<u8>, JsError> {
    let o: ResizeOpts = serde_json::from_str(opts_json).map_err(|e| JsError::new(&e.to_string()))?;
    resize_pdf(bytes, &o).map(|r| r.0).map_err(js)
}

#[wasm_bindgen]
pub fn grayscale(bytes: &[u8]) -> Result<Vec<u8>, JsError> {
    let (out, rep) = grayscale_pdf(bytes).map_err(js)?;
    LAST_GRAY.with(|r| *r.borrow_mut() = rep);
    Ok(out)
}

#[wasm_bindgen]
pub fn gray_report() -> String {
    LAST_GRAY.with(|r| serde_json::to_string(&*r.borrow()).unwrap_or_default())
}

#[wasm_bindgen]
pub fn to_docx(pages_json: &str, blob: &[u8], lens: &[u32], pics_json: &str, opts_json: &str) -> Result<Vec<u8>, JsError> {
    let (out, rep) = docx_from(pages_json, blob, lens, pics_json, opts_json).map_err(js)?;
    LAST_DOCX.with(|r| *r.borrow_mut() = serde_json::to_string(&rep).unwrap_or_default());
    Ok(out)
}

#[wasm_bindgen]
pub fn docx_report() -> String {
    LAST_DOCX.with(|r| r.borrow().clone())
}

#[wasm_bindgen]
pub fn sample_article_pdf() -> Vec<u8> {
    sample_article()
}

/// The size of each page as displayed, in points: [[w, h], …].
#[wasm_bindgen]
pub fn page_sizes(bytes: &[u8]) -> String {
    match load(bytes, "The file") {
        Ok(doc) => {
            let v: Vec<Value> = doc.get_pages().values().map(|id| display_frame(&doc, *id).map(|(w, h, _)| json!([w, h])).unwrap_or(json!([612, 792]))).collect();
            json!({ "ok": true, "sizes": v }).to_string()
        }
        Err(e) => json!({ "ok": false, "error": e }).to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn all_ops(bytes: &[u8]) -> Vec<String> {
        let doc = Document::load_mem(bytes).unwrap();
        let mut ops = vec![];
        for (_, o) in doc.objects.iter() {
            if let Ok(st) = o.as_stream() {
                if st.dict.get(b"Subtype").ok().and_then(|o| o.as_name().ok()) == Some(b"Image") {
                    continue;
                }
                let c = st.decompressed_content().unwrap_or_else(|_| st.content.clone());
                if let Ok(content) = Content::decode(&c) {
                    for op in content.operations {
                        ops.push(op.operator);
                    }
                }
            }
        }
        ops
    }

    #[test]
    fn crop_sets_the_visible_area() {
        let pdf = sample_article();
        let o = CropOpts { boxes: vec![CropRect { page: 1, x0: 0.1, y0: 0.05, x1: 0.9, y1: 0.5 }], media: false };
        let (out, n) = crop_pdf(&pdf, &o).unwrap();
        assert_eq!(n, 1);
        let d = Document::load_mem(&out).unwrap();
        let p1 = d.get_pages()[&1];
        let cb = rect_from(&d, d.get_dictionary(p1).unwrap().get(b"CropBox").ok()).unwrap();
        assert!((cb[0] - 61.2).abs() < 0.01 && (cb[2] - 550.8).abs() < 0.01 && (cb[1] - 396.0).abs() < 0.01 && (cb[3] - 752.4).abs() < 0.01, "{:?}", cb);
        // Rotated page: the box follows the page as displayed.
        let mut d2 = Document::load_mem(&pdf).unwrap();
        let p = d2.get_pages()[&1];
        d2.get_dictionary_mut(p).unwrap().set("Rotate", 90);
        let mut b2 = vec![];
        d2.save_to(&mut b2).unwrap();
        let (out2, _) = crop_pdf(&b2, &CropOpts { boxes: vec![CropRect { page: 1, x0: 0.0, y0: 0.0, x1: 0.5, y1: 1.0 }], media: true }).unwrap();
        let d3 = Document::load_mem(&out2).unwrap();
        let mb = rect_from(&d3, d3.get_dictionary(d3.get_pages()[&1]).unwrap().get(b"MediaBox").ok()).unwrap();
        // Turned a quarter clockwise, the page shows 792 wide × 612 high, and its bottom edge is on the
        // left: the left half shown is the bottom half of the page (y 0..396).
        assert!((mb[0] - 0.0).abs() < 0.01 && (mb[2] - 612.0).abs() < 0.01 && (mb[1] - 0.0).abs() < 0.01 && (mb[3] - 396.0).abs() < 0.01, "{:?}", mb);
    }

    /// Review findings: a CropBox inherited from the page tree must not cut off the resized page,
    /// and a MediaBox given as a reference must be read, not taken as US Letter.
    #[test]
    fn inherited_and_referenced_boxes() {
        let pdf = sample_article();
        let mut d = Document::load_mem(&pdf).unwrap();
        let root_pages = d.catalog().unwrap().get(b"Pages").unwrap().as_reference().unwrap();
        d.get_dictionary_mut(root_pages).unwrap().set("CropBox", reals(&[0.0, 0.0, 612.0, 792.0]));
        let mut b = vec![];
        d.save_to(&mut b).unwrap();
        let (out, _) = resize_pdf(&b, &ResizeOpts::default()).unwrap();
        let r = Document::load_mem(&out).unwrap();
        let p = r.get_dictionary(r.get_pages()[&1]).unwrap();
        let cb = rect_from(&r, p.get(b"CropBox").ok()).unwrap();
        assert!((cb[3] - 841.89).abs() < 0.01, "the page's own CropBox covers the new A4 page: {:?}", cb);

        // An A4 page whose MediaBox is a reference.
        let mut d = Document::load_mem(&pdf).unwrap();
        let pid = d.get_pages()[&1];
        let boxid = d.add_object(reals(&[0.0, 0.0, 595.0, 842.0]));
        let pd = d.get_dictionary_mut(pid).unwrap();
        pd.remove(b"CropBox");
        pd.set("MediaBox", Object::Reference(boxid));
        let mut b = vec![];
        d.save_to(&mut b).unwrap();
        let (out, _) = crop_pdf(&b, &CropOpts { boxes: vec![CropRect { page: 1, x0: 0.0, y0: 0.0, x1: 0.5, y1: 0.5 }], media: false }).unwrap();
        let r = Document::load_mem(&out).unwrap();
        let cb = rect_from(&r, r.get_dictionary(r.get_pages()[&1]).unwrap().get(b"CropBox").ok()).unwrap();
        assert!((cb[2] - 297.5).abs() < 0.01 && (cb[1] - 421.0).abs() < 0.01, "half of the real A4 page, not of Letter: {:?}", cb);
    }

    #[test]
    fn resize_wraps_each_page() {
        let pdf = sample_article();
        let (out, n) = resize_pdf(&pdf, &ResizeOpts { margin: 18.0, ..Default::default() }).unwrap();
        assert_eq!(n, 2);
        let d = Document::load_mem(&out).unwrap();
        let p = d.get_dictionary(d.get_pages()[&1]).unwrap();
        let mb = rect_from(&d, p.get(b"MediaBox").ok()).unwrap();
        assert!((mb[2] - 595.28).abs() < 0.01 && (mb[3] - 841.89).abs() < 0.01);
        let c = d.get_page_content(d.get_pages()[&1]);
        let s = String::from_utf8_lossy(&c);
        // Letter scaled into A4 less margins: min(559.28/612, 805.89/792) = 0.91386.
        assert!(s.starts_with("q 0.91386 0 0 0.91386 18 59.05794 cm /SitPage Do"), "{}", s);
        // Landscape forced.
        let (out2, _) = resize_pdf(&pdf, &ResizeOpts { orientation: "landscape".into(), pages: "2".into(), ..Default::default() }).unwrap();
        let d2 = Document::load_mem(&out2).unwrap();
        let mb2 = rect_from(&d2, d2.get_dictionary(d2.get_pages()[&2]).unwrap().get(b"MediaBox").ok()).unwrap();
        assert!((mb2[2] - 841.89).abs() < 0.01);
        let mb1 = rect_from(&d2, d2.get_dictionary(d2.get_pages()[&1]).unwrap().get(b"MediaBox").ok()).unwrap();
        assert!((mb1[2] - 612.0).abs() < 0.01, "page 1 untouched");
    }

    #[test]
    fn grayscale_converts_everything_in_the_sample() {
        let pdf = sample_article();
        let (out, rep) = grayscale_pdf(&pdf).unwrap();
        assert!(rep.pages_left.is_empty(), "{:?}", rep);
        assert_eq!(rep.images, 1);
        assert_eq!(rep.gradients, 1);
        assert!(rep.colours >= 8, "{:?}", rep);
        let ops = all_ops(&out);
        for bad in ["rg", "RG", "k", "K", "sc", "scn", "SC", "SCN"] {
            assert!(!ops.iter().any(|o| o == bad), "{} left", bad);
        }
        let d = Document::load_mem(&out).unwrap();
        for (_, o) in d.objects.iter() {
            if let Ok(st) = o.as_stream() {
                if st.dict.get(b"Subtype").ok().and_then(|o| o.as_name().ok()) == Some(b"Image") {
                    assert_eq!(st.dict.get(b"ColorSpace").unwrap().as_name().unwrap(), b"DeviceGray");
                }
            }
            let dd = match o { Object::Dictionary(d) => Some(d), Object::Stream(s) => Some(&s.dict), _ => None };
            if let Some(dd) = dd {
                if dd.has(b"ShadingType") {
                    assert_eq!(dd.get(b"ColorSpace").unwrap().as_name().unwrap(), b"DeviceGray");
                }
            }
        }
        // The text is still text.
        assert!(String::from_utf8_lossy(&d.get_page_content(d.get_pages()[&1])).contains("Riverside Garden News"));
    }

    #[test]
    fn colour_spaces_by_name_indexed_and_spot() {
        let doc = Document::with_version("1.7");
        let mut named = Dictionary::new();
        named.set("CS0", Object::Array(vec![Object::Name(b"Indexed".to_vec()), Object::Name(b"DeviceRGB".to_vec()), Object::Integer(1), Object::String(vec![255, 0, 0, 0, 0, 255], StringFormat::Hexadecimal)]));
        named.set("Spot", Object::Array(vec![Object::Name(b"Separation".to_vec()), Object::Name(b"Pantone".to_vec()), Object::Name(b"DeviceCMYK".to_vec()), Object::Dictionary(dictionary! { "FunctionType" => 2, "Domain" => reals(&[0.0, 1.0]), "C0" => reals(&[0.0, 0.0, 0.0, 0.0]), "C1" => reals(&[0.0, 0.0, 0.0, 0.5]), "N" => 1 })]));
        let mut res = Dictionary::new();
        res.set("ColorSpace", Object::Dictionary(named));
        let mut g = Gray { seen: HashSet::new(), rep: GrayReport::default(), left_here: false };
        let out = g.content(b"/CS0 cs 1 sc 0 0 m 1 1 l f /Spot CS 1 SCN 0 0 m S", &res, &doc).unwrap();
        let s = String::from_utf8_lossy(&out);
        // Index 1 is blue: luma 0.114. Full tint of 50% black: 0.5.
        assert!(s.contains("0.114 g") && s.contains("0.5 G"), "{}", s);
        assert!(!g.left_here);
        assert_eq!(gray_da(b"/Helv 10 Tf 0 0 1 rg").unwrap(), b"/Helv 10 Tf 0.114 g");
    }
}
