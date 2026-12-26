//! Annotations, blank pages and document information.
//!
//! Highlight, underline, strikeout, sticky notes and links are added as real PDF annotations, so
//! other readers show them as such and can edit or remove them. Each gets its own appearance
//! stream, so it looks the same in every reader (some do not draw annotations without one).
//! Positions arrive as fractions of the page as displayed (origin top-left), like Edit's marks,
//! and are turned into the page's own coordinates here, rotation included.

use super::*;
use lopdf::StringFormat;

#[derive(serde::Deserialize, Debug, Clone, Default)]
#[serde(default)]
pub struct AnnotItem {
    /// Page number, from 1.
    pub page: u32,
    /// "highlight", "underline", "strike", "note" or "link".
    pub kind: String,
    /// Areas as [x0, y0, x1, y1], fractions of the page as displayed. For text markup, one per
    /// line of text; for a note, its spot (only x0, y0 are used); for a link, the area to click.
    pub rects: Vec<[f64; 4]>,
    /// "#rrggbb".
    pub color: String,
    /// A note's text, or a markup's comment.
    pub contents: String,
    /// A link to a web address (http, https or mailto only)…
    pub url: String,
    /// …or to a page of this document (from 1).
    pub dest_page: u32,
}

fn num(x: f64) -> Object {
    Object::Real((x * 1000.0).round() / 1000.0)
}

fn text_string(s: &str) -> Object {
    // Plain ASCII as a literal string; anything else as UTF-16BE with a byte order mark.
    if s.is_ascii() {
        Object::String(s.as_bytes().to_vec(), StringFormat::Literal)
    } else {
        let mut b = vec![0xFE, 0xFF];
        for u in s.encode_utf16() {
            b.extend_from_slice(&u.to_be_bytes());
        }
        Object::String(b, StringFormat::Hexadecimal)
    }
}

/// A display-space point (fractions, origin top-left) in the page's own coordinates.
fn to_page(pw: f64, ph: f64, m: &[f64; 6], fx: f64, fy: f64) -> (f64, f64) {
    let (dx, dy) = (fx * pw, ph - fy * ph);
    (m[0] * dx + m[2] * dy + m[4], m[1] * dx + m[3] * dy + m[5])
}

/// A rectangle of the displayed page as its four corners in page space, in the order PDF
/// QuadPoints use: upper left, upper right, lower left, lower right (as displayed).
fn quad(pw: f64, ph: f64, m: &[f64; 6], r: &[f64; 4]) -> [(f64, f64); 4] {
    let (x0, y0, x1, y1) = (r[0].min(r[2]), r[1].min(r[3]), r[0].max(r[2]), r[1].max(r[3]));
    [to_page(pw, ph, m, x0, y0), to_page(pw, ph, m, x1, y0), to_page(pw, ph, m, x0, y1), to_page(pw, ph, m, x1, y1)]
}

fn bbox(points: &[(f64, f64)]) -> [f64; 4] {
    let mut b = [f64::MAX, f64::MAX, f64::MIN, f64::MIN];
    for p in points {
        b[0] = b[0].min(p.0);
        b[1] = b[1].min(p.1);
        b[2] = b[2].max(p.0);
        b[3] = b[3].max(p.1);
    }
    b
}

/// An appearance: a Form XObject drawn in page space over `bb`.
fn appearance(doc: &mut Document, bb: [f64; 4], content: String, resources: Dictionary) -> ObjectId {
    let d = dictionary! {
        "Type" => "XObject", "Subtype" => "Form", "FormType" => 1,
        "BBox" => vec![num(bb[0]), num(bb[1]), num(bb[2]), num(bb[3])],
        "Resources" => resources,
    };
    doc.add_object(Stream::new(d, content.into_bytes()))
}

fn pt(p: (f64, f64)) -> String {
    format!("{:.3} {:.3}", p.0, p.1)
}

pub fn annotate_pdf(bytes: &[u8], items: &[AnnotItem]) -> Result<Vec<u8>, String> {
    if items.is_empty() {
        return Err("Nothing to add.".into());
    }
    let mut doc = load(bytes, "The file")?;
    let pages = doc.get_pages();
    for it in items {
        let pid = *pages.get(&it.page).ok_or(format!("Page {} does not exist.", it.page))?;
        let (pw, ph, m) = display_frame(&doc, pid)?;
        if it.rects.is_empty() {
            return Err(format!("A {} needs a place on the page.", it.kind));
        }
        let (r, g, b) = hex_rgb(if it.color.is_empty() { "#ffd400" } else { &it.color });
        let mut a = dictionary! { "Type" => "Annot", "P" => pid, "F" => 4, "C" => vec![num(r), num(g), num(b)] };
        if !it.contents.is_empty() {
            a.set("Contents", text_string(&it.contents));
        }
        let ap: ObjectId;
        let rect: [f64; 4];
        match it.kind.as_str() {
            "highlight" | "underline" | "strike" => {
                let quads: Vec<[(f64, f64); 4]> = it.rects.iter().map(|q| quad(pw, ph, &m, q)).collect();
                let all: Vec<(f64, f64)> = quads.iter().flatten().copied().collect();
                rect = bbox(&all);
                a.set("Subtype", match it.kind.as_str() { "highlight" => "Highlight", "underline" => "Underline", _ => "StrikeOut" });
                a.set("QuadPoints", quads.iter().flat_map(|q| q.iter().flat_map(|p| [num(p.0), num(p.1)])).collect::<Vec<_>>());
                let mut s = String::new();
                let mut res = Dictionary::new();
                if it.kind == "highlight" {
                    // Multiply, so the text under it stays readable, like a highlighter pen.
                    res.set("ExtGState", dictionary! { "SitHl" => dictionary! { "Type" => "ExtGState", "BM" => "Multiply", "CA" => 1, "ca" => 1 } });
                    s += &format!("/SitHl gs {:.3} {:.3} {:.3} rg\n", r, g, b);
                    for q in &quads {
                        s += &format!("{} m {} l {} l {} l h f\n", pt(q[2]), pt(q[3]), pt(q[1]), pt(q[0]));
                    }
                } else {
                    s += &format!("{:.3} {:.3} {:.3} RG\n", r, g, b);
                    for q in &quads {
                        // The line's height as displayed, for the stroke width and placement.
                        let hgt = ((q[0].0 - q[2].0).powi(2) + (q[0].1 - q[2].1).powi(2)).sqrt();
                        let w = (hgt * 0.07).max(0.6);
                        let t = if it.kind == "underline" { 0.08 } else { 0.5 };
                        let lerp = |top: (f64, f64), bot: (f64, f64)| (bot.0 + (top.0 - bot.0) * t, bot.1 + (top.1 - bot.1) * t);
                        s += &format!("{:.3} w {} m {} l S\n", w, pt(lerp(q[0], q[2])), pt(lerp(q[1], q[3])));
                    }
                }
                ap = appearance(&mut doc, rect, s, res);
            }
            "note" => {
                // A small note icon at the spot, 20 points square (as displayed, kept on the page).
                let (sw, sh) = (20.0 / pw, 20.0 / ph);
                let (fx, fy) = (it.rects[0][0].clamp(0.0, (1.0 - sw).max(0.0)), it.rects[0][1].clamp(0.0, (1.0 - sh).max(0.0)));
                rect = bbox(&quad(pw, ph, &m, &[fx, fy, fx + sw, fy + sh]));
                a.set("Subtype", "Text");
                a.set("Name", "Comment");
                a.set("Open", false);
                let s = format!(
                    "{r:.3} {g:.3} {b:.3} rg 0.2 0.2 0.2 RG 0.8 w {x0:.3} {y0:.3} 18 18 re B 0.2 0.2 0.2 rg {lx:.3} {l1:.3} 12 1.4 re f {lx:.3} {l2:.3} 12 1.4 re f {lx:.3} {l3:.3} 8 1.4 re f\n",
                    x0 = rect[0] + 1.0, y0 = rect[1] + 1.0, lx = rect[0] + 4.0, l1 = rect[1] + 13.0, l2 = rect[1] + 9.0, l3 = rect[1] + 5.0
                );
                ap = appearance(&mut doc, rect, s, Dictionary::new());
            }
            "link" => {
                let q = quad(pw, ph, &m, &it.rects[0]);
                rect = bbox(&q);
                a.remove(b"C");
                a.set("Subtype", "Link");
                a.set("Border", vec![0.into(), 0.into(), 0.into()]);
                if it.dest_page > 0 {
                    let target = *pages.get(&it.dest_page).ok_or(format!("A link points to page {}, which does not exist.", it.dest_page))?;
                    a.set("Dest", vec![Object::Reference(target), "Fit".into()]);
                } else {
                    let u = it.url.trim();
                    let ok = ["http://", "https://", "mailto:"].iter().any(|p| u.to_ascii_lowercase().starts_with(p));
                    if !ok || u.len() > 2000 {
                        return Err(format!("A link must start with https://, http:// or mailto: (got “{}”).", u.chars().take(40).collect::<String>()));
                    }
                    a.set("A", dictionary! { "S" => "URI", "URI" => Object::String(u.as_bytes().to_vec(), StringFormat::Literal) });
                }
                // An empty appearance: a link is a clickable area, not a mark.
                ap = appearance(&mut doc, rect, String::new(), Dictionary::new());
            }
            k => return Err(format!("Unknown annotation: {}", k)),
        }
        a.set("Rect", vec![num(rect[0]), num(rect[1]), num(rect[2]), num(rect[3])]);
        a.set("AP", dictionary! { "N" => ap });
        let aid = doc.add_object(a);
        add_annot(&mut doc, pid, aid)?;
    }
    save(&mut doc)
}

/// Appends an annotation to a page's /Annots, whether that is missing, an array or a reference.
fn add_annot(doc: &mut Document, pid: ObjectId, aid: ObjectId) -> Result<(), String> {
    let existing = doc.get_dictionary(pid).map_err(|e| e.to_string())?.get(b"Annots").ok().cloned();
    match existing {
        Some(Object::Reference(r)) => {
            if let Ok(Object::Array(arr)) = doc.get_object_mut(r) {
                arr.push(Object::Reference(aid));
                return Ok(());
            }
            doc.get_dictionary_mut(pid).map_err(|e| e.to_string())?.set("Annots", vec![Object::Reference(aid)]);
        }
        Some(Object::Array(mut arr)) => {
            arr.push(Object::Reference(aid));
            doc.get_dictionary_mut(pid).map_err(|e| e.to_string())?.set("Annots", arr);
        }
        _ => {
            doc.get_dictionary_mut(pid).map_err(|e| e.to_string())?.set("Annots", vec![Object::Reference(aid)]);
        }
    }
    Ok(())
}

/// A PDF of `count` empty pages, `w` × `h` points.
pub fn blank_pdf_bytes(w: f64, h: f64, count: u32) -> Result<Vec<u8>, String> {
    let (w, h) = (w.clamp(36.0, 14400.0), h.clamp(36.0, 14400.0));
    let mut doc = Document::with_version("1.7");
    let pages_id = doc.new_object_id();
    let mut kids = vec![];
    for _ in 0..count.clamp(1, 100) {
        let content = doc.add_object(Stream::new(dictionary! {}, Vec::new()));
        let page = doc.add_object(dictionary! {
            "Type" => "Page", "Parent" => pages_id, "MediaBox" => vec![0.into(), 0.into(), num(w), num(h)],
            "Resources" => dictionary! {}, "Contents" => content,
        });
        kids.push(Object::Reference(page));
    }
    let n = kids.len() as i64;
    doc.objects.insert(pages_id, Object::Dictionary(dictionary! { "Type" => "Pages", "Kids" => kids, "Count" => n }));
    let catalog = doc.add_object(dictionary! { "Type" => "Catalog", "Pages" => pages_id });
    doc.trailer.set("Root", catalog);
    save(&mut doc)
}

#[derive(serde::Deserialize, Debug, Clone, Default)]
#[serde(default)]
pub struct DocInfo {
    pub title: String,
    pub author: String,
    pub subject: String,
    pub keywords: String,
    pub creator: String,
    pub producer: String,
    /// Everything: also set Creator and Producer (empty removes them), remove the creation and
    /// change dates, and remove the XMP metadata copy, which would otherwise keep the old values.
    pub all: bool,
}

/// A PDF text string as text (UTF-16 with a byte-order mark, UTF-8 with one, or PDFDocEncoding).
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

/// D:YYYYMMDDHHmmSS (the PDF date form) as YYYY-MM-DD HH:mm, or the raw text.
fn pdf_date(s: &str) -> String {
    let d = s.trim_start_matches("D:");
    if d.len() >= 8 && d[..8].bytes().all(|b| b.is_ascii_digit()) {
        let mut out = format!("{}-{}-{}", &d[..4], &d[4..6], &d[6..8]);
        if d.len() >= 12 && d[8..12].bytes().all(|b| b.is_ascii_digit()) {
            out += &format!(" {}:{}", &d[8..10], &d[10..12]);
        }
        out
    } else {
        s.to_string()
    }
}

/// The document information and whether an XMP metadata stream is present, as JSON.
pub fn doc_info_json(bytes: &[u8]) -> serde_json::Value {
    let doc = match load(bytes, "The file") {
        Ok(d) => d,
        Err(e) => return serde_json::json!({ "ok": false, "error": e }),
    };
    let d = match doc.trailer.get(b"Info") {
        Ok(Object::Reference(r)) => doc.get_dictionary(*r).cloned().unwrap_or_default(),
        Ok(Object::Dictionary(d)) => d.clone(),
        _ => Dictionary::new(),
    };
    let get = |k: &str| match d.get(k.as_bytes()) {
        Ok(Object::String(b, _)) => text_of(b),
        Ok(Object::Reference(r)) => match doc.get_object(*r) {
            Ok(Object::String(b, _)) => text_of(b),
            _ => String::new(),
        },
        _ => String::new(),
    };
    let xmp = doc.catalog().ok().is_some_and(|c| c.get(b"Metadata").is_ok());
    serde_json::json!({
        "ok": true,
        "title": get("Title"), "author": get("Author"), "subject": get("Subject"), "keywords": get("Keywords"),
        "creator": get("Creator"), "producer": get("Producer"),
        "created": pdf_date(&get("CreationDate")), "modified": pdf_date(&get("ModDate")),
        "xmp": xmp,
    })
}

/// Sets the document information (title, author, subject, keywords); empty values are removed.
/// With `all`, Creator and Producer too, the dates are removed, and so is the XMP copy.
pub fn set_info_pdf(bytes: &[u8], info: &DocInfo) -> Result<Vec<u8>, String> {
    let mut doc = load(bytes, "The file")?;
    let mut d = match doc.trailer.get(b"Info") {
        Ok(Object::Reference(r)) => doc.get_dictionary(*r).cloned().unwrap_or_default(),
        Ok(Object::Dictionary(d)) => d.clone(),
        _ => Dictionary::new(),
    };
    if info.all {
        for (k, v) in [("Creator", &info.creator), ("Producer", &info.producer)] {
            let v = v.trim();
            if v.is_empty() { d.remove(k.as_bytes()); } else { d.set(k, text_string(&v.chars().take(500).collect::<String>())); }
        }
        d.remove(b"CreationDate");
        d.remove(b"ModDate");
        let root = doc.trailer.get(b"Root").and_then(|r| r.as_reference()).map_err(|_| "The PDF has no catalog.".to_string())?;
        if let Ok(cat) = doc.get_dictionary_mut(root) {
            cat.remove(b"Metadata");
        }
    }
    for (k, v) in [("Title", &info.title), ("Author", &info.author), ("Subject", &info.subject), ("Keywords", &info.keywords)] {
        let v = v.trim();
        if v.is_empty() {
            d.remove(k.as_bytes());
        } else {
            d.set(k, text_string(&v.chars().take(500).collect::<String>()));
        }
    }
    let id = doc.add_object(d);
    doc.trailer.set("Info", id);
    // Drop what nothing points to any more (the old information dictionary, the XMP stream), so
    // replaced or removed values are gone from the file, not only unlinked.
    doc.prune_objects();
    save(&mut doc)
}

// ---------- wasm ----------

#[wasm_bindgen]
pub fn annotate(bytes: &[u8], items_json: &str) -> Result<Vec<u8>, JsError> {
    let items: Vec<AnnotItem> = serde_json::from_str(items_json).map_err(|e| JsError::new(&e.to_string()))?;
    annotate_pdf(bytes, &items).map_err(js)
}

#[wasm_bindgen]
pub fn blank_pdf(width: f64, height: f64, count: u32) -> Result<Vec<u8>, JsError> {
    blank_pdf_bytes(width, height, count).map_err(js)
}

#[wasm_bindgen]
pub fn doc_info(bytes: &[u8]) -> String {
    doc_info_json(bytes).to_string()
}

#[wasm_bindgen]
pub fn set_info(bytes: &[u8], info_json: &str) -> Result<Vec<u8>, JsError> {
    let info: DocInfo = serde_json::from_str(info_json).map_err(|e| JsError::new(&e.to_string()))?;
    set_info_pdf(bytes, &info).map_err(js)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn annots(bytes: &[u8], page: u32) -> Vec<Dictionary> {
        let d = Document::load_mem(bytes).unwrap();
        let pid = d.get_pages()[&page];
        let pg = d.get_dictionary(pid).unwrap();
        let arr = match pg.get(b"Annots") {
            Ok(Object::Array(a)) => a.clone(),
            Ok(Object::Reference(r)) => d.get_object(*r).unwrap().as_array().unwrap().clone(),
            _ => vec![],
        };
        arr.iter().map(|o| d.get_dictionary(o.as_reference().unwrap()).unwrap().clone()).collect()
    }

    #[test]
    fn markup_notes_and_links_are_real_annotations() {
        let pdf = sample("Test", 2);
        let items = vec![
            AnnotItem { page: 1, kind: "highlight".into(), rects: vec![[0.1, 0.1, 0.5, 0.13], [0.1, 0.14, 0.3, 0.17]], ..Default::default() },
            AnnotItem { page: 1, kind: "underline".into(), rects: vec![[0.1, 0.2, 0.5, 0.23]], color: "#1f6feb".into(), ..Default::default() },
            AnnotItem { page: 1, kind: "strike".into(), rects: vec![[0.1, 0.3, 0.5, 0.33]], color: "#c00000".into(), ..Default::default() },
            AnnotItem { page: 2, kind: "note".into(), rects: vec![[0.5, 0.5, 0.5, 0.5]], contents: "Check this – é".into(), ..Default::default() },
            AnnotItem { page: 2, kind: "link".into(), rects: vec![[0.1, 0.8, 0.4, 0.83]], url: "https://example.com/a".into(), ..Default::default() },
            AnnotItem { page: 2, kind: "link".into(), rects: vec![[0.1, 0.9, 0.4, 0.93]], dest_page: 1, ..Default::default() },
        ];
        let out = annotate_pdf(&pdf, &items).unwrap();
        let a1 = annots(&out, 1);
        let kinds: Vec<String> = a1.iter().map(|a| String::from_utf8_lossy(a.get(b"Subtype").unwrap().as_name().unwrap()).into_owned()).collect();
        assert_eq!(kinds, vec!["Highlight", "Underline", "StrikeOut"]);
        assert_eq!(a1[0].get(b"QuadPoints").unwrap().as_array().unwrap().len(), 16, "two lines, 8 numbers each");
        assert!(a1.iter().all(|a| a.get(b"AP").is_ok()), "every annotation has its own appearance");
        let a2 = annots(&out, 2);
        assert_eq!(a2[0].get(b"Subtype").unwrap().as_name().unwrap(), b"Text");
        assert!(a2[1].get(b"A").is_ok());
        assert!(a2[2].get(b"Dest").is_ok());
        // Letter: the highlight's first line runs from x 61.2 to 306 (0.1 to 0.5 of 612).
        let q = a1[0].get(b"QuadPoints").unwrap().as_array().unwrap();
        let x0 = q[0].as_float().unwrap();
        let x1 = q[2].as_float().unwrap();
        assert!((x0 - 61.2).abs() < 0.1 && (x1 - 306.0).abs() < 0.1, "{x0} {x1}");
    }

    #[test]
    fn rotated_pages_map_to_the_page_as_shown() {
        let mut d = Document::load_mem(&sample("Rot", 1)).unwrap();
        let pid = d.get_pages()[&1];
        d.get_dictionary_mut(pid).unwrap().set("Rotate", 90);
        let mut b = vec![];
        d.save_to(&mut b).unwrap();
        // The top-left corner as shown, on a page turned 90° right, is the page's bottom-left.
        let out = annotate_pdf(&b, &[AnnotItem { page: 1, kind: "note".into(), rects: vec![[0.0, 0.0, 0.0, 0.0]], ..Default::default() }]).unwrap();
        let a = &annots(&out, 1)[0];
        let r = a.get(b"Rect").unwrap().as_array().unwrap();
        let v: Vec<f32> = r.iter().map(|o| o.as_float().unwrap()).collect();
        assert!(v[0].abs() < 0.5 && v[1].abs() < 0.5 && (v[2] - 20.0).abs() < 0.5 && (v[3] - 20.0).abs() < 0.5, "{:?}", v);
    }

    #[test]
    fn annotations_survive_compress_and_password() {
        let pdf = sample("C", 1);
        let items = vec![AnnotItem { page: 1, kind: "highlight".into(), rects: vec![[0.1, 0.1, 0.5, 0.13]], ..Default::default() }];
        let out = annotate_pdf(&pdf, &items).unwrap();
        let (small, _) = compress_pdf(&out, &CompressOpts { max_px: 600, quality: 30, ..Default::default() }).unwrap();
        assert_eq!(annots(&small, 1).len(), 1);
        let opts = ProtectOpts { password: "pw".into(), owner_password: String::new(), allow_print: true, allow_copy: true, allow_edit: false };
        let locked = protect_pdf(&small, &opts, &[7u8; 48]).unwrap();
        let open = unlock_pdf(&locked, "pw").unwrap();
        assert_eq!(annots(&open, 1).len(), 1);
    }

    #[test]
    fn unsafe_links_are_refused() {
        let pdf = sample("L", 1);
        let js = AnnotItem { page: 1, kind: "link".into(), rects: vec![[0.1, 0.1, 0.2, 0.2]], url: "javascript:alert(1)".into(), ..Default::default() };
        assert!(annotate_pdf(&pdf, &[js]).is_err());
        assert!(annotate_pdf(&pdf, &[]).is_err());
    }

    #[test]
    fn blank_pages_and_info() {
        let b = blank_pdf_bytes(595.0, 842.0, 2).unwrap();
        let d = Document::load_mem(&b).unwrap();
        assert_eq!(d.get_pages().len(), 2);
        let out = set_info_pdf(&b, &DocInfo { title: "Application – Jordan".into(), author: "Jordan Lee".into(), ..Default::default() }).unwrap();
        let d = Document::load_mem(&out).unwrap();
        let info = d.get_dictionary(d.trailer.get(b"Info").unwrap().as_reference().unwrap()).unwrap();
        assert!(info.get(b"Title").is_ok() && info.get(b"Author").is_ok() && info.get(b"Subject").is_err());
    }

    #[test]
    fn drawing_kinds() {
        let pdf = sample("D", 1);
        let items = vec![
            EditItem { page: 1, kind: "line".into(), points: vec![[0.1, 0.1], [0.5, 0.1]], color: "#c00000".into(), ..Default::default() },
            EditItem { page: 1, kind: "arrow".into(), points: vec![[0.1, 0.2], [0.5, 0.3]], stroke: 3.0, ..Default::default() },
            EditItem { page: 1, kind: "ellipse".into(), x: 0.2, y: 0.4, w: 0.3, h: 0.1, ..Default::default() },
            EditItem { page: 1, kind: "ink".into(), points: vec![[0.1, 0.6], [0.15, 0.62], [0.2, 0.6], [0.25, 0.65]], ..Default::default() },
        ];
        let (out, _) = edit_pdf(&pdf, &items).unwrap();
        let d = Document::load_mem(&out).unwrap();
        let c = String::from_utf8_lossy(&d.get_page_content(d.get_pages()[&1])).into_owned();
        assert!(c.matches(" c ").count() >= 4, "ellipse curves");
        assert!(c.contains(" l h f"), "arrow head");
        assert!(edit_pdf(&pdf, &[EditItem { page: 1, kind: "line".into(), points: vec![[0.1, 0.1]], ..Default::default() }]).is_err());
    }

    #[test]
    fn info_is_read_edited_and_cleared() {
        let pdf = blank_pdf_bytes(612.0, 792.0, 1).unwrap();
        let set = set_info_pdf(&pdf, &DocInfo { title: "Report Zoë".into(), author: "Sam Example".into(), creator: "Writer".into(), ..Default::default() }).unwrap();
        let r = doc_info_json(&set);
        assert_eq!(r["title"], "Report Zoë");
        assert_eq!(r["author"], "Sam Example");
        assert_eq!(r["creator"], "", "creator only changes with all");
        // Add an XMP stream and dates, then clear everything.
        let mut doc = Document::load_mem(&set).unwrap();
        let xmp = doc.add_object(lopdf::Stream::new(Dictionary::new(), b"<x:xmpmeta>Sam Example</x:xmpmeta>".to_vec()));
        let root = doc.trailer.get(b"Root").unwrap().as_reference().unwrap();
        doc.get_dictionary_mut(root).unwrap().set("Metadata", xmp);
        let info = doc.trailer.get(b"Info").unwrap().as_reference().unwrap();
        doc.get_dictionary_mut(info).unwrap().set("CreationDate", Object::String(b"D:20261226101500Z".to_vec(), StringFormat::Literal));
        let mut out = vec![];
        doc.save_to(&mut out).unwrap();
        let r = doc_info_json(&out);
        assert_eq!(r["xmp"], true);
        assert_eq!(r["created"], "2026-12-26 10:15");
        let cleared = set_info_pdf(&out, &DocInfo { all: true, ..Default::default() }).unwrap();
        let r = doc_info_json(&cleared);
        assert_eq!((r["title"].as_str(), r["author"].as_str(), r["created"].as_str(), r["xmp"].as_bool()), (Some(""), Some(""), Some(""), Some(false)), "{r}");
        // The old values are gone from the file itself, not just unlinked.
        assert!(!cleared.windows(11).any(|w| w == b"Sam Example"), "the author's name is still in the bytes");
    }

}
