//! PDF tools: merge PDFs, extract or split pages, and turn JPEG/PNG images into a PDF.
//!
//! Every operation builds a fresh document: the chosen pages are copied (with the attributes
//! they inherit from their old page tree, such as MediaBox and Resources) under a new page
//! tree, and anything no longer reachable is pruned. Bookmarks and form fields belong to the
//! old documents and are not carried over.

use lopdf::{dictionary, Dictionary, Document, Object, ObjectId, Stream};
use sit_zip::zip_store;
use serde_json::{json, Value};
use std::collections::HashSet;
use wasm_bindgen::prelude::*;

const MAX_PAGES: usize = 10_000;

mod edit;
pub use edit::*;
mod annotate;
pub use annotate::*;
mod more;
pub use more::*;
#[cfg(feature = "pages")]
mod pages;
#[cfg(feature = "pages")]
pub use pages::*;

fn load(bytes: &[u8], name: &str) -> Result<Document, String> {
    if !bytes.starts_with(b"%PDF") && !bytes.windows(5).take(1024).any(|w| w == b"%PDF-") {
        return Err(format!("{} is not a PDF file.", name));
    }
    let doc = Document::load_mem(bytes).map_err(|e| format!("{} could not be read: {}", name, e))?;
    if doc.is_encrypted() {
        return Err(format!("{} is password-protected. Open it with its password and save an unprotected copy first.", name));
    }
    if doc.get_pages().is_empty() {
        return Err(format!("{} has no pages.", name));
    }
    Ok(doc)
}

/// A page dictionary with the inheritable attributes filled in from its ancestors.
fn page_with_inherited(doc: &Document, page: ObjectId) -> Result<Dictionary, String> {
    let mut d = doc.get_dictionary(page).map_err(|e| e.to_string())?.clone();
    for key in [&b"Resources"[..], b"MediaBox", b"CropBox", b"Rotate"] {
        if d.has(key) {
            continue;
        }
        let mut parent = d.get(b"Parent").and_then(Object::as_reference).ok();
        let mut seen = HashSet::new();
        while let Some(pid) = parent {
            if !seen.insert(pid) {
                break;
            }
            let Ok(pd) = doc.get_dictionary(pid) else { break };
            if let Ok(v) = pd.get(key) {
                d.set(key, v.clone());
                break;
            }
            parent = pd.get(b"Parent").and_then(Object::as_reference).ok();
        }
    }
    if !d.has(b"MediaBox") {
        d.set("MediaBox", vec![0.into(), 0.into(), 612.into(), 792.into()]);
    }
    Ok(d)
}

/// Build one document from pages of several documents. `parts` holds each document with the
/// 1-based page numbers to take, in order (a page may repeat).
fn assemble(parts: Vec<(Document, Vec<u32>)>) -> Result<Vec<u8>, String> {
    let mut out = Document::with_version("1.7");
    let pages_id = out.new_object_id();
    let mut kids: Vec<Object> = vec![];
    for (mut doc, selection) in parts {
        doc.renumber_objects_with(out.max_id + 1);
        let page_ids = doc.get_pages();
        let mut chosen: Vec<(ObjectId, Dictionary)> = vec![];
        for n in &selection {
            let id = *page_ids.get(n).ok_or_else(|| format!("There is no page {}.", n))?;
            chosen.push((id, page_with_inherited(&doc, id)?));
        }
        out.max_id = out.max_id.max(doc.max_id);
        for (id, obj) in std::mem::take(&mut doc.objects) {
            out.objects.insert(id, obj);
        }
        let mut used = HashSet::new();
        for (id, mut dict) in chosen {
            dict.set("Parent", pages_id);
            let target = if used.insert(id) { id } else { out.new_object_id() };
            out.objects.insert(target, Object::Dictionary(dict));
            kids.push(target.into());
        }
    }
    if kids.is_empty() {
        return Err("No pages were selected.".into());
    }
    if kids.len() > MAX_PAGES {
        return Err(format!("That would make {} pages; the limit is {}.", kids.len(), MAX_PAGES));
    }
    let count = kids.len() as i64;
    out.objects.insert(pages_id, Object::Dictionary(dictionary! { "Type" => "Pages", "Kids" => kids, "Count" => count }));
    let catalog = out.add_object(dictionary! { "Type" => "Catalog", "Pages" => pages_id });
    out.trailer = dictionary! { "Root" => catalog };
    out.prune_objects();
    out.renumber_objects();
    out.compress();
    let mut buf = vec![];
    out.save_to(&mut buf).map_err(|e| e.to_string())?;
    Ok(buf)
}

fn split_blob<'a>(blob: &'a [u8], lens: &[u32]) -> Result<Vec<&'a [u8]>, String> {
    let mut out = vec![];
    let mut at = 0usize;
    for &l in lens {
        let end = at + l as usize;
        if end > blob.len() {
            return Err("file lengths do not add up".into());
        }
        out.push(&blob[at..end]);
        at = end;
    }
    Ok(out)
}

pub fn merge_files(files: &[(&str, &[u8])]) -> Result<Vec<u8>, String> {
    if files.is_empty() {
        return Err("Add at least one PDF.".into());
    }
    let mut parts = vec![];
    for (name, bytes) in files {
        let doc = load(bytes, name)?;
        let n = doc.get_pages().len() as u32;
        parts.push((doc, (1..=n).collect()));
    }
    assemble(parts)
}

/// Parse "1-3, 5, 8-" into ranges of 1-based pages. Each comma part is one range; "8-" runs
/// to the last page, and "5-3" counts down.
pub fn parse_ranges(spec: &str, pages: u32) -> Result<Vec<Vec<u32>>, String> {
    let mut out = vec![];
    for part in spec.split(',').map(str::trim).filter(|p| !p.is_empty()) {
        let num = |s: &str| -> Result<u32, String> {
            let s = s.trim();
            if s.eq_ignore_ascii_case("last") || s.eq_ignore_ascii_case("end") {
                return Ok(pages);
            }
            let v: u32 = s.parse().map_err(|_| format!("“{}” is not a page number.", s))?;
            if v == 0 || v > pages {
                return Err(format!("Page {} does not exist; the PDF has {} page{}.", v, pages, if pages == 1 { "" } else { "s" }));
            }
            Ok(v)
        };
        let range = match part.split_once('-') {
            Some((a, b)) => {
                let a = if a.trim().is_empty() { 1 } else { num(a)? };
                let b = if b.trim().is_empty() { pages } else { num(b)? };
                if a <= b { (a..=b).collect() } else { (b..=a).rev().collect() }
            }
            None => vec![num(part)?],
        };
        out.push(range);
    }
    if out.is_empty() {
        return Err("Enter the pages to keep, for example 1-3, 5.".into());
    }
    Ok(out)
}

pub fn extract_pages(bytes: &[u8], spec: &str) -> Result<Vec<u8>, String> {
    let doc = load(bytes, "The file")?;
    let n = doc.get_pages().len() as u32;
    let pages: Vec<u32> = parse_ranges(spec, n)?.into_iter().flatten().collect();
    assemble(vec![(doc, pages)])
}

/// Split into several PDFs, returned as a ZIP: one per range in `spec`, or (when `every` > 0)
/// one per `every` pages.
pub fn split_to_zip(bytes: &[u8], spec: &str, every: u32, base: &str) -> Result<(Vec<u8>, usize), String> {
    let doc = load(bytes, "The file")?;
    let n = doc.get_pages().len() as u32;
    let groups: Vec<Vec<u32>> = if every > 0 {
        (1..=n).collect::<Vec<_>>().chunks(every as usize).map(|c| c.to_vec()).collect()
    } else {
        parse_ranges(spec, n)?
    };
    if groups.len() > 500 {
        return Err("That would make more than 500 files.".into());
    }
    let base = safe_name(base);
    let mut entries = vec![];
    for g in &groups {
        let label = if g.len() == 1 { format!("p{}", g[0]) } else { format!("p{}-{}", g[0], g[g.len() - 1]) };
        let pdf = assemble(vec![(doc.clone(), g.clone())])?;
        entries.push((format!("{}-{}.pdf", base, label), pdf));
    }
    Ok((zip_store(&entries), entries.len()))
}

fn safe_name(s: &str) -> String {
    let stem = s.strip_suffix(".pdf").or_else(|| s.strip_suffix(".PDF")).unwrap_or(s);
    let clean: String = stem.chars().map(|c| if c.is_alphanumeric() || "-_.".contains(c) { c } else { '_' }).collect();
    let clean = clean.trim_matches(|c| c == '.' || c == '_').chars().take(60).collect::<String>();
    if clean.is_empty() { "document".into() } else { clean }
}

pub fn info_json(bytes: &[u8]) -> Value {
    match load(bytes, "The file") {
        Ok(doc) => {
            let pages = doc.get_pages();
            let first = pages.values().next().and_then(|id| page_with_inherited(&doc, *id).ok());
            let size = first.and_then(|d| d.get(b"MediaBox").ok().and_then(|m| m.as_array().ok().cloned())).map(|a| {
                let f: Vec<f32> = a.iter().filter_map(|o| o.as_float().ok().or_else(|| o.as_i64().ok().map(|i| i as f32))).collect();
                if f.len() == 4 { page_size_name((f[2] - f[0]).abs(), (f[3] - f[1]).abs()) } else { String::new() }
            });
            json!({ "ok": true, "pages": pages.len(), "version": doc.version, "size": size, "was_encrypted": doc.was_encrypted() })
        }
        Err(e) => json!({ "ok": false, "error": e }),
    }
}

fn page_size_name(w: f32, h: f32) -> String {
    let (a, b) = (w.min(h), w.max(h));
    let close = |x: f32, y: f32| (a - x).abs() < 3.0 && (b - y).abs() < 3.0;
    let name = if close(595.3, 841.9) { "A4" } else if close(612.0, 792.0) { "Letter" } else if close(612.0, 1008.0) { "Legal" } else if close(419.5, 595.3) { "A5" } else { "" };
    let orient = if w > h { " landscape" } else { "" };
    if name.is_empty() {
        format!("{:.0} × {:.0} mm", w / 72.0 * 25.4, h / 72.0 * 25.4)
    } else {
        format!("{}{}", name, orient)
    }
}

// ---------- images to PDF ----------

struct Img {
    w: u32,
    h: u32,
    xobject: Stream,
    smask: Option<Stream>,
    orientation: u8,
}

fn jpeg_info(b: &[u8]) -> Result<(u32, u32, u8, u8, bool), String> {
    // Returns width, height, components, EXIF orientation, Adobe (inverted CMYK) marker.
    if !b.starts_with(&[0xFF, 0xD8]) {
        return Err("not a JPEG".into());
    }
    let mut i = 2;
    let mut orientation = 1;
    let mut adobe = false;
    while i + 4 <= b.len() {
        if b[i] != 0xFF {
            i += 1;
            continue;
        }
        let marker = b[i + 1];
        if marker == 0xD8 || marker == 0x01 || (0xD0..=0xD7).contains(&marker) || marker == 0xFF {
            i += if marker == 0xFF { 1 } else { 2 };
            continue;
        }
        let len = u16::from_be_bytes([b[i + 2], b[i + 3]]) as usize;
        let seg = &b[(i + 4).min(b.len())..(i + 2 + len).min(b.len())];
        match marker {
            0xE1 if seg.starts_with(b"Exif\0\0") => orientation = exif_orientation(&seg[6..]).unwrap_or(1),
            0xEE if seg.starts_with(b"Adobe") => adobe = true,
            0xC0..=0xCF if !matches!(marker, 0xC4 | 0xC8 | 0xCC) => {
                if seg.len() < 6 {
                    return Err("damaged JPEG".into());
                }
                let h = u16::from_be_bytes([seg[1], seg[2]]) as u32;
                let w = u16::from_be_bytes([seg[3], seg[4]]) as u32;
                return Ok((w, h, seg[5], orientation, adobe));
            }
            0xDA | 0xD9 => break,
            _ => {}
        }
        i += 2 + len;
    }
    Err("damaged JPEG: no image size found".into())
}

fn exif_orientation(t: &[u8]) -> Option<u8> {
    if t.len() < 8 {
        return None;
    }
    let le = &t[..2] == b"II";
    let u16_at = |o: usize| t.get(o..o + 2).map(|x| if le { u16::from_le_bytes([x[0], x[1]]) } else { u16::from_be_bytes([x[0], x[1]]) });
    let u32_at = |o: usize| t.get(o..o + 4).map(|x| if le { u32::from_le_bytes([x[0], x[1], x[2], x[3]]) } else { u32::from_be_bytes([x[0], x[1], x[2], x[3]]) });
    let ifd = u32_at(4)? as usize;
    let n = u16_at(ifd)? as usize;
    for k in 0..n.min(64) {
        let e = ifd + 2 + k * 12;
        if u16_at(e)? == 0x0112 {
            let v = u16_at(e + 8)? as u8;
            return (1..=8).contains(&v).then_some(v);
        }
    }
    None
}

fn image(bytes: &[u8], name: &str) -> Result<Img, String> {
    if bytes.starts_with(&[0xFF, 0xD8]) {
        let (w, h, comps, orientation, adobe) = jpeg_info(bytes).map_err(|e| format!("{}: {}", name, e))?;
        let cs = match comps {
            1 => "DeviceGray",
            3 => "DeviceRGB",
            4 => "DeviceCMYK",
            _ => return Err(format!("{}: unsupported JPEG colour format", name)),
        };
        let mut d = dictionary! {
            "Type" => "XObject", "Subtype" => "Image", "Width" => w as i64, "Height" => h as i64,
            "ColorSpace" => cs, "BitsPerComponent" => 8, "Filter" => "DCTDecode",
        };
        if comps == 4 && adobe {
            d.set("Decode", vec![1.into(), 0.into(), 1.into(), 0.into(), 1.into(), 0.into(), 1.into(), 0.into()]);
        }
        let mut s = Stream::new(d, bytes.to_vec());
        s.allows_compression = false;
        return Ok(Img { w, h, xobject: s, smask: None, orientation });
    }
    if bytes.starts_with(b"\x89PNG") {
        let mut dec = png::Decoder::new(std::io::Cursor::new(bytes));
        dec.set_transformations(png::Transformations::EXPAND | png::Transformations::STRIP_16);
        let mut r = dec.read_info().map_err(|e| format!("{}: {}", name, e))?;
        let mut buf = vec![0; r.output_buffer_size().ok_or_else(|| format!("{}: image too large", name))?];
        let info = r.next_frame(&mut buf).map_err(|e| format!("{}: {}", name, e))?;
        let (w, h) = (info.width, info.height);
        let px = &buf[..info.buffer_size()];
        let (chans, has_alpha, gray) = match info.color_type {
            png::ColorType::Grayscale => (1, false, true),
            png::ColorType::GrayscaleAlpha => (2, true, true),
            png::ColorType::Rgb => (3, false, false),
            png::ColorType::Rgba => (4, true, false),
            png::ColorType::Indexed => return Err(format!("{}: unexpected palette image", name)),
        };
        let color_n = if gray { 1 } else { 3 };
        let mut color = Vec::with_capacity((w * h) as usize * color_n);
        let mut alpha = Vec::with_capacity(if has_alpha { (w * h) as usize } else { 0 });
        for p in px.chunks(chans) {
            color.extend_from_slice(&p[..color_n]);
            if has_alpha {
                alpha.push(p[chans - 1]);
            }
        }
        let flate = |data: &[u8]| miniz_oxide::deflate::compress_to_vec_zlib(data, 6);
        let mk = |data: Vec<u8>, cs: &str| {
            let mut s = Stream::new(dictionary! {
                "Type" => "XObject", "Subtype" => "Image", "Width" => w as i64, "Height" => h as i64,
                "ColorSpace" => cs, "BitsPerComponent" => 8, "Filter" => "FlateDecode",
            }, flate(&data));
            s.allows_compression = false;
            s
        };
        let smask = (has_alpha && alpha.iter().any(|&a| a != 255)).then(|| mk(alpha, "DeviceGray"));
        return Ok(Img { w, h, xobject: mk(color, if gray { "DeviceGray" } else { "DeviceRGB" }), smask, orientation: 1 });
    }
    Err(format!("{} is not a JPEG or PNG image.", name))
}

#[derive(serde::Deserialize)]
#[serde(default)]
pub struct ImgOpts {
    pub size: String,        // "fit" | "a4" | "letter"
    pub orientation: String, // "auto" | "portrait" | "landscape"
    pub margin_mm: f32,
}

impl Default for ImgOpts {
    fn default() -> Self {
        ImgOpts { size: "a4".into(), orientation: "auto".into(), margin_mm: 10.0 }
    }
}

pub fn images_to_pdf(files: &[(&str, &[u8])], o: &ImgOpts) -> Result<Vec<u8>, String> {
    if files.is_empty() {
        return Err("Add at least one image.".into());
    }
    let mut doc = Document::with_version("1.7");
    let pages_id = doc.new_object_id();
    let mut kids: Vec<Object> = vec![];
    let margin = (o.margin_mm.clamp(0.0, 50.0) / 25.4 * 72.0) as f64;
    for (name, bytes) in files {
        let img = image(bytes, name)?;
        // Displayed size after EXIF rotation.
        let (dw, dh) = if img.orientation >= 5 { (img.h as f64, img.w as f64) } else { (img.w as f64, img.h as f64) };
        let (mut pw, mut ph, m) = match o.size.as_str() {
            "letter" => (612.0, 792.0, margin),
            "fit" => (dw * 0.75, dh * 0.75, 0.0),
            _ => (595.28, 841.89, margin),
        };
        if o.size != "fit" {
            let landscape = match o.orientation.as_str() {
                "landscape" => true,
                "portrait" => false,
                _ => dw > dh,
            };
            if landscape != (pw > ph) {
                std::mem::swap(&mut pw, &mut ph);
            }
        }
        let scale = ((pw - 2.0 * m) / dw).min((ph - 2.0 * m) / dh);
        let (bw, bh) = (dw * scale, dh * scale);
        let (x, y) = ((pw - bw) / 2.0, (ph - bh) / 2.0);
        let (a, b, c, d, e, f) = match img.orientation {
            2 => (-bw, 0.0, 0.0, bh, x + bw, y),
            3 => (-bw, 0.0, 0.0, -bh, x + bw, y + bh),
            4 => (bw, 0.0, 0.0, -bh, x, y + bh),
            5 => (0.0, -bh, -bw, 0.0, x + bw, y + bh),
            6 => (0.0, -bh, bw, 0.0, x, y + bh),
            7 => (0.0, bh, bw, 0.0, x, y),
            8 => (0.0, bh, -bw, 0.0, x + bw, y),
            _ => (bw, 0.0, 0.0, bh, x, y),
        };
        let mut xobj = img.xobject;
        if let Some(sm) = img.smask {
            let sid = doc.add_object(sm);
            xobj.dict.set("SMask", sid);
        }
        let img_id = doc.add_object(xobj);
        let content = format!("q {:.4} {:.4} {:.4} {:.4} {:.4} {:.4} cm /Im0 Do Q", a, b, c, d, e, f);
        let content_id = doc.add_object(Stream::new(dictionary! {}, content.into_bytes()));
        let page = doc.add_object(dictionary! {
            "Type" => "Page", "Parent" => pages_id,
            "MediaBox" => vec![0.into(), 0.into(), Object::Real(pw), Object::Real(ph)],
            "Resources" => dictionary! { "XObject" => dictionary! { "Im0" => img_id } },
            "Contents" => content_id,
        });
        kids.push(page.into());
    }
    let count = kids.len() as i64;
    doc.objects.insert(pages_id, Object::Dictionary(dictionary! { "Type" => "Pages", "Kids" => kids, "Count" => count }));
    let catalog = doc.add_object(dictionary! { "Type" => "Catalog", "Pages" => pages_id });
    doc.trailer.set("Root", catalog);
    doc.compress();
    let mut buf = vec![];
    doc.save_to(&mut buf).map_err(|e| e.to_string())?;
    Ok(buf)
}

// ---------- samples and ZIP ----------

/// A small PDF with `pages` Letter pages, each labelled, for the tools' sample state.
pub fn sample(label: &str, pages: u32) -> Vec<u8> {
    let mut doc = Document::with_version("1.7");
    let pages_id = doc.new_object_id();
    let font = doc.add_object(dictionary! { "Type" => "Font", "Subtype" => "Type1", "BaseFont" => "Helvetica" });
    let mut kids: Vec<Object> = vec![];
    let label: String = label.chars().filter(|c| c.is_ascii_alphanumeric() || *c == ' ' || *c == '-').collect();
    for p in 1..=pages {
        let text = format!(
            "0.76 0.09 0.36 rg 72 640 468 80 re f BT /F1 34 Tf 1 g 92 668 Td ({} - page {}) Tj ET BT /F1 14 Tf 0.2 g 72 600 Td (Synthetic sample made by StayInTab. Replace it with your own file.) Tj ET",
            label, p
        );
        let content = doc.add_object(Stream::new(dictionary! {}, text.into_bytes()));
        let page = doc.add_object(dictionary! {
            "Type" => "Page", "Parent" => pages_id,
            "MediaBox" => vec![0.into(), 0.into(), 612.into(), 792.into()],
            "Resources" => dictionary! { "Font" => dictionary! { "F1" => font } },
            "Contents" => content,
        });
        kids.push(page.into());
    }
    doc.objects.insert(pages_id, Object::Dictionary(dictionary! { "Type" => "Pages", "Kids" => kids, "Count" => pages as i64 }));
    let catalog = doc.add_object(dictionary! { "Type" => "Catalog", "Pages" => pages_id });
    doc.trailer.set("Root", catalog);
    doc.compress();
    let mut buf = vec![];
    doc.save_to(&mut buf).expect("write sample");
    buf
}


// ---------- wasm exports ----------

fn named<'a>(blob: &'a [u8], lens: &[u32], names: &'a str) -> Result<Vec<(&'a str, &'a [u8])>, String> {
    let parts = split_blob(blob, lens)?;
    let mut ns: Vec<&str> = names.split('\n').collect();
    ns.resize(parts.len(), "file");
    Ok(ns.into_iter().zip(parts).collect())
}

fn js(e: String) -> JsError {
    JsError::new(&e)
}

/// `blob` is every file's bytes end to end, `lens` their lengths, `names` their names joined by \n.
#[wasm_bindgen]
pub fn merge(blob: &[u8], lens: &[u32], names: &str) -> Result<Vec<u8>, JsError> {
    merge_files(&named(blob, lens, names).map_err(js)?).map_err(js)
}

#[wasm_bindgen]
pub fn extract(bytes: &[u8], spec: &str) -> Result<Vec<u8>, JsError> {
    extract_pages(bytes, spec).map_err(js)
}

#[wasm_bindgen]
pub fn split(bytes: &[u8], spec: &str, every: u32, name: &str) -> Result<Vec<u8>, JsError> {
    split_to_zip(bytes, spec, every, name).map(|(z, _)| z).map_err(js)
}

/// Pages a range spec selects, as JSON: {ok, groups: [[1,2,3],[5]], count} or {ok:false, error}.
#[wasm_bindgen]
pub fn ranges(spec: &str, pages: u32) -> String {
    match parse_ranges(spec, pages) {
        Ok(g) => json!({ "ok": true, "count": g.iter().map(Vec::len).sum::<usize>(), "groups": g }).to_string(),
        Err(e) => json!({ "ok": false, "error": e }).to_string(),
    }
}

#[wasm_bindgen]
pub fn info(bytes: &[u8]) -> String {
    info_json(bytes).to_string()
}

#[wasm_bindgen]
pub fn images(blob: &[u8], lens: &[u32], names: &str, opts_json: &str) -> Result<Vec<u8>, JsError> {
    let o: ImgOpts = serde_json::from_str(opts_json).map_err(|e| js(e.to_string()))?;
    images_to_pdf(&named(blob, lens, names).map_err(js)?, &o).map_err(js)
}

#[wasm_bindgen]
pub fn sample_pdf(label: &str, pages: u32) -> Vec<u8> {
    sample(label, pages.clamp(1, 20))
}

// ---------- Compress: recompress the pictures inside a PDF ----------

#[derive(serde::Deserialize, Debug, Clone)]
#[serde(default)]
pub struct CompressOpts {
    /// Longest side, in pixels, a picture may keep. 0 keeps the size.
    pub max_px: u32,
    /// JPEG quality for recompressed pictures.
    pub quality: u8,
    /// Keep the original picture unless the new one is at least this fraction smaller.
    pub min_saving: f32,
}

impl Default for CompressOpts {
    fn default() -> Self {
        CompressOpts { max_px: 2000, quality: 70, min_saving: 0.1 }
    }
}

#[derive(Default, Debug, Clone, serde::Serialize)]
pub struct CompressReport {
    pub before: usize,
    pub after: usize,
    pub pages: usize,
    pub images: usize,
    pub recompressed: usize,
    pub skipped: usize,
    pub image_bytes_before: usize,
    pub image_bytes_after: usize,
}

/// How many colour channels an image's colour space has, when we can safely recompress it.
fn simple_components(doc: &Document, dict: &Dictionary) -> Option<u8> {
    let cs = dict.get(b"ColorSpace").ok()?;
    let cs = match cs {
        Object::Reference(r) => doc.get_object(*r).ok()?,
        o => o,
    };
    match cs {
        Object::Name(n) if n == b"DeviceRGB" => Some(3),
        Object::Name(n) if n == b"DeviceGray" => Some(1),
        Object::Array(a) if a.len() == 2 && a[0].as_name().ok() == Some(b"ICCBased") => {
            let icc = match &a[1] {
                Object::Reference(r) => doc.get_object(*r).ok()?,
                o => o,
            };
            match icc.as_stream().ok()?.dict.get(b"N").ok()?.as_i64().ok()? {
                1 => Some(1),
                3 => Some(3),
                _ => None,
            }
        }
        _ => None,
    }
}

/// Decoded pixels of an image XObject we know how to handle: (width, height, channels, pixels).
fn image_pixels(doc: &Document, st: &Stream) -> Option<(u32, u32, u8, Vec<u8>)> {
    let d = &st.dict;
    if d.get(b"Subtype").ok()?.as_name().ok()? != b"Image" {
        return None;
    }
    if d.get(b"ImageMask").and_then(|o| o.as_bool()).unwrap_or(false) || d.has(b"Decode") || d.has(b"Mask") {
        return None;
    }
    if d.get(b"BitsPerComponent").ok()?.as_i64().ok()? != 8 {
        return None;
    }
    let w = d.get(b"Width").ok()?.as_i64().ok()? as u32;
    let h = d.get(b"Height").ok()?.as_i64().ok()? as u32;
    if w < 64 || h < 64 || w as u64 * h as u64 > 60_000_000 {
        return None;
    }
    let comps = simple_components(doc, d)?;
    let filters: Vec<Vec<u8>> = st.filters().map(|f| f.iter().map(|x| x.to_vec()).collect()).unwrap_or_default();
    let names: Vec<&[u8]> = filters.iter().map(|f| f.as_slice()).collect();
    let expected = w as usize * h as usize * comps as usize;
    let px = match names.as_slice() {
        [b"DCTDecode"] => {
            use zune_jpeg::zune_core::{bytestream::ZCursor, colorspace::ColorSpace, options::DecoderOptions};
            let out = if comps == 1 { ColorSpace::Luma } else { ColorSpace::RGB };
            let mut dec = zune_jpeg::JpegDecoder::new_with_options(ZCursor::new(&st.content), DecoderOptions::default().jpeg_set_out_colorspace(out));
            dec.decode_headers().ok()?;
            // CMYK / YCCK JPEGs need colour handling we do not do; leave them alone.
            let input = dec.input_colorspace()?;
            if !matches!(input, ColorSpace::YCbCr | ColorSpace::RGB | ColorSpace::Luma) {
                return None;
            }
            dec.decode().ok()?
        }
        [] | [b"FlateDecode"] => st.decompressed_content_with_limit(expected + 16).ok().or_else(|| if names.is_empty() { Some(st.content.clone()) } else { None })?,
        _ => return None,
    };
    if px.len() < expected {
        return None;
    }
    Some((w, h, comps, px[..expected].to_vec()))
}

fn shrink(w: u32, h: u32, comps: u8, px: Vec<u8>, max_px: u32) -> Result<(u32, u32, Vec<u8>), String> {
    if max_px == 0 || w.max(h) <= max_px {
        return Ok((w, h, px));
    }
    let k = max_px as f64 / w.max(h) as f64;
    let (nw, nh) = (((w as f64 * k).round() as u32).max(1), ((h as f64 * k).round() as u32).max(1));
    let rgba: Vec<u8> = if comps == 1 { px.iter().flat_map(|&g| [g, g, g, 255]).collect() } else { px.chunks_exact(3).flat_map(|p| [p[0], p[1], p[2], 255]).collect() };
    let r = sit_image::resize(&sit_image::Rgba::new(w, h, rgba)?, nw, nh)?;
    let out = if comps == 1 { r.px.chunks_exact(4).map(|p| p[0]).collect() } else { r.px.chunks_exact(4).flat_map(|p| [p[0], p[1], p[2]]).collect() };
    Ok((nw, nh, out))
}

/// Recompress the photos and scans in a PDF as JPEG, shrinking very large ones. A picture is
/// replaced only when the new version is clearly smaller. Text, vector drawings and fonts are untouched.
pub fn compress_pdf(bytes: &[u8], opts: &CompressOpts) -> Result<(Vec<u8>, CompressReport), String> {
    let mut doc = load(bytes, "The file")?;
    let mut rep = CompressReport { before: bytes.len(), pages: doc.get_pages().len(), ..Default::default() };
    let ids: Vec<ObjectId> = doc
        .objects
        .iter()
        .filter(|(_, o)| o.as_stream().map(|s| s.dict.get(b"Subtype").and_then(|t| t.as_name()).map(|n| n == b"Image").unwrap_or(false)).unwrap_or(false))
        .map(|(id, _)| *id)
        .collect();
    for id in ids {
        rep.images += 1;
        let Some(st) = doc.get_object(id).ok().and_then(|o| o.as_stream().ok()).cloned() else { continue };
        let old_len = st.content.len();
        rep.image_bytes_before += old_len;
        let new = image_pixels(&doc, &st).and_then(|(w, h, comps, px)| {
            let (nw, nh, px) = shrink(w, h, comps, px, opts.max_px).ok()?;
            let jpg = if comps == 1 {
                sit_image::encode_jpeg_gray(&px, nw, nh, opts.quality).ok()?
            } else {
                let rgba: Vec<u8> = px.chunks_exact(3).flat_map(|p| [p[0], p[1], p[2], 255]).collect();
                sit_image::encode_jpeg(&sit_image::Rgba::new(nw, nh, rgba).ok()?, opts.quality, false, [255, 255, 255]).ok()?
            };
            Some((nw, nh, jpg))
        });
        match new {
            Some((nw, nh, jpg)) if (jpg.len() as f32) < old_len as f32 * (1.0 - opts.min_saving) => {
                if let Ok(Object::Stream(s)) = doc.get_object_mut(id) {
                    s.dict.set("Filter", Object::Name(b"DCTDecode".to_vec()));
                    s.dict.remove(b"DecodeParms");
                    s.dict.set("Width", nw as i64);
                    s.dict.set("Height", nh as i64);
                    s.dict.set("BitsPerComponent", 8);
                    s.set_content(jpg);
                    rep.recompressed += 1;
                    rep.image_bytes_after += s.content.len();
                }
            }
            _ => {
                rep.skipped += 1;
                rep.image_bytes_after += old_len;
            }
        }
    }
    doc.prune_objects();
    doc.compress();
    let mut out = vec![];
    doc.save_to(&mut out).map_err(|e| format!("Could not write the PDF: {}", e))?;
    // Never hand back something bigger than what came in.
    if out.len() >= bytes.len() {
        rep.after = bytes.len();
        return Ok((bytes.to_vec(), rep));
    }
    rep.after = out.len();
    Ok((out, rep))
}

thread_local! {
    static LAST_REPORT: std::cell::RefCell<String> = const { std::cell::RefCell::new(String::new()) };
}

/// Compressed PDF bytes. Call [`compress_report`] afterwards for the numbers.
#[wasm_bindgen]
pub fn compress(bytes: &[u8], opts_json: &str) -> Result<Vec<u8>, JsError> {
    let opts: CompressOpts = serde_json::from_str(opts_json).map_err(|e| JsError::new(&e.to_string()))?;
    let (out, rep) = compress_pdf(bytes, &opts).map_err(|e| JsError::new(&e))?;
    LAST_REPORT.with(|r| *r.borrow_mut() = serde_json::to_string(&rep).unwrap_or_default());
    Ok(out)
}

/// What the last [`compress`] call did, as JSON.
#[wasm_bindgen]
pub fn compress_report() -> String {
    LAST_REPORT.with(|r| r.borrow().clone())
}

/// A sample PDF with a large photo-like picture on each page, for trying compression.
#[wasm_bindgen]
pub fn sample_scan_pdf(pages: u32) -> Vec<u8> {
    sample_with_photos(pages.clamp(1, 6))
}

pub fn sample_with_photos(pages: u32) -> Vec<u8> {
    let mut files = vec![];
    for p in 0..pages {
        let (w, h) = (2400u32, 1600u32);
        let mut seed = 1234 + p * 77;
        let mut px = Vec::with_capacity((w * h * 4) as usize);
        for y in 0..h {
            for x in 0..w {
                seed = seed.wrapping_mul(1_103_515_245).wrapping_add(12345);
                let n = ((seed >> 16) % 18) as i32 - 9;
                let sky = y < h * 6 / 10;
                let (r, g, b) = if sky { (60 + (y * 120 / h) as i32, 110 + (y * 90 / h) as i32, 190 - (y * 40 / h) as i32) } else { (70 + ((x + p * 300) % 400 / 8) as i32, 90, 60) };
                px.extend_from_slice(&[(r + n).clamp(0, 255) as u8, (g + n).clamp(0, 255) as u8, (b + n).clamp(0, 255) as u8, 255]);
            }
        }
        let img = sit_image::Rgba::new(w, h, px).expect("sample size");
        let jpg = sit_image::encode_jpeg(&img, 95, false, [255, 255, 255]).expect("sample jpeg");
        files.push((format!("photo-{}.jpg", p + 1), jpg));
    }
    let named: Vec<(&str, &[u8])> = files.iter().map(|(n, b)| (n.as_str(), b.as_slice())).collect();
    images_to_pdf(&named, &ImgOpts { size: "letter".into(), orientation: "auto".into(), margin_mm: 12.0 }).expect("sample pdf")
}

// ---------- Organize: new page order, rotations, deletions ----------

#[derive(serde::Deserialize, Debug, Clone)]
pub struct Arranged {
    /// Page number in the original, from 1.
    pub p: u32,
    /// Extra clockwise rotation: 0, 90, 180 or 270.
    #[serde(default)]
    pub r: i64,
}

/// A new PDF with the listed pages, in that order, each turned by its extra rotation.
/// Pages left out are deleted; a page listed twice appears twice.
pub fn arrange_pdf(bytes: &[u8], plan: &[Arranged]) -> Result<Vec<u8>, String> {
    if plan.is_empty() {
        return Err("Keep at least one page.".into());
    }
    let doc = load(bytes, "The file")?;
    let n = doc.get_pages().len() as u32;
    if let Some(bad) = plan.iter().find(|a| a.p == 0 || a.p > n) {
        return Err(format!("Page {} does not exist; this PDF has {}.", bad.p, n));
    }
    if plan.iter().any(|a| a.r.rem_euclid(90) != 0) {
        return Err("Pages turn in quarter turns only.".into());
    }
    let out = assemble(vec![(doc, plan.iter().map(|a| a.p).collect())])?;
    if plan.iter().all(|a| a.r.rem_euclid(360) == 0) {
        return Ok(out);
    }
    let mut doc = Document::load_mem(&out).map_err(|e| e.to_string())?;
    let pages: Vec<ObjectId> = doc.get_pages().values().copied().collect();
    for (id, a) in pages.iter().zip(plan) {
        let old = page_with_inherited(&doc, *id)?.get(b"Rotate").and_then(|o| o.as_i64()).unwrap_or(0);
        if let Ok(Object::Dictionary(d)) = doc.get_object_mut(*id) {
            d.set("Rotate", (old + a.r).rem_euclid(360));
        }
    }
    let mut buf = vec![];
    doc.save_to(&mut buf).map_err(|e| e.to_string())?;
    Ok(buf)
}

#[wasm_bindgen]
pub fn arrange(bytes: &[u8], plan_json: &str) -> Result<Vec<u8>, JsError> {
    let plan: Vec<Arranged> = serde_json::from_str(plan_json).map_err(|e| JsError::new(&e.to_string()))?;
    arrange_pdf(bytes, &plan).map_err(js)
}

// ---------- Sign: place a signature picture on pages ----------

#[derive(serde::Deserialize, Debug, Clone)]
pub struct Placement {
    /// Page number, from 1.
    pub page: u32,
    /// Index of the picture (in the list passed alongside) to place.
    #[serde(default)]
    pub image: usize,
    /// Where the picture's bottom-left, bottom-right and top-left corners go, in PDF points.
    /// Given as three points so rotated and cropped pages need no special cases.
    pub bl: [f64; 2],
    pub br: [f64; 2],
    pub tl: [f64; 2],
}

fn deref_dict(doc: &Document, o: &Object) -> Dictionary {
    match o {
        Object::Reference(r) => doc.get_dictionary(*r).cloned().unwrap_or_default(),
        Object::Dictionary(d) => d.clone(),
        _ => Dictionary::new(),
    }
}

/// The PDF with each placement drawn on top of its page. The pictures are PNG or JPEG; PNG
/// transparency is kept, so a signature drawn on a clear background sits over the text.
pub fn stamp_pdf(bytes: &[u8], pictures: &[&[u8]], places: &[Placement]) -> Result<Vec<u8>, String> {
    let mut doc = load(bytes, "The file")?;
    let pages = doc.get_pages();
    let mut ids = vec![];
    for (k, pic) in pictures.iter().enumerate() {
        let img = image(pic, &format!("signature {}", k + 1))?;
        let mut x = img.xobject;
        if let Some(sm) = img.smask {
            let sid = doc.add_object(sm);
            x.dict.set("SMask", sid);
        }
        ids.push(doc.add_object(x));
    }
    for (n, pl) in places.iter().enumerate() {
        let page = *pages.get(&pl.page).ok_or(format!("Page {} does not exist.", pl.page))?;
        let img = *ids.get(pl.image).ok_or("A placement refers to a missing picture.")?;
        // Give the page its own copy of its resources (they may be inherited or shared).
        let inherited = page_with_inherited(&doc, page)?;
        let mut res = deref_dict(&doc, inherited.get(b"Resources").unwrap_or(&Object::Dictionary(Dictionary::new())));
        let mut xo = deref_dict(&doc, res.get(b"XObject").unwrap_or(&Object::Dictionary(Dictionary::new())));
        // A name the page does not use yet: a page stamped before already has SitSig0, and
        // reusing it would make the earlier drawing show the new picture.
        let mut k = n;
        while xo.has(format!("SitSig{}", k).as_bytes()) {
            k += 1;
        }
        let name = format!("SitSig{}", k);
        xo.set(name.as_bytes().to_vec(), img);
        res.set("XObject", Object::Dictionary(xo));
        let [ex, ey] = pl.bl;
        let (a, b) = (pl.br[0] - ex, pl.br[1] - ey);
        let (c, d) = (pl.tl[0] - ex, pl.tl[1] - ey);
        // Save the page's graphics state before its own content and restore it after, so our
        // drawing starts from a clean state whatever the page left behind.
        let open = doc.add_object(Stream::new(dictionary! {}, b"q\n".to_vec()));
        let draw = format!("\nQ q {:.4} {:.4} {:.4} {:.4} {:.4} {:.4} cm /{} Do Q\n", a, b, c, d, ex, ey, name);
        let close = doc.add_object(Stream::new(dictionary! {}, draw.into_bytes()));
        let mut contents: Vec<Object> = vec![open.into()];
        if let Ok(Object::Dictionary(pd)) = doc.get_object(page) {
            match pd.get(b"Contents") {
                Ok(Object::Array(a)) => contents.extend(a.iter().cloned()),
                Ok(o @ Object::Reference(_)) => {
                    // A reference may point at an array of streams.
                    match o.as_reference().ok().and_then(|r| doc.get_object(r).ok()) {
                        Some(Object::Array(a)) => contents.extend(a.iter().cloned()),
                        _ => contents.push(o.clone()),
                    }
                }
                _ => {}
            }
        }
        contents.push(close.into());
        if let Ok(Object::Dictionary(pd)) = doc.get_object_mut(page) {
            pd.set("Resources", Object::Dictionary(res));
            pd.set("Contents", Object::Array(contents));
        }
    }
    doc.compress();
    let mut buf = vec![];
    doc.save_to(&mut buf).map_err(|e| format!("Could not write the PDF: {}", e))?;
    Ok(buf)
}

/// `blob`/`lens` hold the pictures end to end; `places_json` is a list of [`Placement`].
#[wasm_bindgen]
pub fn stamp(bytes: &[u8], blob: &[u8], lens: &[u32], places_json: &str) -> Result<Vec<u8>, JsError> {
    let pics = split_blob(blob, lens).map_err(js)?;
    let places: Vec<Placement> = serde_json::from_str(places_json).map_err(|e| JsError::new(&e.to_string()))?;
    stamp_pdf(bytes, &pics, &places).map_err(js)
}

/// A photo of a signature on paper, with the paper made transparent (see sit-image). For Sign PDF.
#[wasm_bindgen]
pub fn paper_cutout(rgba: Vec<u8>, width: u32, height: u32, tolerance: f32, ink: &str) -> Result<Vec<u8>, JsError> {
    let img = sit_image::Rgba::new(width, height, rgba).map_err(|e| JsError::new(&e))?;
    let o = sit_image::BgOpts { mode: "paper".into(), tolerance, ink: ink.into(), ..Default::default() };
    sit_image::remove_background(&img, &o).map(|r| r.px).map_err(|e| JsError::new(&e))
}

// ---------- Text on pages: page numbers and watermarks ----------

// Advance widths (1/1000 em) of the standard Helvetica and Helvetica-Bold fonts for WinAnsi codes
// 32–255: Adobe's published metrics, as carried by pdf.js. Standard fonts need no embedding.
const HELVETICA: [u16; 224] = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 350, 556, 350, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000, 350, 611, 350, 350, 222, 222, 333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 350, 500, 667, 278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500];
const HELVETICA_BOLD: [u16; 224] = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584, 350, 556, 350, 278, 556, 500, 1000, 556, 556, 333, 1000, 667, 333, 1000, 350, 611, 350, 350, 278, 278, 500, 500, 350, 556, 1000, 333, 1000, 556, 333, 944, 350, 500, 667, 278, 333, 556, 556, 556, 556, 280, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 611, 556, 278, 333, 333, 365, 556, 834, 834, 834, 611, 722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278, 611, 611, 611, 611, 611, 611, 611, 584, 611, 611, 611, 611, 611, 556, 611, 556];

/// A character's WinAnsi code, for the standard fonts. None if the font cannot show it.
fn winansi(c: char) -> Option<u8> {
    let u = c as u32;
    if (32..127).contains(&u) || (160..256).contains(&u) {
        return Some(u as u8);
    }
    Some(match c {
        '€' => 0x80, '‚' => 0x82, 'ƒ' => 0x83, '„' => 0x84, '…' => 0x85, '†' => 0x86, '‡' => 0x87, 'ˆ' => 0x88,
        '‰' => 0x89, 'Š' => 0x8A, '‹' => 0x8B, 'Œ' => 0x8C, 'Ž' => 0x8E, '‘' => 0x91, '’' => 0x92, '“' => 0x93,
        '”' => 0x94, '•' => 0x95, '–' => 0x96, '—' => 0x97, '˜' => 0x98, '™' => 0x99, 'š' => 0x9A, '›' => 0x9B,
        'œ' => 0x9C, 'ž' => 0x9E, 'Ÿ' => 0x9F,
        _ => return None,
    })
}

/// The text as WinAnsi bytes, and whether anything had to be replaced.
fn encode_winansi(s: &str) -> (Vec<u8>, bool) {
    let mut lost = false;
    let b = s.chars().map(|c| winansi(c).unwrap_or_else(|| { lost = true; b'?' })).collect();
    (b, lost)
}

fn text_width(bytes: &[u8], bold: bool, size: f64) -> f64 {
    let t = if bold { &HELVETICA_BOLD } else { &HELVETICA };
    bytes.iter().map(|&b| if b >= 32 { t[(b - 32) as usize] as f64 } else { 0.0 }).sum::<f64>() * size / 1000.0
}

/// A PDF string literal with ( ) \ escaped.
fn pdf_string(b: &[u8]) -> String {
    let mut s = String::from("(");
    for &c in b {
        match c {
            b'(' | b')' | b'\\' => { s.push('\\'); s.push(c as char); }
            32..=126 => s.push(c as char),
            _ => s.push_str(&format!("\\{:03o}", c)),
        }
    }
    s.push(')');
    s
}

fn hex_rgb(s: &str) -> (f64, f64, f64) {
    let h = s.trim().trim_start_matches('#');
    // #abc is short for #aabbcc.
    let long: String;
    let h = if h.len() == 3 { long = h.chars().flat_map(|c| [c, c]).collect(); long.as_str() } else { h };
    let v = u32::from_str_radix(h, 16).unwrap_or(0);
    if h.len() == 6 { (((v >> 16) & 255) as f64 / 255.0, ((v >> 8) & 255) as f64 / 255.0, (v & 255) as f64 / 255.0) } else { (0.0, 0.0, 0.0) }
}

/// The page as the reader sees it: width and height after rotation, and the matrix that maps those
/// displayed coordinates (origin bottom-left, y up) onto the page's own coordinates. Drawing inside
/// it makes text read upright however the page is rotated.
fn display_frame(doc: &Document, page: ObjectId) -> Result<(f64, f64, [f64; 6]), String> {
    let d = page_with_inherited(doc, page)?;
    // The box, its numbers and Rotate may each be a reference to another object (allowed by the
    // PDF format); resolve them, or the page reads as US Letter whatever its real size.
    let deref = |o: &Object| -> Object {
        match o {
            Object::Reference(r) => doc.get_object(*r).cloned().unwrap_or(Object::Null),
            x => x.clone(),
        }
    };
    let as_box = |k: &[u8]| d.get(k).ok().map(deref).and_then(|o| o.as_array().ok().cloned()).filter(|a| a.len() == 4);
    let boxv = as_box(b"CropBox").or_else(|| as_box(b"MediaBox"));
    let nums: Vec<f64> = boxv.unwrap_or_default().iter().map(deref).filter_map(|o| o.as_float().ok().map(|f| f as f64).or_else(|| o.as_i64().ok().map(|i| i as f64))).collect();
    let (x0, y0, x1, y1) = if nums.len() == 4 { (nums[0].min(nums[2]), nums[1].min(nums[3]), nums[0].max(nums[2]), nums[1].max(nums[3])) } else { (0.0, 0.0, 612.0, 792.0) };
    let (w, h) = (x1 - x0, y1 - y0);
    let r = d.get(b"Rotate").ok().map(deref).and_then(|o| o.as_i64().ok()).unwrap_or(0).rem_euclid(360);
    Ok(match r {
        90 => (h, w, [0.0, 1.0, -1.0, 0.0, x0 + w, y0]),
        180 => (w, h, [-1.0, 0.0, 0.0, -1.0, x0 + w, y0 + h]),
        270 => (h, w, [0.0, -1.0, 1.0, 0.0, x0, y0 + h]),
        _ => (w, h, [1.0, 0.0, 0.0, 1.0, x0, y0]),
    })
}

/// Adds `content` (drawn in displayed coordinates) on top of a page, or behind its content.
/// `resources` are merged into the page's own copy of its resources, by category.
fn overlay(doc: &mut Document, page: ObjectId, content: &str, resources: &[(&[u8], &str, Object)], behind: bool) -> Result<(), String> {
    let (_, _, m) = display_frame(doc, page)?;
    overlay_m(doc, page, content, resources, behind, m)
}

/// As [`overlay`], with `content` drawn through the matrix `m` (identity: the page's own coordinates).
fn overlay_m(doc: &mut Document, page: ObjectId, content: &str, resources: &[(&[u8], &str, Object)], behind: bool, m: [f64; 6]) -> Result<(), String> {
    let inherited = page_with_inherited(doc, page)?;
    let mut res = deref_dict(doc, inherited.get(b"Resources").unwrap_or(&Object::Dictionary(Dictionary::new())));
    for (cat, name, obj) in resources {
        let mut d = deref_dict(doc, res.get(cat).unwrap_or(&Object::Dictionary(Dictionary::new())));
        d.set(name.as_bytes().to_vec(), obj.clone());
        res.set(cat.to_vec(), Object::Dictionary(d));
    }
    let body = format!("q {:.4} {:.4} {:.4} {:.4} {:.4} {:.4} cm\n{}\nQ\n", m[0], m[1], m[2], m[3], m[4], m[5], content);
    let mut old: Vec<Object> = vec![];
    if let Ok(Object::Dictionary(pd)) = doc.get_object(page) {
        match pd.get(b"Contents") {
            Ok(Object::Array(a)) => old.extend(a.iter().cloned()),
            Ok(o @ Object::Reference(_)) => match o.as_reference().ok().and_then(|r| doc.get_object(r).ok()) {
                Some(Object::Array(a)) => old.extend(a.iter().cloned()),
                _ => old.push(o.clone()),
            },
            _ => {}
        }
    }
    let mut contents: Vec<Object> = vec![];
    if behind {
        // Ours first, then the page's own content, which paints over it.
        contents.push(doc.add_object(Stream::new(dictionary! {}, body.into_bytes())).into());
        contents.extend(old);
    } else {
        // The page's content wrapped in q/Q so whatever state it leaves cannot affect ours.
        contents.push(doc.add_object(Stream::new(dictionary! {}, b"q\n".to_vec())).into());
        contents.extend(old);
        contents.push(doc.add_object(Stream::new(dictionary! {}, format!("\nQ\n{}", body).into_bytes())).into());
    }
    if let Ok(Object::Dictionary(pd)) = doc.get_object_mut(page) {
        pd.set("Resources", Object::Dictionary(res));
        pd.set("Contents", Object::Array(contents));
    }
    Ok(())
}

fn helvetica(doc: &mut Document, bold: bool) -> ObjectId {
    doc.add_object(dictionary! {
        "Type" => "Font", "Subtype" => "Type1",
        "BaseFont" => if bold { "Helvetica-Bold" } else { "Helvetica" },
        "Encoding" => "WinAnsiEncoding",
    })
}

fn save(doc: &mut Document) -> Result<Vec<u8>, String> {
    doc.compress();
    let mut buf = vec![];
    doc.save_to(&mut buf).map_err(|e| format!("Could not write the PDF: {}", e))?;
    Ok(buf)
}

/// Which pages an optional range picks (all when empty), as page numbers in order.
fn chosen_pages(spec: &str, n: u32) -> Result<Vec<u32>, String> {
    if spec.trim().is_empty() {
        return Ok((1..=n).collect());
    }
    let mut v: Vec<u32> = parse_ranges(spec, n)?.into_iter().flatten().collect();
    v.sort_unstable();
    v.dedup();
    Ok(v)
}

#[derive(serde::Deserialize, Debug, Clone)]
#[serde(default)]
pub struct NumberOpts {
    /// "bottom-center", "bottom-right", "bottom-left", "top-center", "top-right", "top-left".
    pub position: String,
    /// Text with {n} for the number and {total} for the count, e.g. "Page {n} of {total}".
    pub format: String,
    /// The number the first numbered page gets.
    pub start: i64,
    pub size: f64,
    pub margin_mm: f64,
    pub color: String,
    pub bold: bool,
    /// Pages to number (empty: all), e.g. "2-last" to leave a cover unnumbered.
    pub pages: String,
    /// Digits {n} is padded to with zeros (Bates numbers such as ABC000123); 0 for none.
    pub pad: u32,
}

impl Default for NumberOpts {
    fn default() -> Self {
        NumberOpts { position: "bottom-center".into(), format: "{n}".into(), start: 1, size: 11.0, margin_mm: 12.0, color: "#000000".into(), bold: false, pages: String::new(), pad: 0 }
    }
}

/// Page numbers in the chosen corner or centre of each chosen page, upright as displayed.
pub fn number_pages(bytes: &[u8], o: &NumberOpts) -> Result<(Vec<u8>, usize), String> {
    let mut doc = load(bytes, "The file")?;
    let all = doc.get_pages();
    let chosen = chosen_pages(&o.pages, all.len() as u32)?;
    if chosen.is_empty() {
        return Err("Choose at least one page to number.".into());
    }
    let size = o.size.clamp(5.0, 72.0);
    let margin = o.margin_mm.clamp(0.0, 60.0) / 25.4 * 72.0;
    let font = helvetica(&mut doc, o.bold);
    let (r, g, b) = hex_rgb(&o.color);
    // Far beyond any real document; keeps the arithmetic below from overflowing.
    let start = o.start.clamp(-99_999, 999_999_999_999);
    let total = start - 1 + chosen.len() as i64;
    // Named after the new font object, which no earlier run used: numbering a numbered PDF again
    // must not redefine the resource the first numbers point to.
    let fname = format!("SitNum{}", font.0);
    for (k, num) in chosen.iter().enumerate() {
        let page = all[num];
        let (w, h, _) = display_frame(&doc, page)?;
        let n = start + k as i64;
        let num = if o.pad > 0 && n >= 0 { format!("{:0width$}", n, width = o.pad.min(12) as usize) } else { n.to_string() };
        let label = o.format.replace("{n}", &num).replace("{total}", &total.to_string());
        let (txt, _) = encode_winansi(&label);
        let tw = text_width(&txt, o.bold, size);
        let x = if o.position.ends_with("left") { margin } else if o.position.ends_with("right") { w - margin - tw } else { (w - tw) / 2.0 };
        let y = if o.position.starts_with("top") { h - margin - size * 0.75 } else { margin };
        let content = format!("BT /{} {:.2} Tf {:.3} {:.3} {:.3} rg 1 0 0 1 {:.3} {:.3} Tm {} Tj ET", fname, size, r, g, b, x, y, pdf_string(&txt));
        overlay(&mut doc, page, &content, &[(b"Font", &fname, font.into())], false)?;
    }
    Ok((save(&mut doc)?, chosen.len()))
}

#[derive(serde::Deserialize, Debug, Clone)]
#[serde(default)]
pub struct WatermarkOpts {
    pub text: String,
    /// Font size in points; 0 fits the text across the page.
    pub size: f64,
    /// Degrees, counter-clockwise.
    pub angle: f64,
    pub opacity: f64,
    pub color: String,
    pub bold: bool,
    /// "center" or "tiled".
    pub layout: String,
    /// Draw behind the page's content (text stays crisp over it) instead of on top.
    pub behind: bool,
    pub pages: String,
}

impl Default for WatermarkOpts {
    fn default() -> Self {
        WatermarkOpts { text: "CONFIDENTIAL".into(), size: 0.0, angle: 45.0, opacity: 0.18, color: "#c62828".into(), bold: true, layout: "center".into(), behind: false, pages: String::new() }
    }
}

pub fn watermark_pdf(bytes: &[u8], o: &WatermarkOpts) -> Result<(Vec<u8>, bool), String> {
    if o.text.trim().is_empty() {
        return Err("Type the watermark text.".into());
    }
    let mut doc = load(bytes, "The file")?;
    let all = doc.get_pages();
    let chosen = chosen_pages(&o.pages, all.len() as u32)?;
    if chosen.is_empty() {
        return Err("Choose at least one page to watermark.".into());
    }
    let font = helvetica(&mut doc, o.bold);
    let a = o.opacity.clamp(0.02, 1.0);
    let gs = doc.add_object(dictionary! { "Type" => "ExtGState", "ca" => Object::Real(a), "CA" => Object::Real(a) });
    let (r, g, b) = hex_rgb(&o.color);
    let (txt, lost) = encode_winansi(o.text.trim());
    let (cos, sin) = (o.angle.to_radians().cos(), o.angle.to_radians().sin());
    for num in chosen {
        let page = all[&num];
        let (w, h, _) = display_frame(&doc, page)?;
        let unit = text_width(&txt, o.bold, 1.0).max(0.01);
        // Fit: the rotated text's width spans about 70% of the page's diagonal-ish extent.
        let size = if o.size > 0.0 {
            o.size.clamp(6.0, 400.0)
        } else if o.layout == "tiled" {
            // Repeated: modest text, several across the page.
            (w.min(h) / 14.0).clamp(10.0, 48.0)
        } else {
            ((w.powi(2) + h.powi(2)).sqrt() * 0.7 / unit).min(h * 0.4).clamp(10.0, 300.0)
        };
        let tw = unit * size;
        let mut draw = String::new();
        let mut at = |cx: f64, cy: f64| {
            // Centre the text on (cx, cy): start half its width back along the baseline.
            let (dx, dy) = (-tw / 2.0, -size * 0.35);
            let x = cx + dx * cos - dy * sin;
            let y = cy + dx * sin + dy * cos;
            draw.push_str(&format!("BT {:.4} {:.4} {:.4} {:.4} {:.3} {:.3} Tm {} Tj ET\n", cos, sin, -sin, cos, x, y, pdf_string(&txt)));
        };
        if o.layout == "tiled" {
            let (sx, sy) = ((tw * 0.8).max(size * 4.0), size * 4.0);
            let mut y = sy / 2.0;
            let mut row = 0;
            while y < h + sy {
                let mut x = if row % 2 == 0 { 0.0 } else { sx / 2.0 };
                while x < w + sx {
                    at(x, y);
                    x += sx;
                }
                y += sy;
                row += 1;
            }
        } else {
            at(w / 2.0, h / 2.0);
        }
        // Named after this run's new objects, so a second watermark does not restyle the first.
        let (fname, gname) = (format!("SitWm{}", font.0), format!("SitGS{}", gs.0));
        let content = format!("/{} gs {:.3} {:.3} {:.3} rg /{} {:.2} Tf\n{}", gname, r, g, b, fname, size, draw);
        overlay(&mut doc, page, &content, &[(b"Font", &fname, font.into()), (b"ExtGState", &gname, gs.into())], o.behind)?;
    }
    Ok((save(&mut doc)?, lost))
}

// ---------- Protect and unlock ----------

#[derive(serde::Deserialize, Debug, Clone, Default)]
#[serde(default)]
pub struct ProtectOpts {
    /// Needed to open the file.
    pub password: String,
    /// Needed to change permissions; empty means a random one nobody knows.
    pub owner_password: String,
    pub allow_print: bool,
    pub allow_copy: bool,
    pub allow_edit: bool,
}

/// AES-256 (PDF 2.0) encryption. `key` is 32 random bytes from the browser's crypto source,
/// plus 16 more used to make an owner password when none is given.
pub fn protect_pdf(bytes: &[u8], o: &ProtectOpts, key: &[u8]) -> Result<Vec<u8>, String> {
    use lopdf::encryption::crypt_filters::{Aes256CryptFilter, CryptFilter};
    use lopdf::encryption::{EncryptionState, EncryptionVersion, Permissions};
    if o.password.is_empty() {
        return Err("Type a password.".into());
    }
    if o.password.chars().count() > 127 {
        return Err("Use a password of up to 127 characters.".into());
    }
    if key.len() < 48 {
        return Err("Not enough random data for the key.".into());
    }
    let mut doc = load(bytes, "The file")?;
    if doc.get_pages().is_empty() {
        return Err("This PDF has no pages that could be read. It may be damaged or only partly downloaded.".into());
    }
    let owner = if o.owner_password.is_empty() { key[32..48].iter().map(|b| format!("{:02x}", b)).collect::<String>() } else { o.owner_password.clone() };
    let mut perms = Permissions::all();
    if !o.allow_print {
        perms.remove(Permissions::PRINTABLE | Permissions::PRINTABLE_IN_HIGH_QUALITY);
    }
    if !o.allow_copy {
        perms.remove(Permissions::COPYABLE);
    }
    if !o.allow_edit {
        perms.remove(Permissions::MODIFIABLE);
    }
    let filter: std::sync::Arc<dyn CryptFilter> = std::sync::Arc::new(Aes256CryptFilter);
    let state = EncryptionState::try_from(EncryptionVersion::V5 {
        encrypt_metadata: true,
        crypt_filters: std::collections::BTreeMap::from([(b"StdCF".to_vec(), filter)]),
        file_encryption_key: &key[..32],
        stream_filter: b"StdCF".to_vec(),
        string_filter: b"StdCF".to_vec(),
        owner_password: &owner,
        user_password: &o.password,
        permissions: perms,
    })
    .map_err(|e| format!("Could not set up encryption: {:?}", e))?;
    doc.compress();
    doc.encrypt(&state).map_err(|e| format!("Could not encrypt: {}", e))?;
    let mut buf = vec![];
    doc.save_to(&mut buf).map_err(|e| format!("Could not write the PDF: {}", e))?;
    Ok(buf)
}

/// What kind of protection a PDF has: "none", "restrictions" (opens without a password, but limits
/// printing, copying or editing), "password" (needs one to open) or "invalid" (not a readable PDF).
/// lopdf tries the empty password itself. If that opens the file (restrictions only), it decrypts
/// and drops /Encrypt from the trailer, so only `was_encrypted()` tells; if not, the file still
/// loads, but stays encrypted.
pub fn protection(bytes: &[u8]) -> &'static str {
    match Document::load_mem(bytes) {
        Ok(d) if d.is_encrypted() => "password",
        // The lenient reader salvages something from a cut-off file; with no pages it is not a PDF
        // anyone can use.
        Ok(d) if d.get_pages().is_empty() => "invalid",
        Ok(d) if d.was_encrypted() => "restrictions",
        Ok(_) => "none",
        Err(lopdf::Error::InvalidPassword) => "password",
        Err(_) => "invalid",
    }
}

/// A copy without encryption, given the password (or none, for restriction-only files).
pub fn unlock_pdf(bytes: &[u8], password: &str) -> Result<Vec<u8>, String> {
    if !bytes.windows(5).take(1024).any(|w| w == b"%PDF-") {
        return Err("This is not a PDF file.".into());
    }
    match protection(bytes) {
        "none" => return Err("This PDF is not protected; there is nothing to unlock.".into()),
        "invalid" => return Err("This file could not be read as a PDF. It may be damaged or incomplete.".into()),
        _ => {}
    }
    let mut doc = Document::load_mem_with_options(bytes, lopdf::LoadOptions::with_password(password)).map_err(|_| {
        if password.is_empty() { "This PDF needs a password to open. Type it above.".to_string() } else { "That password is not right for this PDF.".to_string() }
    })?;
    if doc.is_encrypted() {
        return Err("That password is not right for this PDF.".into());
    }
    // Opened, but nothing salvageable: a damaged file whose page tree is gone. Say so rather than
    // hand over an empty copy.
    if doc.get_pages().is_empty() {
        return Err("This PDF opened with the password, but its pages could not be read. It may be damaged or only partly downloaded.".into());
    }
    // Write it plain: no /Encrypt, and no remembered encryption for the writer to reapply.
    doc.trailer.remove(b"Encrypt");
    doc.encryption_state = None;
    save(&mut doc)
}

/// What a damaged file still lacks, page by page (page numbers, in order):
/// `unreadable`: the page's content is missing, or its compressed data is corrupt (checked with
/// zlib's own checksum, which lopdf's lenient reader does not verify), so what it draws is lost;
/// `incomplete`: the content is there, but fonts, pictures or other resources it points to are
/// not, so the page may look different (substitute fonts, missing pictures).
/// A cut-off or damaged file can still load: these say so before a copy is handed over.
pub fn damaged_pages(doc: &Document) -> (Vec<u32>, Vec<u32>) {
    // Every reference reachable from the page must lead to an object that exists. Not into
    // /Parent (the page tree), and only a few levels deep.
    fn refs_resolve(doc: &Document, o: &Object, depth: u8, seen: &mut std::collections::HashSet<ObjectId>) -> bool {
        match o {
            Object::Reference(r) => {
                if !seen.insert(*r) {
                    return true;
                }
                match doc.get_object(*r) {
                    Ok(t) => depth == 0 || refs_resolve(doc, t, depth - 1, seen),
                    Err(_) => false,
                }
            }
            Object::Dictionary(d) => d.iter().all(|(k, v)| k.as_slice() == b"Parent" || refs_resolve(doc, v, depth, seen)),
            // Fonts and pictures: their compressed data must be intact too.
            Object::Stream(st) => flate_ok(st) && st.dict.iter().all(|(_, v)| refs_resolve(doc, v, depth, seen)),
            Object::Array(a) => a.iter().all(|v| refs_resolve(doc, v, depth, seen)),
            _ => true,
        }
    }
    // A Flate stream must inflate completely and match its checksum.
    fn flate_ok(st: &Stream) -> bool {
        let names: Vec<Vec<u8>> = match st.dict.get(b"Filter") {
            Ok(Object::Name(n)) => vec![n.clone()],
            Ok(Object::Array(a)) => a.iter().filter_map(|o| o.as_name().ok().map(|n| n.to_vec())).collect(),
            _ => vec![],
        };
        if names.first().map(|n| n.as_slice()) != Some(b"FlateDecode") {
            return true; // not ours to check: other filters are decoded as lopdf does
        }
        miniz_oxide::inflate::decompress_to_vec_zlib(&st.content).is_ok()
    }
    // A page needs a size: its own /MediaBox or one inherited through the page tree (the reader
    // in page_with_inherited fills in a default, so look before that).
    fn has_size(doc: &Document, page: ObjectId) -> bool {
        let mut cur = Some(page);
        let mut seen = HashSet::new();
        while let Some(id) = cur {
            if !seen.insert(id) {
                return false;
            }
            let Ok(d) = doc.get_dictionary(id) else { return false };
            if let Ok(b) = d.get(b"MediaBox") {
                let b = match b { Object::Reference(r) => doc.get_object(*r).ok(), o => Some(o) };
                return b.and_then(|b| b.as_array().ok()).map(|a| a.len() == 4 && a.iter().all(|n| n.as_float().is_ok() || n.as_i64().is_ok())).unwrap_or(false);
            }
            cur = d.get(b"Parent").and_then(Object::as_reference).ok();
        }
        false
    }
    // Fonts, pictures and graphics states the page's content asks for by name must be in its
    // resources, or a reader draws without them.
    fn names_defined(doc: &Document, page: ObjectId) -> bool {
        let Ok(content) = doc.get_and_decode_page_content(page) else { return true };
        let res = page_with_inherited(doc, page).ok().and_then(|d| d.get(b"Resources").ok().map(|o| deref_dict(doc, o))).unwrap_or_default();
        content.operations.iter().all(|op| {
            let cat: &[u8] = match op.operator.as_str() { "Tf" => b"Font", "Do" => b"XObject", "gs" => b"ExtGState", _ => return true };
            let Some(Ok(name)) = op.operands.first().map(|o| o.as_name()) else { return true };
            res.get(cat).map(|o| deref_dict(doc, o).has(name)).unwrap_or(false)
        })
    }
    let (mut unreadable, mut incomplete) = (vec![], vec![]);
    // Object streams pack many small objects (fonts, page parts) into one compressed block. If one
    // is corrupt, the objects read from it cannot be trusted, and nothing says which pages use them.
    let packed_ok = doc.objects.values().all(|o| match o.as_stream() {
        Ok(st) if st.dict.get(b"Type").and_then(|t| t.as_name()).ok() == Some(b"ObjStm") => flate_ok(st),
        _ => true,
    });
    if !packed_ok {
        return (doc.get_pages().keys().copied().collect(), vec![]);
    }
    for (num, id) in doc.get_pages() {
        if !has_size(doc, id) {
            unreadable.push(num);
            continue;
        }
        let content_ok = (|| -> Option<()> {
            let page = doc.get_object(id).ok()?.as_dict().ok()?;
            let refs: Vec<ObjectId> = match page.get(b"Contents") {
                Err(_) => vec![], // a blank page has no content
                Ok(Object::Reference(r)) => match doc.get_object(*r).ok()? {
                    Object::Array(a) => a.iter().filter_map(|o| o.as_reference().ok()).collect(),
                    _ => vec![*r],
                },
                Ok(Object::Array(a)) => a.iter().map(|o| o.as_reference().ok()).collect::<Option<Vec<_>>>()?,
                Ok(_) => return None,
            };
            for r in &refs {
                let st = doc.get_object(*r).ok()?.as_stream().ok()?;
                if !flate_ok(st) {
                    return None;
                }
                if st.dict.get(b"Filter").is_ok() {
                    st.decompressed_content().ok()?;
                }
            }
            if !refs.is_empty() {
                doc.get_and_decode_page_content(id).ok()?;
            }
            Some(())
        })();
        if content_ok.is_none() {
            unreadable.push(num);
            continue;
        }
        let page = doc.get_object(id).ok().and_then(|o| o.as_dict().ok()).cloned().unwrap_or_default();
        let mut others = page.clone();
        others.remove(b"Contents");
        if !refs_resolve(doc, &Object::Dictionary(others), 3, &mut std::collections::HashSet::new()) || !names_defined(doc, id) {
            incomplete.push(num);
        }
    }
    (unreadable, incomplete)
}

/// Pages whose content is missing or cannot be read (see `damaged_pages`).
pub fn unreadable_pages(doc: &Document) -> Vec<u32> {
    damaged_pages(doc).0
}

/// {"pages": n, "unreadable": [...], "incomplete": [...]} for a PDF that opens without a password.
#[wasm_bindgen]
pub fn check_pages(bytes: &[u8]) -> String {
    match Document::load_mem(bytes) {
        Ok(d) if !d.is_encrypted() => {
            let (unreadable, incomplete) = damaged_pages(&d);
            serde_json::json!({ "pages": d.get_pages().len(), "unreadable": unreadable, "incomplete": incomplete }).to_string()
        }
        _ => serde_json::json!({ "pages": 0, "unreadable": [], "incomplete": [] }).to_string(),
    }
}

/// The same report for a password-protected file, checked as decrypted (before Unlock writes
/// it out again, which repacks it and would hide damage in its packed objects).
#[wasm_bindgen]
pub fn check_pages_with_password(bytes: &[u8], password: &str) -> String {
    match Document::load_mem_with_options(bytes, lopdf::LoadOptions::with_password(password)) {
        Ok(d) if !d.is_encrypted() => {
            let (unreadable, incomplete) = damaged_pages(&d);
            serde_json::json!({ "pages": d.get_pages().len(), "unreadable": unreadable, "incomplete": incomplete }).to_string()
        }
        _ => serde_json::json!({ "pages": 0, "unreadable": [], "incomplete": [] }).to_string(),
    }
}

#[wasm_bindgen]
pub fn page_numbers(bytes: &[u8], opts_json: &str) -> Result<Vec<u8>, JsError> {
    let o: NumberOpts = serde_json::from_str(opts_json).map_err(|e| JsError::new(&e.to_string()))?;
    number_pages(bytes, &o).map(|(b, _)| b).map_err(js)
}

#[wasm_bindgen]
pub fn watermark(bytes: &[u8], opts_json: &str) -> Result<Vec<u8>, JsError> {
    let o: WatermarkOpts = serde_json::from_str(opts_json).map_err(|e| JsError::new(&e.to_string()))?;
    watermark_pdf(bytes, &o).map(|(b, _)| b).map_err(js)
}

/// Characters in `text` that the standard PDF fonts cannot show (they print as "?"), as a string.
#[wasm_bindgen]
pub fn unsupported_chars(text: &str) -> String {
    let mut v: Vec<char> = text.chars().filter(|&c| winansi(c).is_none() && !c.is_control()).collect();
    v.dedup();
    v.into_iter().collect()
}

#[wasm_bindgen]
pub fn protect(bytes: &[u8], opts_json: &str, random: &[u8]) -> Result<Vec<u8>, JsError> {
    let o: ProtectOpts = serde_json::from_str(opts_json).map_err(|e| JsError::new(&e.to_string()))?;
    protect_pdf(bytes, &o, random).map_err(js)
}

#[wasm_bindgen]
pub fn protection_of(bytes: &[u8]) -> String {
    protection(bytes).to_string()
}

#[wasm_bindgen]
pub fn unlock(bytes: &[u8], password: &str) -> Result<Vec<u8>, JsError> {
    unlock_pdf(bytes, password).map_err(js)
}

#[cfg(test)]
mod tests {
    use super::*;
    use sit_zip::crc32;

    fn pages(b: &[u8]) -> usize {
        Document::load_mem(b).unwrap().get_pages().len()
    }

    fn page_texts(b: &[u8]) -> Vec<String> {
        let d = Document::load_mem(b).unwrap();
        d.get_pages().keys().map(|n| d.extract_text(&[*n]).unwrap_or_default()).collect()
    }

    #[test]
    fn merge_keeps_order_and_content() {
        let a = sample("Sample A", 2);
        let b = sample("Sample B", 3);
        let m = merge_files(&[("a.pdf", &a), ("b.pdf", &b)]).unwrap();
        assert_eq!(pages(&m), 5);
        let t = page_texts(&m);
        assert!(t[0].contains("Sample A - page 1"), "{:?}", t);
        assert!(t[2].contains("Sample B - page 1"), "{:?}", t);
        assert!(t[4].contains("Sample B - page 3"));
        // A merged file merges again.
        assert_eq!(pages(&merge_files(&[("m.pdf", &m), ("a.pdf", &a)]).unwrap()), 7);
    }

    #[test]
    fn inherited_attributes_survive() {
        // A page that takes MediaBox and Resources from its parent Pages node.
        let mut doc = Document::with_version("1.5");
        let pages_id = doc.new_object_id();
        let font = doc.add_object(dictionary! { "Type" => "Font", "Subtype" => "Type1", "BaseFont" => "Helvetica" });
        let c = doc.add_object(Stream::new(dictionary! {}, b"BT /F1 20 Tf 50 50 Td (Inherited) Tj ET".to_vec()));
        let page = doc.add_object(dictionary! { "Type" => "Page", "Parent" => pages_id, "Contents" => c });
        doc.objects.insert(pages_id, Object::Dictionary(dictionary! {
            "Type" => "Pages", "Kids" => vec![page.into()], "Count" => 1,
            "MediaBox" => vec![0.into(), 0.into(), 595.into(), 842.into()],
            "Resources" => dictionary! { "Font" => dictionary! { "F1" => font } },
        }));
        let cat = doc.add_object(dictionary! { "Type" => "Catalog", "Pages" => pages_id });
        doc.trailer.set("Root", cat);
        let mut src = vec![];
        doc.save_to(&mut src).unwrap();
        let out = extract_pages(&src, "1").unwrap();
        let d = Document::load_mem(&out).unwrap();
        let pid = *d.get_pages().get(&1).unwrap();
        let pd = d.get_dictionary(pid).unwrap();
        assert!(pd.has(b"MediaBox") && pd.has(b"Resources"));
        assert!(d.extract_text(&[1]).unwrap().contains("Inherited"));
        assert_eq!(info_json(&out)["size"], "A4");
    }

    #[test]
    fn ranges_parse() {
        assert_eq!(parse_ranges("1-3, 5, 8-", 9).unwrap(), vec![vec![1, 2, 3], vec![5], vec![8, 9]]);
        assert_eq!(parse_ranges("3-1", 5).unwrap(), vec![vec![3, 2, 1]]);
        assert_eq!(parse_ranges("-2,last", 5).unwrap(), vec![vec![1, 2], vec![5]]);
        assert!(parse_ranges("7", 5).unwrap_err().contains("has 5 pages"));
        assert!(parse_ranges("a", 5).unwrap_err().contains("not a page number"));
        assert!(parse_ranges(" , ", 5).is_err());
    }

    #[test]
    fn extract_and_reorder() {
        let s = sample("Doc", 5);
        let out = extract_pages(&s, "5, 1-2").unwrap();
        let t = page_texts(&out);
        assert_eq!(t.len(), 3);
        assert!(t[0].contains("page 5") && t[1].contains("page 1") && t[2].contains("page 2"));
        // Repeating a page works and gives two pages.
        assert_eq!(pages(&extract_pages(&s, "1,1").unwrap()), 2);
        // The extract is smaller than the original once unused pages are pruned.
        assert!(extract_pages(&s, "1").unwrap().len() < s.len());
    }

    #[test]
    fn split_zip() {
        let s = sample("Doc", 5);
        let (z, n) = split_to_zip(&s, "", 2, "My Report.pdf").unwrap();
        assert_eq!(n, 3);
        assert_eq!(&z[..4], b"PK\x03\x04");
        let text = String::from_utf8_lossy(&z);
        assert!(text.contains("My_Report-p1-2.pdf") && text.contains("My_Report-p5.pdf"));
        let (_, n) = split_to_zip(&s, "1-2, 3, 4-5", 0, "x").unwrap();
        assert_eq!(n, 3);
        assert_eq!(crc32(b"123456789"), 0xCBF4_3926);
    }

    #[test]
    fn rejects_bad_input() {
        assert!(merge_files(&[("x.pdf", b"hello")]).unwrap_err().contains("not a PDF"));
        assert!(merge_files(&[]).is_err());
        assert!(info_json(b"%PDF-1.4 garbage")["ok"] == false);
    }

    fn tiny_png(w: u32, h: u32, rgba: bool) -> Vec<u8> {
        let mut out = vec![];
        {
            let mut e = png::Encoder::new(&mut out, w, h);
            e.set_color(if rgba { png::ColorType::Rgba } else { png::ColorType::Rgb });
            e.set_depth(png::BitDepth::Eight);
            let mut wr = e.write_header().unwrap();
            let n = if rgba { 4 } else { 3 };
            let data: Vec<u8> = (0..w * h * n).map(|i| if rgba && i % 4 == 3 { 128 } else { (i % 251) as u8 }).collect();
            wr.write_image_data(&data).unwrap();
        }
        out
    }

    fn tiny_jpeg(w: u16, h: u16, orientation: Option<u16>) -> Vec<u8> {
        // Enough of a JPEG for the header parser: SOI, optional EXIF, SOF0, EOI.
        let mut b = vec![0xFF, 0xD8];
        if let Some(o) = orientation {
            let mut tiff = b"MM\0\x2a\0\0\0\x08".to_vec();
            tiff.extend_from_slice(&[0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1]);
            tiff.extend_from_slice(&o.to_be_bytes());
            tiff.extend_from_slice(&[0, 0, 0, 0, 0, 0]);
            let mut seg = b"Exif\0\0".to_vec();
            seg.extend(tiff);
            b.extend_from_slice(&[0xFF, 0xE1]);
            b.extend_from_slice(&((seg.len() + 2) as u16).to_be_bytes());
            b.extend(seg);
        }
        b.extend_from_slice(&[0xFF, 0xC0, 0, 17, 8]);
        b.extend_from_slice(&h.to_be_bytes());
        b.extend_from_slice(&w.to_be_bytes());
        b.extend_from_slice(&[3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, 0xFF, 0xD9]);
        b
    }

    #[test]
    fn jpeg_header_and_exif() {
        assert_eq!(jpeg_info(&tiny_jpeg(640, 480, None)).unwrap(), (640, 480, 3, 1, false));
        assert_eq!(jpeg_info(&tiny_jpeg(640, 480, Some(6))).unwrap().3, 6);
    }

    #[test]
    fn images_become_pages() {
        let png = tiny_png(40, 20, true);
        let jpg = tiny_jpeg(300, 400, Some(6));
        let o = ImgOpts::default();
        let pdf = images_to_pdf(&[("a.png", &png), ("b.jpg", &jpg)], &o).unwrap();
        let d = Document::load_mem(&pdf).unwrap();
        assert_eq!(d.get_pages().len(), 2);
        // The wide PNG gets a landscape A4 page; the JPEG rotated by EXIF (300x400 -> 400x300) too.
        for (_, id) in d.get_pages() {
            let mb = d.get_dictionary(id).unwrap().get(b"MediaBox").unwrap().as_array().unwrap().clone();
            assert!(mb[2].as_float().unwrap() > mb[3].as_float().unwrap());
        }
        // The PNG's alpha became a soft mask.
        assert!(String::from_utf8_lossy(&pdf).contains("SMask") || d.objects.values().any(|o| o.as_stream().map(|s| s.dict.has(b"SMask")).unwrap_or(false)));
        let fit = images_to_pdf(&[("a.png", &tiny_png(400, 300, false))], &ImgOpts { size: "fit".into(), ..Default::default() }).unwrap();
        assert_eq!(info_json(&fit)["size"], "106 × 79 mm");
        assert!(images_to_pdf(&[("x.gif", b"GIF89a")], &o).unwrap_err().contains("not a JPEG or PNG"));
    }

    #[test]
    fn compress_shrinks_photos_and_keeps_pages() {
        let src = sample_with_photos(2);
        let (out, rep) = compress_pdf(&src, &CompressOpts::default()).unwrap();
        assert_eq!(rep.pages, 2);
        assert_eq!(rep.images, 2);
        assert_eq!(rep.recompressed, 2, "{:?}", rep);
        assert!(out.len() * 3 < src.len(), "{} -> {}", src.len(), out.len());
        assert_eq!(pages(&out), 2);
        let d = Document::load_mem(&out).unwrap();
        let img = d.objects.values().filter_map(|o| o.as_stream().ok()).find(|s| s.dict.get(b"Subtype").and_then(|t| t.as_name()).ok() == Some(b"Image")).unwrap();
        assert_eq!(img.dict.get(b"Width").unwrap().as_i64().unwrap(), 2000);
        assert_eq!(img.dict.get(b"Height").unwrap().as_i64().unwrap(), 1333);
        // Re-reads as a valid JPEG of that size.
        use zune_jpeg::zune_core::bytestream::ZCursor;
        let mut dec = zune_jpeg::JpegDecoder::new(ZCursor::new(&img.content));
        dec.decode_headers().unwrap();
        assert_eq!(dec.info().unwrap().width, 2000);
    }

    #[test]
    fn compress_leaves_text_pdfs_alone_and_never_grows() {
        let src = sample("Text only", 3);
        let (out, rep) = compress_pdf(&src, &CompressOpts::default()).unwrap();
        assert_eq!(rep.images, 0);
        assert!(out.len() <= src.len());
        assert_eq!(page_texts(&out)[2].contains("page 3"), true);
        // Already-small pictures are kept as they are.
        let (_, rep) = compress_pdf(&sample_with_photos(1), &CompressOpts { max_px: 0, quality: 98, min_saving: 0.1 }).unwrap();
        assert_eq!(rep.recompressed, 0, "{:?}", rep);
        assert_eq!(rep.skipped, 1);
    }

    #[test]
    fn compress_handles_flate_grey_pictures() {
        let (w, h) = (900u32, 700u32);
        let mut seed = 9u32;
        let gray: Vec<u8> = (0..w * h).map(|i| { seed = seed.wrapping_mul(1_103_515_245).wrapping_add(12345); ((i % w) * 200 / w) as u8 + ((seed >> 16) % 40) as u8 }).collect();
        let rgba: Vec<u8> = gray.iter().flat_map(|&g| [g, g, g, 255]).collect();
        let png = sit_image::encode_png(&sit_image::Rgba::new(w, h, rgba).unwrap(), 0).unwrap();
        let src = images_to_pdf(&[("scan.png", png.as_slice())], &ImgOpts::default()).unwrap();
        let (out, rep) = compress_pdf(&src, &CompressOpts::default()).unwrap();
        assert_eq!(rep.recompressed, 1, "{:?}", rep);
        assert!(out.len() < src.len() / 2, "{} -> {}", src.len(), out.len());
        let d = Document::load_mem(&out).unwrap();
        let img = d.objects.values().filter_map(|o| o.as_stream().ok()).find(|s| s.dict.get(b"Subtype").and_then(|t| t.as_name()).ok() == Some(b"Image")).unwrap();
        assert_eq!(img.dict.get(b"ColorSpace").unwrap().as_name().unwrap(), b"DeviceGray");
    }

    #[test]
    fn arrange_reorders_rotates_and_deletes() {
        let src = sample("Doc", 4);
        let plan: Vec<Arranged> = serde_json::from_str(r#"[{"p":3,"r":90},{"p":1},{"p":4,"r":-90}]"#).unwrap();
        let out = arrange_pdf(&src, &plan).unwrap();
        let t = page_texts(&out);
        assert_eq!(t.len(), 3);
        assert!(t[0].contains("page 3") && t[1].contains("page 1") && t[2].contains("page 4"));
        let d = Document::load_mem(&out).unwrap();
        let rot: Vec<i64> = d.get_pages().values().map(|id| d.get_dictionary(*id).unwrap().get(b"Rotate").and_then(|o| o.as_i64()).unwrap_or(0)).collect();
        assert_eq!(rot, vec![90, 0, 270]);
        assert!(arrange_pdf(&src, &[]).is_err());
        assert!(arrange_pdf(&src, &[Arranged { p: 9, r: 0 }]).is_err());
        assert!(arrange_pdf(&src, &[Arranged { p: 1, r: 45 }]).is_err());
    }

    #[test]
    fn stamp_places_a_transparent_signature() {
        let src = sample("Lease", 2);
        // A 60x20 signature: dark strokes on a clear background.
        let px: Vec<u8> = (0..60 * 20).flat_map(|i| if (i / 60 + i % 60) % 7 == 0 { [20, 30, 90, 255] } else { [0, 0, 0, 0] }).collect();
        let png = sit_image::encode_png(&sit_image::Rgba::new(60, 20, px).unwrap(), 0).unwrap();
        let places: Vec<Placement> = serde_json::from_str(r#"[{"page":2,"bl":[400,100],"br":[550,100],"tl":[400,150]}]"#).unwrap();
        let out = stamp_pdf(&src, &[&png], &places).unwrap();
        assert_eq!(pages(&out), 2);
        let t = page_texts(&out);
        assert!(t[1].contains("page 2"), "original text still there");
        let d = Document::load_mem(&out).unwrap();
        let p2 = *d.get_pages().get(&2).unwrap();
        let content = String::from_utf8_lossy(&d.get_page_content(p2)).to_string();
        assert!(content.contains("150.0000 0.0000 0.0000 50.0000 400.0000 100.0000 cm /SitSig0 Do"), "{}", content);
        assert!(content.trim_start().starts_with('q'));
        let img = d.objects.values().filter_map(|o| o.as_stream().ok()).find(|s| s.dict.get(b"Subtype").and_then(|t| t.as_name()).ok() == Some(b"Image") && s.dict.has(b"SMask")).expect("image with SMask");
        assert_eq!(img.dict.get(b"Width").unwrap().as_i64().unwrap(), 60);
        // Page 1 untouched.
        let p1 = *d.get_pages().get(&1).unwrap();
        assert!(!String::from_utf8_lossy(&d.get_page_content(p1)).contains("SitSig"));
        assert!(stamp_pdf(&src, &[&png], &serde_json::from_str::<Vec<Placement>>(r#"[{"page":5,"bl":[0,0],"br":[1,0],"tl":[0,1]}]"#).unwrap()).is_err());
        // Stamped again (signed twice): the first picture keeps its own name.
        let again = stamp_pdf(&out, &[&png], &places).unwrap();
        let d = Document::load_mem(&again).unwrap();
        let p2 = *d.get_pages().get(&2).unwrap();
        let content = String::from_utf8_lossy(&d.get_page_content(p2)).to_string();
        assert!(content.contains("/SitSig0 Do") && content.contains("/SitSig1 Do"), "{}", content);
    }

    #[test]
    fn helvetica_widths_and_encoding() {
        assert_eq!(text_width(b"A", false, 1000.0), 667.0);
        assert_eq!(text_width(b"A", true, 1000.0), 722.0);
        assert_eq!(text_width(b" ", false, 1000.0), 278.0);
        let (b, lost) = encode_winansi("Café – €5 “ok”");
        assert!(!lost);
        assert_eq!(b[3], 0xE9);
        assert!(b.contains(&0x80) && b.contains(&0x96) && b.contains(&0x93));
        assert!(encode_winansi("日本").1);
        assert_eq!(pdf_string(b"a(b)\\"), "(a\\(b\\)\\\\)");
        assert_eq!(hex_rgb("#f00"), hex_rgb("#ff0000"));
        assert_eq!(hex_rgb("#FFFFFF"), (1.0, 1.0, 1.0));
    }

    #[test]
    fn page_numbers_follow_the_format_and_range() {
        let src = sample("Report", 4);
        let o: NumberOpts = serde_json::from_str(r#"{"format":"Page {n} of {total}","pages":"2-last"}"#).unwrap();
        let (out, n) = number_pages(&src, &o).unwrap();
        assert_eq!(n, 3);
        let t = page_texts(&out);
        assert!(!t[0].contains("Page 1 of"), "cover not numbered");
        assert!(t[1].contains("Page 1 of 3"), "{}", t[1]);
        assert!(t[3].contains("Page 3 of 3"));
        assert!(t[3].contains("Report - page 4"), "original text kept");
        let huge: NumberOpts = serde_json::from_str(r#"{"format":"{n} of {total}","start":9223372036854775807}"#).unwrap();
        assert!(page_texts(&number_pages(&src, &huge).unwrap().0)[0].contains("999999999999 of 1000000000002"));
        let zero: NumberOpts = serde_json::from_str(r#"{"start":0}"#).unwrap();
        assert!(page_texts(&number_pages(&src, &zero).unwrap().0)[0].contains('0'));
    }

    #[test]
    fn page_numbers_are_upright_on_rotated_pages() {
        // Rotate page 1 by 90 degrees, then number it bottom-right: in displayed terms the
        // number must sit near the bottom-right corner of the rotated page.
        let src = arrange_pdf(&sample("R", 1), &[Arranged { p: 1, r: 90 }]).unwrap();
        let (out, _) = number_pages(&src, &NumberOpts { position: "bottom-right".into(), ..NumberOpts::default() }).unwrap();
        let d = Document::load_mem(&out).unwrap();
        let p = *d.get_pages().get(&1).unwrap();
        let c = String::from_utf8_lossy(&d.get_page_content(p)).to_string();
        // Letter page (612 x 792) rotated: displayed 792 wide, 612 high; frame matrix 0 1 -1 0 612 0.
        assert!(c.contains("0.0000 1.0000 -1.0000 0.0000 612.0000 0.0000 cm"), "{}", c);
        let (w, h, _) = display_frame(&d, p).unwrap();
        assert_eq!((w, h), (792.0, 612.0));
    }

    #[test]
    fn watermark_centre_and_tiled() {
        let src = sample("Draft", 2);
        let (out, lost) = watermark_pdf(&src, &WatermarkOpts::default()).unwrap();
        assert!(!lost);
        let t = page_texts(&out);
        assert!(t[0].contains("CONFIDENTIAL") && t[1].contains("CONFIDENTIAL"));
        assert!(t[0].contains("Draft - page 1"));
        let d = Document::load_mem(&out).unwrap();
        assert!(d.objects.values().any(|o| o.as_dict().map(|x| x.get(b"Type").and_then(|t| t.as_name()).ok() == Some(b"ExtGState")).unwrap_or(false)));
        let tiled = watermark_pdf(&src, &WatermarkOpts { layout: "tiled".into(), text: "COPY".into(), ..WatermarkOpts::default() }).unwrap().0;
        assert!(page_texts(&tiled)[0].matches("COPY").count() >= 6);
        assert!(watermark_pdf(&src, &WatermarkOpts { text: "  ".into(), ..WatermarkOpts::default() }).is_err());
        // A second watermark adds its own resources; the first keeps its font and opacity.
        let twice = watermark_pdf(&out, &WatermarkOpts { text: "AGAIN".into(), opacity: 0.9, ..WatermarkOpts::default() }).unwrap().0;
        let d2 = Document::load_mem(&twice).unwrap();
        let p1 = *d2.get_pages().get(&1).unwrap();
        let res = deref_dict(&d2, page_with_inherited(&d2, p1).unwrap().get(b"Resources").unwrap());
        let gs_names = deref_dict(&d2, res.get(b"ExtGState").unwrap()).len();
        assert_eq!(gs_names, 2, "two watermarks, two graphics states");
        let t2 = page_texts(&twice);
        assert!(t2[0].contains("CONFIDENTIAL") && t2[0].contains("AGAIN"));
        assert!(watermark_pdf(&src, &WatermarkOpts { text: "秘密".into(), ..WatermarkOpts::default() }).unwrap().1, "reports characters it cannot show");
    }

    #[test]
    fn finds_pages_with_missing_content() {
        let src = sample("Whole", 3);
        assert!(unreadable_pages(&Document::load_mem(&src).unwrap()).is_empty());
        // Point page 2 at an object that does not exist, as in a file cut off before it.
        let mut d = Document::load_mem(&src).unwrap();
        let p2 = *d.get_pages().get(&2).unwrap();
        if let Ok(Object::Dictionary(pd)) = d.get_object_mut(p2) {
            pd.set("Contents", Object::Reference((9999, 0)));
        }
        assert_eq!(unreadable_pages(&d), vec![2]);
        // A font that was cut off.
        let mut d = Document::load_mem(&src).unwrap();
        let p3 = *d.get_pages().get(&3).unwrap();
        if let Ok(Object::Dictionary(pd)) = d.get_object_mut(p3) {
            pd.set("Resources", dictionary! { "Font" => Object::Reference((9998, 0)) });
        }
        assert_eq!(damaged_pages(&d), (vec![], vec![3]), "content intact, font missing: incomplete");
        // The content names a font the page does not define.
        let mut d = Document::load_mem(&src).unwrap();
        let p2 = *d.get_pages().get(&2).unwrap();
        if let Ok(Object::Dictionary(pd)) = d.get_object_mut(p2) {
            pd.set("Resources", dictionary! {});
        }
        assert_eq!(damaged_pages(&d), (vec![], vec![2]), "font name used but not defined");
        // No size anywhere up the page tree.
        let mut d = Document::load_mem(&src).unwrap();
        let p1 = *d.get_pages().get(&1).unwrap();
        let parent = d.get_dictionary(p1).unwrap().get(b"Parent").unwrap().as_reference().unwrap();
        for id in [p1, parent] {
            if let Ok(Object::Dictionary(pd)) = d.get_object_mut(id) {
                pd.remove(b"MediaBox");
            }
        }
        assert!(damaged_pages(&d).0.contains(&1), "page with no size");
        // Corrupt compressed content: inflates partly, fails its checksum.
        let mut d = Document::load_mem(&src).unwrap();
        let p1 = *d.get_pages().get(&1).unwrap();
        let cid = d.get_page_contents(p1)[0];
        if let Ok(Object::Stream(st)) = d.get_object_mut(cid) {
            st.set_content(miniz_oxide::deflate::compress_to_vec_zlib(b"BT /F1 12 Tf 72 700 Td (Hello) Tj ET", 6));
            st.dict.set("Filter", Object::Name(b"FlateDecode".to_vec()));
            let n = st.content.len();
            st.content[n - 2] ^= 0xFF; // break the checksum
        }
        assert_eq!(unreadable_pages(&d), vec![1]);
        let v: serde_json::Value = serde_json::from_str(&check_pages(&src)).unwrap();
        assert_eq!(v["pages"], 3);
        assert_eq!(v["unreadable"].as_array().unwrap().len(), 0);
    }

    #[test]
    fn protection_kinds_and_broken_files() {
        use lopdf::encryption::crypt_filters::{Aes256CryptFilter, CryptFilter};
        use lopdf::encryption::{EncryptionState, EncryptionVersion, Permissions};
        let src = sample("Kinds", 1);
        assert_eq!(protection(&src), "none");
        for junk in [&b""[..], b"hello, not a pdf", b"%PDF-1.7 garbage", &src[..src.len() / 2]] {
            assert_eq!(protection(junk), "invalid", "{:?}", String::from_utf8_lossy(&junk[..junk.len().min(20)]));
        }
        assert!(unlock_pdf(b"%PDF-1.4 garbage", "").unwrap_err().contains("could not be read"));
        // Restrictions only: opens with the empty password, printing not allowed.
        let mut doc = Document::load_mem(&src).unwrap();
        let filter: std::sync::Arc<dyn CryptFilter> = std::sync::Arc::new(Aes256CryptFilter);
        let key = [7u8; 32];
        let state = EncryptionState::try_from(EncryptionVersion::V5 {
            encrypt_metadata: true,
            crypt_filters: std::collections::BTreeMap::from([(b"StdCF".to_vec(), filter)]),
            file_encryption_key: &key,
            stream_filter: b"StdCF".to_vec(),
            string_filter: b"StdCF".to_vec(),
            owner_password: "owner-only",
            user_password: "",
            permissions: Permissions::all() - Permissions::PRINTABLE,
        })
        .unwrap();
        doc.encrypt(&state).unwrap();
        let mut restricted = vec![];
        doc.save_to(&mut restricted).unwrap();
        assert!(restricted.windows(8).any(|w| w == b"/Encrypt"));
        assert_eq!(protection(&restricted), "restrictions");
        let freed = unlock_pdf(&restricted, "").unwrap();
        assert_eq!(protection(&freed), "none");
        assert!(!freed.windows(8).any(|w| w == b"/Encrypt"), "written without encryption");
    }

    #[test]
    fn damage_in_a_protected_file_is_found_before_unlocking_repacks_it() {
        let src = sample("Packed", 2);
        let key: Vec<u8> = (0..48u8).collect();
        let locked = protect_pdf(&src, &ProtectOpts { password: "pw".into(), ..ProtectOpts::default() }, &key).unwrap();
        let ok: serde_json::Value = serde_json::from_str(&check_pages_with_password(&locked, "pw")).unwrap();
        assert_eq!((ok["pages"].as_u64(), ok["unreadable"].as_array().unwrap().len()), (Some(2), 0));
    }

    #[test]
    fn protect_then_unlock_round_trip() {
        let src = sample("Secret", 2);
        let key: Vec<u8> = (0..48u8).map(|i| i.wrapping_mul(37).wrapping_add(11)).collect();
        let o = ProtectOpts { password: "open sesame".into(), allow_print: true, ..ProtectOpts::default() };
        let locked = protect_pdf(&src, &o, &key).unwrap();
        assert_eq!(protection(&locked), "password");
        assert_eq!(protection(&locked[..1200]), "invalid", "cut off early");
        assert!(load(&locked, "x").is_err(), "cannot be read without the password");
        assert!(!locked.windows(13).any(|w| w == b"Secret - page"), "text is not visible in the file");
        assert!(unlock_pdf(&locked, "wrong").is_err());
        assert!(unlock_pdf(&locked, "").is_err());
        let open = unlock_pdf(&locked, "open sesame").unwrap();
        assert_eq!(protection(&open), "none");
        assert!(!open.windows(8).any(|w| w == b"/Encrypt"), "written without encryption");
        assert!(page_texts(&open)[1].contains("Secret - page 2"));
        assert!(unlock_pdf(&open, "").is_err(), "nothing to unlock");
        assert!(protect_pdf(&src, &ProtectOpts::default(), &key).is_err(), "password required");
    }
}
