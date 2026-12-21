//! A searchable text layer for scanned pages (OCR), bookmarks, and new form fields.
//!
//! Positions arrive as fractions of the page as displayed (origin top-left), as everywhere else in
//! the workspace, and are turned into each page's own coordinates here, rotation included.

use super::*;
use lopdf::StringFormat;

fn num(x: f64) -> Object {
    Object::Real((x * 1000.0).round() / 1000.0)
}

fn text_string(s: &str) -> Object {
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

/// A displayed rectangle (fractions, origin top-left) as a rectangle in the page's own space.
fn page_rect(pw: f64, ph: f64, m: &[f64; 6], r: &[f64; 4]) -> [f64; 4] {
    let tp = |fx: f64, fy: f64| {
        let (dx, dy) = (fx * pw, ph - fy * ph);
        (m[0] * dx + m[2] * dy + m[4], m[1] * dx + m[3] * dy + m[5])
    };
    let pts = [tp(r[0], r[1]), tp(r[2], r[1]), tp(r[0], r[3]), tp(r[2], r[3])];
    let mut b = [f64::MAX, f64::MAX, f64::MIN, f64::MIN];
    for p in pts {
        b[0] = b[0].min(p.0);
        b[1] = b[1].min(p.1);
        b[2] = b[2].max(p.0);
        b[3] = b[3].max(p.1);
    }
    b
}

fn page_rotation(doc: &Document, pid: ObjectId) -> i64 {
    page_with_inherited(doc, pid)
        .ok()
        .and_then(|d| d.get(b"Rotate").ok().and_then(|o| o.as_i64().ok()))
        .unwrap_or(0)
        .rem_euclid(360)
}

// ---------- OCR: invisible text over the words of a scanned page ----------

#[derive(serde::Deserialize, Debug, Clone, Default)]
#[serde(default)]
pub struct OcrWord {
    /// [x0, y0, x1, y1] as fractions of the page as displayed.
    pub b: [f64; 4],
    pub t: String,
}

#[derive(serde::Deserialize, Debug, Clone, Default)]
#[serde(default)]
pub struct OcrPage {
    pub page: u32,
    pub words: Vec<OcrWord>,
}

/// Adds the recognised words as invisible text (render mode 3), each stretched to its box, so the
/// page can be searched, selected and copied while it looks exactly as before. Returns the file and
/// whether any character had no place in the standard font (it is kept as “?”).
pub fn ocr_layer_pdf(bytes: &[u8], pages: &[OcrPage]) -> Result<(Vec<u8>, bool), String> {
    let mut doc = load(bytes, "The file")?;
    let all = doc.get_pages();
    let font = doc.add_object(dictionary! { "Type" => "Font", "Subtype" => "Type1", "BaseFont" => "Helvetica", "Encoding" => "WinAnsiEncoding" });
    let fname = format!("SitOcr{}", font.0);
    let mut lost = false;
    for pg in pages {
        if pg.words.is_empty() {
            continue;
        }
        let pid = *all.get(&pg.page).ok_or(format!("Page {} does not exist.", pg.page))?;
        let (pw, ph, _) = display_frame(&doc, pid)?;
        let mut s = String::from("BT 3 Tr\n");
        for w in &pg.words {
            let (enc, l) = encode_winansi(w.t.trim());
            // A word the standard font cannot hold is left out rather than written as "?",
            // which would make search find wrong matches.
            if l {
                lost = true;
                continue;
            }
            if enc.is_empty() {
                continue;
            }
            let (x0, x1) = (w.b[0].min(w.b[2]) * pw, w.b[0].max(w.b[2]) * pw);
            let (top, bottom) = (ph - w.b[1].min(w.b[3]) * ph, ph - w.b[1].max(w.b[3]) * ph);
            let hgt = (top - bottom).max(1.0);
            let size = hgt;
            let natural = text_width(&enc, false, size).max(0.1);
            let tz = ((x1 - x0) / natural * 100.0).clamp(10.0, 1000.0);
            // The baseline about a fifth of the box up, where descenders end.
            s += &format!("/{} {:.2} Tf {:.2} Tz 1 0 0 1 {:.2} {:.2} Tm {} Tj\n", fname, size, tz, x0, bottom + hgt * 0.2, pdf_string(&enc));
        }
        s += "ET";
        overlay(&mut doc, pid, &s, &[(b"Font", &fname, font.into())], false)?;
    }
    Ok((save(&mut doc)?, lost))
}

// ---------- Bookmarks ----------

#[derive(serde::Deserialize, Debug, Clone, Default)]
#[serde(default)]
pub struct Bookmark {
    pub title: String,
    pub page: u32,
    /// 0 for a top-level bookmark, 1 for one under the previous top-level one.
    pub level: u8,
}

/// Replaces the document's bookmarks (outline) with these, and opens the file with them showing.
pub fn set_outline_pdf(bytes: &[u8], marks: &[Bookmark]) -> Result<Vec<u8>, String> {
    let mut doc = load(bytes, "The file")?;
    let pages = doc.get_pages();
    let root = doc.new_object_id();
    // Top-level items with their children.
    let mut tree: Vec<(ObjectId, &Bookmark, Vec<(ObjectId, &Bookmark)>)> = vec![];
    for b in marks {
        if b.title.trim().is_empty() {
            continue;
        }
        if !pages.contains_key(&b.page) {
            return Err(format!("A bookmark points to page {}, which does not exist.", b.page));
        }
        let id = doc.new_object_id();
        match tree.last_mut() {
            Some(last) if b.level > 0 => last.2.push((id, b)),
            _ => tree.push((id, b, vec![])),
        }
    }
    let item = |doc: &Document, b: &Bookmark, parent: ObjectId| -> Dictionary {
        dictionary! {
            "Title" => text_string(&b.title.trim().chars().take(300).collect::<String>()),
            "Parent" => parent,
            "Dest" => vec![Object::Reference(*doc.get_pages().get(&b.page).unwrap()), "Fit".into()],
        }
    };
    let link = |d: &mut Dictionary, list: &[ObjectId], i: usize| {
        if i > 0 {
            d.set("Prev", list[i - 1]);
        }
        if i + 1 < list.len() {
            d.set("Next", list[i + 1]);
        }
    };
    let tops: Vec<ObjectId> = tree.iter().map(|t| t.0).collect();
    let mut total = 0i64;
    for (i, (id, b, kids)) in tree.iter().enumerate() {
        let mut d = item(&doc, b, root);
        link(&mut d, &tops, i);
        let kid_ids: Vec<ObjectId> = kids.iter().map(|k| k.0).collect();
        for (j, (kid, kb)) in kids.iter().enumerate() {
            let mut kd = item(&doc, kb, *id);
            link(&mut kd, &kid_ids, j);
            doc.objects.insert(*kid, Object::Dictionary(kd));
        }
        if !kid_ids.is_empty() {
            d.set("First", kid_ids[0]);
            d.set("Last", *kid_ids.last().unwrap());
            d.set("Count", kid_ids.len() as i64);
        }
        total += 1 + kid_ids.len() as i64;
        doc.objects.insert(*id, Object::Dictionary(d));
    }
    let cat_id = doc.trailer.get(b"Root").and_then(|o| o.as_reference()).map_err(|_| "The file has no document catalog.".to_string())?;
    if tops.is_empty() {
        if let Ok(c) = doc.get_dictionary_mut(cat_id) {
            c.remove(b"Outlines");
        }
        return save(&mut doc);
    }
    doc.objects.insert(root, Object::Dictionary(dictionary! { "Type" => "Outlines", "First" => tops[0], "Last" => *tops.last().unwrap(), "Count" => total }));
    let c = doc.get_dictionary_mut(cat_id).map_err(|e| e.to_string())?;
    c.set("Outlines", root);
    c.set("PageMode", "UseOutlines");
    save(&mut doc)
}

// ---------- New form fields ----------

#[derive(serde::Deserialize, Debug, Clone, Default)]
#[serde(default)]
pub struct NewField {
    pub page: u32,
    /// "text", "multiline", "date", "checkbox" or "dropdown".
    pub kind: String,
    pub name: String,
    /// [x0, y0, x1, y1] as fractions of the page as displayed.
    pub rect: [f64; 4],
    pub options: Vec<String>,
    pub required: bool,
}

/// Adds fillable fields to a PDF, keeping any form it already has. Field names are made unique.
pub fn add_fields_pdf(bytes: &[u8], fields: &[NewField]) -> Result<Vec<u8>, String> {
    if fields.is_empty() {
        return Err("Add a field first.".into());
    }
    let mut doc = load(bytes, "The file")?;
    let pages = doc.get_pages();
    let cat_id = doc.trailer.get(b"Root").and_then(|o| o.as_reference()).map_err(|_| "The file has no document catalog.".to_string())?;
    // The form, made if missing; a direct AcroForm dictionary is moved to its own object.
    let form_id = match doc.get_dictionary(cat_id).map_err(|e| e.to_string())?.get(b"AcroForm").ok().cloned() {
        Some(Object::Reference(r)) => r,
        Some(Object::Dictionary(d)) => doc.add_object(d),
        _ => doc.add_object(dictionary! { "Fields" => Vec::<Object>::new() }),
    };
    doc.get_dictionary_mut(cat_id).map_err(|e| e.to_string())?.set("AcroForm", form_id);
    let helv = doc.add_object(dictionary! { "Type" => "Font", "Subtype" => "Type1", "BaseFont" => "Helvetica", "Encoding" => "WinAnsiEncoding" });
    let zadb = doc.add_object(dictionary! { "Type" => "Font", "Subtype" => "Type1", "BaseFont" => "ZapfDingbats" });
    // Names already used, so new ones never collide.
    let mut used: HashSet<Vec<u8>> = HashSet::new();
    if let Ok(Object::Array(fs)) = doc.get_dictionary(form_id).map_err(|e| e.to_string())?.get(b"Fields").cloned().map(|o| match o {
        Object::Reference(r) => doc.get_object(r).cloned().unwrap_or(Object::Null),
        x => x,
    }) {
        for f in fs {
            if let Ok(r) = f.as_reference() {
                if let Ok(Object::String(t, _)) = doc.get_dictionary(r).and_then(|d| d.get(b"T")).cloned() {
                    used.insert(t);
                }
            }
        }
    }
    let mut new_ids = vec![];
    for (i, f) in fields.iter().enumerate() {
        let pid = *pages.get(&f.page).ok_or(format!("Page {} does not exist.", f.page))?;
        let (pw, ph, m) = display_frame(&doc, pid)?;
        let r = page_rect(pw, ph, &m, &f.rect);
        let (w, h) = (r[2] - r[0], r[3] - r[1]);
        if w < 4.0 || h < 4.0 {
            return Err(format!("Field {} is too small.", i + 1));
        }
        let rot = page_rotation(&doc, pid);
        // The box as the reader sees it is upright; on a turned page its own width and height swap.
        let (bw, bh) = if rot == 90 || rot == 270 { (h, w) } else { (w, h) };
        let base: String = {
            let b: String = f.name.trim().chars().filter(|c| c.is_ascii_alphanumeric() || " _-.".contains(*c)).collect::<String>().replace('.', "_");
            if b.trim().is_empty() { format!("field_{}", i + 1) } else { b.trim().to_string() }
        };
        let mut name = base.clone();
        let mut k = 2;
        while used.contains(name.as_bytes()) {
            name = format!("{}_{}", base, k);
            k += 1;
        }
        used.insert(name.as_bytes().to_vec());
        let size = if f.kind == "multiline" { 11.0 } else { (bh * 0.6).clamp(6.0, 12.0) };
        let border = |extra: &str| format!("q 0.96 0.97 1 rg 0 0 {bw:.2} {bh:.2} re f 0.45 0.5 0.6 RG 0.8 w 0.4 0.4 {:.2} {:.2} re S Q\n{extra}", bw - 0.8, bh - 0.8);
        let mut d = dictionary! {
            "Type" => "Annot", "Subtype" => "Widget", "F" => 4, "P" => pid,
            "Rect" => vec![num(r[0]), num(r[1]), num(r[2]), num(r[3])],
            "T" => Object::String(name.as_bytes().to_vec(), StringFormat::Literal),
            "MK" => dictionary! { "BC" => vec![num(0.45), num(0.5), num(0.6)], "BG" => vec![num(0.96), num(0.97), num(1.0)], "R" => rot },
        };
        if f.required {
            d.set("Ff", 2);
        }
        let form_xobj = |doc: &mut Document, content: String, res: Dictionary| {
            doc.add_object(Stream::new(dictionary! { "Type" => "XObject", "Subtype" => "Form", "BBox" => vec![0.into(), 0.into(), num(bw), num(bh)], "Matrix" => rot_matrix(rot, bw, bh), "Resources" => res }, content.into_bytes()))
        };
        match f.kind.as_str() {
            "text" | "multiline" | "date" => {
                d.set("FT", "Tx");
                d.set("DA", Object::String(format!("/Helv {} Tf 0 g", if f.kind == "multiline" { 0.0 } else { size }).into_bytes(), StringFormat::Literal));
                if f.kind == "multiline" {
                    d.set("Ff", if f.required { 2 | 4096 } else { 4096 });
                }
                if f.kind == "date" {
                    d.set("TU", text_string("Date"));
                }
                let ap = form_xobj(&mut doc, border(""), dictionary! { "Font" => dictionary! { "Helv" => helv } });
                d.set("AP", dictionary! { "N" => ap });
            }
            "dropdown" => {
                let opts: Vec<Object> = f.options.iter().map(|o| o.trim()).filter(|o| !o.is_empty()).map(text_string).collect();
                if opts.is_empty() {
                    return Err(format!("The dropdown “{}” needs at least one choice.", name));
                }
                d.set("FT", "Ch");
                d.set("Ff", if f.required { 131072 | 2 } else { 131072 });
                d.set("Opt", opts);
                d.set("DA", Object::String(format!("/Helv {} Tf 0 g", size).into_bytes(), StringFormat::Literal));
                let ap = form_xobj(&mut doc, border(""), dictionary! { "Font" => dictionary! { "Helv" => helv } });
                d.set("AP", dictionary! { "N" => ap });
            }
            "checkbox" => {
                d.set("FT", "Btn");
                d.set("V", "Off");
                d.set("AS", "Off");
                d.set("DA", Object::String(b"/ZaDb 0 Tf 0 g".to_vec(), StringFormat::Literal));
                if let Ok(Object::Dictionary(mk)) = d.get_mut(b"MK") {
                    mk.set("CA", Object::String(b"4".to_vec(), StringFormat::Literal));
                }
                let s = bw.min(bh);
                let tick = format!("q 0 g BT /ZaDb {:.2} Tf {:.2} {:.2} Td (4) Tj ET Q", s * 0.8, (bw - s * 0.8 * 0.846) / 2.0, (bh - s * 0.8 * 0.7) / 2.0);
                let res = || dictionary! { "Font" => dictionary! { "ZaDb" => zadb } };
                let on = form_xobj(&mut doc, border(&tick), res());
                let off = form_xobj(&mut doc, border(""), res());
                d.set("AP", dictionary! { "N" => dictionary! { "Yes" => on, "Off" => off } });
            }
            k => return Err(format!("Unknown field: {}", k)),
        }
        let id = doc.add_object(d);
        add_annot_to(&mut doc, pid, id)?;
        new_ids.push(Object::Reference(id));
    }
    // Fields, default appearance and fonts on the form.
    let mut form = doc.get_dictionary(form_id).map_err(|e| e.to_string())?.clone();
    let mut list = match form.get(b"Fields").cloned() {
        Ok(Object::Array(a)) => a,
        Ok(Object::Reference(r)) => doc.get_object(r).ok().and_then(|o| o.as_array().ok().cloned()).unwrap_or_default(),
        _ => vec![],
    };
    list.extend(new_ids);
    form.set("Fields", list);
    let mut dr = match form.get(b"DR") {
        Ok(Object::Dictionary(d)) => d.clone(),
        Ok(Object::Reference(r)) => doc.get_dictionary(*r).cloned().unwrap_or_default(),
        _ => Dictionary::new(),
    };
    let mut fonts = match dr.get(b"Font") {
        Ok(Object::Dictionary(d)) => d.clone(),
        Ok(Object::Reference(r)) => doc.get_dictionary(*r).cloned().unwrap_or_default(),
        _ => Dictionary::new(),
    };
    if !fonts.has(b"Helv") {
        fonts.set("Helv", helv);
    }
    if !fonts.has(b"ZaDb") {
        fonts.set("ZaDb", zadb);
    }
    dr.set("Font", fonts);
    form.set("DR", dr);
    if !form.has(b"DA") {
        form.set("DA", Object::String(b"/Helv 0 Tf 0 g".to_vec(), StringFormat::Literal));
    }
    // Readers draw text fields' contents from the value as it changes.
    form.set("NeedAppearances", true);
    doc.objects.insert(form_id, Object::Dictionary(form));
    save(&mut doc)
}

/// The matrix that turns a field's upright appearance with the page.
fn rot_matrix(rot: i64, bw: f64, bh: f64) -> Vec<Object> {
    let m = match rot {
        90 => [0.0, 1.0, -1.0, 0.0, bh, 0.0],
        180 => [-1.0, 0.0, 0.0, -1.0, bw, bh],
        270 => [0.0, -1.0, 1.0, 0.0, 0.0, bw],
        _ => [1.0, 0.0, 0.0, 1.0, 0.0, 0.0],
    };
    m.iter().map(|&v| num(v)).collect()
}

fn add_annot_to(doc: &mut Document, pid: ObjectId, aid: ObjectId) -> Result<(), String> {
    let existing = doc.get_dictionary(pid).map_err(|e| e.to_string())?.get(b"Annots").ok().cloned();
    let mut arr = match existing {
        Some(Object::Reference(r)) => doc.get_object(r).ok().and_then(|o| o.as_array().ok().cloned()).unwrap_or_default(),
        Some(Object::Array(a)) => a,
        _ => vec![],
    };
    arr.push(Object::Reference(aid));
    doc.get_dictionary_mut(pid).map_err(|e| e.to_string())?.set("Annots", arr);
    Ok(())
}

// ---------- wasm ----------

#[wasm_bindgen]
pub fn ocr_layer(bytes: &[u8], pages_json: &str) -> Result<Vec<u8>, JsError> {
    let pages: Vec<OcrPage> = serde_json::from_str(pages_json).map_err(|e| JsError::new(&e.to_string()))?;
    ocr_layer_pdf(bytes, &pages).map(|(b, _)| b).map_err(js)
}

#[wasm_bindgen]
pub fn set_outline(bytes: &[u8], marks_json: &str) -> Result<Vec<u8>, JsError> {
    let marks: Vec<Bookmark> = serde_json::from_str(marks_json).map_err(|e| JsError::new(&e.to_string()))?;
    set_outline_pdf(bytes, &marks).map_err(js)
}

#[wasm_bindgen]
pub fn add_fields(bytes: &[u8], fields_json: &str) -> Result<Vec<u8>, JsError> {
    let fields: Vec<NewField> = serde_json::from_str(fields_json).map_err(|e| JsError::new(&e.to_string()))?;
    add_fields_pdf(bytes, &fields).map_err(js)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ocr_text_is_searchable() {
        let pdf = sample_scan_pdf(1);
        let before = page_texts_of(&pdf);
        let words = vec![OcrWord { b: [0.1, 0.1, 0.3, 0.13], t: "Invoice".into() }, OcrWord { b: [0.32, 0.1, 0.5, 0.13], t: "Total".into() }];
        let (out, lost) = ocr_layer_pdf(&pdf, &[OcrPage { page: 1, words }]).unwrap();
        assert!(!lost);
        let (_, lost) = ocr_layer_pdf(&pdf, &[OcrPage { page: 1, words: vec![OcrWord { b: [0.1, 0.2, 0.3, 0.23], t: "नमस्ते".into() }] }]).unwrap();
        assert!(lost, "a word the font cannot hold is reported and left out");
        let after = page_texts_of(&out);
        assert!(!before[0].contains("Invoice") && after[0].contains("Invoice") && after[0].contains("Total"), "{:?}", after);
    }

    fn page_texts_of(b: &[u8]) -> Vec<String> {
        let d = Document::load_mem(b).unwrap();
        let n = d.get_pages().len() as u32;
        (1..=n).map(|p| d.extract_text(&[p]).unwrap_or_default()).collect()
    }

    #[test]
    fn bookmarks_nest_and_point_to_pages() {
        let pdf = sample("B", 4);
        let marks = vec![
            Bookmark { title: "Application".into(), page: 1, level: 0 },
            Bookmark { title: "Passport – copy".into(), page: 2, level: 1 },
            Bookmark { title: "Proof of funds".into(), page: 4, level: 0 },
        ];
        let out = set_outline_pdf(&pdf, &marks).unwrap();
        let d = Document::load_mem(&out).unwrap();
        let cat = d.catalog().unwrap();
        let root = d.get_dictionary(cat.get(b"Outlines").unwrap().as_reference().unwrap()).unwrap();
        assert_eq!(root.get(b"Count").unwrap().as_i64().unwrap(), 3);
        let first = d.get_dictionary(root.get(b"First").unwrap().as_reference().unwrap()).unwrap();
        assert!(first.get(b"First").is_ok(), "the child is nested");
        assert!(set_outline_pdf(&pdf, &[Bookmark { title: "X".into(), page: 9, level: 0 }]).is_err());
    }

    #[test]
    fn new_fields_can_be_filled() {
        let pdf = sample("F", 2);
        let fields = vec![
            NewField { page: 1, kind: "text".into(), name: "Full name".into(), rect: [0.1, 0.3, 0.5, 0.34], ..Default::default() },
            NewField { page: 1, kind: "checkbox".into(), name: "agree".into(), rect: [0.1, 0.4, 0.13, 0.42], ..Default::default() },
            NewField { page: 2, kind: "dropdown".into(), name: "Country".into(), rect: [0.1, 0.3, 0.4, 0.34], options: vec!["Canada".into(), "India".into()], ..Default::default() },
            NewField { page: 2, kind: "text".into(), name: "Full name".into(), rect: [0.1, 0.5, 0.5, 0.54], ..Default::default() },
        ];
        let out = add_fields_pdf(&pdf, &fields).unwrap();
        let form = form_json(&out).unwrap();
        let names: Vec<String> = form["fields"].as_array().unwrap().iter().map(|f| f["name"].as_str().unwrap().to_string()).collect();
        assert_eq!(names, vec!["Full name", "agree", "Country", "Full name_2"]);
        let mut v = serde_json::Map::new();
        v.insert("Full name".into(), "Jordan Lee".into());
        v.insert("agree".into(), true.into());
        v.insert("Country".into(), "India".into());
        let (filled, _) = fill_form(&out, &v, true).unwrap();
        // Flattened appearances are form XObjects: look through every stream.
        let d = Document::load_mem(&filled).unwrap();
        let text: String = d.objects.values().filter_map(|o| o.as_stream().ok()).map(|st| String::from_utf8_lossy(&st.decompressed_content().unwrap_or_else(|_| st.content.clone())).into_owned()).collect();
        assert!(text.contains("(Jordan Lee)") && text.contains("(India)"), "values drawn");
        assert!(d.catalog().unwrap().get(b"AcroForm").is_err(), "flattened");
    }

    #[test]
    fn new_fields_survive_compress_numbers_and_password() {
        let pdf = sample("S", 1);
        let out = add_fields_pdf(&pdf, &[NewField { page: 1, kind: "text".into(), name: "a".into(), rect: [0.1, 0.3, 0.5, 0.34], ..Default::default() }]).unwrap();
        let (out, _) = number_pages(&out, &NumberOpts::default()).unwrap();
        let (out, _) = compress_pdf(&out, &CompressOpts { max_px: 600, quality: 30, ..Default::default() }).unwrap();
        let opts = ProtectOpts { password: "pw".into(), owner_password: String::new(), allow_print: true, allow_copy: true, allow_edit: false };
        let open = unlock_pdf(&protect_pdf(&out, &opts, &[3u8; 48]).unwrap(), "pw").unwrap();
        assert_eq!(form_json(&open).unwrap()["fields"].as_array().unwrap().len(), 1);
    }

    #[test]
    fn bates_numbers_are_padded() {
        let pdf = sample("N", 2);
        let (big, _) = number_pages(&pdf, &NumberOpts { format: "X{n}".into(), start: 150_000, pad: 6, ..NumberOpts::default() }).unwrap();
        assert!(Document::load_mem(&big).unwrap().extract_text(&[2]).unwrap().contains("X150001"));
        let (out, _) = number_pages(&pdf, &NumberOpts { format: "ABC{n}".into(), start: 41, pad: 6, ..NumberOpts::default() }).unwrap();
        let t = Document::load_mem(&out).unwrap().extract_text(&[2]).unwrap();
        assert!(t.contains("ABC000042"), "{}", t);
    }
}
