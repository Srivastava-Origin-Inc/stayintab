//! Filling forms: what the person ticks or types must show in every reader, and stay when flattened.

use lopdf::{dictionary, Document, Object, Stream};
use serde_json::json;

/// One page with: a check box that has no drawings, a check-box group whose boxes have their
/// own "on" names, and a text field turned 90 degrees.
fn form() -> Vec<u8> {
    let mut doc = Document::with_version("1.7");
    let pages = doc.new_object_id();
    let page = doc.new_object_id();
    let rect = |r: [i64; 4]| vec![r[0].into(), r[1].into(), r[2].into(), r[3].into()];
    let bare = doc.add_object(dictionary! { "Type" => "Annot", "Subtype" => "Widget", "FT" => "Btn", "T" => Object::string_literal("agree"), "Rect" => rect([50, 700, 64, 714]), "P" => page });
    let on = |doc: &mut Document, name: &str| {
        let s = doc.add_object(Stream::new(dictionary! { "Subtype" => "Form", "BBox" => rect([0, 0, 14, 14]) }, b"0 g 0 0 14 14 re f".to_vec()));
        let off = doc.add_object(Stream::new(dictionary! { "Subtype" => "Form", "BBox" => rect([0, 0, 14, 14]) }, vec![]));
        let mut n = lopdf::Dictionary::new();
        n.set(name.as_bytes().to_vec(), s);
        n.set("Off", off);
        n
    };
    let group = doc.new_object_id();
    let (na, nb) = (on(&mut doc, "Car"), on(&mut doc, "Bike"));
    let wa = doc.add_object(dictionary! { "Type" => "Annot", "Subtype" => "Widget", "Parent" => group, "Rect" => rect([50, 650, 64, 664]), "P" => page, "AS" => "Off", "AP" => dictionary! { "N" => na } });
    let wb = doc.add_object(dictionary! { "Type" => "Annot", "Subtype" => "Widget", "Parent" => group, "Rect" => rect([100, 650, 114, 664]), "P" => page, "AS" => "Off", "AP" => dictionary! { "N" => nb } });
    doc.objects.insert(group, Object::Dictionary(dictionary! { "FT" => "Btn", "T" => Object::string_literal("transport"), "Kids" => vec![wa.into(), wb.into()] }));
    let turned = doc.add_object(dictionary! { "Type" => "Annot", "Subtype" => "Widget", "FT" => "Tx", "T" => Object::string_literal("side"), "Rect" => rect([300, 400, 320, 600]), "P" => page, "MK" => dictionary! { "R" => 90 } });
    let content = doc.add_object(Stream::new(dictionary! {}, vec![]));
    doc.objects.insert(page, Object::Dictionary(dictionary! { "Type" => "Page", "Parent" => pages, "MediaBox" => rect([0, 0, 612, 792]), "Contents" => content, "Annots" => vec![bare.into(), wa.into(), wb.into(), turned.into()] }));
    doc.objects.insert(pages, Object::Dictionary(dictionary! { "Type" => "Pages", "Kids" => vec![page.into()], "Count" => 1 }));
    let acro = doc.add_object(dictionary! { "Fields" => vec![bare.into(), group.into(), turned.into()], "DA" => Object::string_literal("/Helv 0 Tf 0 g") });
    let cat = doc.add_object(dictionary! { "Type" => "Catalog", "Pages" => pages, "AcroForm" => acro });
    doc.trailer.set("Root", cat);
    let mut b = vec![];
    doc.save_to(&mut b).unwrap();
    b
}

/// The widget whose rectangle starts at (x, y).
fn widget_at(d: &Document, x: i64, y: i64) -> lopdf::Dictionary {
    d.objects
        .values()
        .filter_map(|o| o.as_dict().ok())
        .find(|w| w.has(b"P") && w.get(b"Rect").ok().and_then(|r| r.as_array().ok()).map(|a| (a[0].as_i64().ok(), a[1].as_i64().ok())) == Some((Some(x), Some(y))))
        .unwrap()
        .clone()
}

#[test]
fn a_check_box_without_drawings_shows_its_tick() {
    let vals = json!({ "agree": true }).as_object().unwrap().clone();
    let (out, _) = sit_pdf::fill_form(&form(), &vals, false).unwrap();
    let d = Document::load_mem(&out).unwrap();
    let w = widget_at(&d, 50, 700);
    let state = w.get(b"AS").unwrap().as_name().unwrap().to_vec();
    assert_ne!(state, b"Off");
    let n = d.dereference(w.get(b"AP").unwrap()).unwrap().1.as_dict().unwrap().get(b"N").unwrap().clone();
    let n = d.dereference(&n).unwrap().1.as_dict().unwrap().clone();
    let tick = d.get_object(n.get(&state).unwrap().as_reference().unwrap()).unwrap().as_stream().unwrap();
    assert!(!tick.content.is_empty(), "the 'on' state has a drawing");
    // Flattened, the tick is part of the page.
    let (flat, _) = sit_pdf::fill_form(&form(), &vals, true).unwrap();
    let d = Document::load_mem(&flat).unwrap();
    let p = *d.get_pages().get(&1).unwrap();
    assert!(String::from_utf8_lossy(&d.get_page_content(p)).contains(" Do"), "drawn onto the page");
}

#[test]
fn ticking_a_group_turns_on_one_box_not_all() {
    let vals = json!({ "transport": true }).as_object().unwrap().clone();
    let (out, _) = sit_pdf::fill_form(&form(), &vals, false).unwrap();
    let d = Document::load_mem(&out).unwrap();
    assert_eq!(widget_at(&d, 50, 650).get(b"AS").unwrap().as_name().unwrap(), b"Car", "the first box's own value");
    let states: Vec<Vec<u8>> = d.objects.values().filter_map(|o| o.as_dict().ok()).filter(|w| w.has(b"Parent") && w.has(b"AS")).map(|w| w.get(b"AS").unwrap().as_name().unwrap().to_vec()).collect();
    assert_eq!(states.iter().filter(|s| s.as_slice() != b"Off").count(), 1, "{:?}", states.iter().map(|s| String::from_utf8_lossy(s).into_owned()).collect::<Vec<_>>());
    let vals = json!({ "transport": "Bike" }).as_object().unwrap().clone();
    let (out, _) = sit_pdf::fill_form(&form(), &vals, false).unwrap();
    let d = Document::load_mem(&out).unwrap();
    assert_eq!(widget_at(&d, 100, 650).get(b"AS").unwrap().as_name().unwrap(), b"Bike");
}

#[test]
fn a_turned_field_is_drawn_turned() {
    let vals = json!({ "side": "Hello" }).as_object().unwrap().clone();
    let (out, _) = sit_pdf::fill_form(&form(), &vals, false).unwrap();
    let d = Document::load_mem(&out).unwrap();
    let w = widget_at(&d, 300, 400);
    let n = d.dereference(w.get(b"AP").unwrap()).unwrap().1.as_dict().unwrap().get(b"N").unwrap().as_reference().unwrap();
    let st = d.get_object(n).unwrap().as_stream().unwrap();
    let m: Vec<i64> = st.dict.get(b"Matrix").unwrap().as_array().unwrap().iter().map(|o| o.as_i64().unwrap()).collect();
    assert_eq!(m, vec![0, 1, -1, 0, 0, 0]);
    let bbox: Vec<f64> = st.dict.get(b"BBox").unwrap().as_array().unwrap().iter().map(|o| o.as_float().map(|v| v as f64).or_else(|_| o.as_i64().map(|v| v as f64)).unwrap()).collect();
    assert_eq!((bbox[2], bbox[3]), (200.0, 20.0), "laid out along the field's long side");
}

#[test]
fn a_dynamic_xfa_form_is_recognised_and_its_placeholder_field_is_not_offered() {
    // Like Canada's IRCC forms: NeedsRendering, a "Please wait..." page, and only an invisible
    // signature field outside the XFA data.
    let mut doc = Document::with_version("1.7");
    let pages = doc.new_object_id();
    let page = doc.new_object_id();
    let sig = doc.add_object(dictionary! { "Type" => "Annot", "Subtype" => "Widget", "FT" => "Sig", "T" => Object::string_literal("form1[0].SignatureField1[0]"), "Rect" => vec![0.into(), 1.into(), 0.into(), 1.into()], "P" => page });
    let content = doc.add_object(Stream::new(dictionary! {}, b"BT /F1 12 Tf 72 700 Td (Please wait...) Tj ET".to_vec()));
    doc.objects.insert(page, Object::Dictionary(dictionary! { "Type" => "Page", "Parent" => pages, "MediaBox" => vec![0.into(), 0.into(), 612.into(), 792.into()], "Contents" => content, "Annots" => vec![sig.into()] }));
    doc.objects.insert(pages, Object::Dictionary(dictionary! { "Type" => "Pages", "Kids" => vec![page.into()], "Count" => 1 }));
    let xfa = doc.add_object(Stream::new(dictionary! {}, b"<xdp:xdp/>".to_vec()));
    let acro = doc.add_object(dictionary! { "Fields" => vec![sig.into()], "XFA" => xfa });
    let cat = doc.add_object(dictionary! { "Type" => "Catalog", "Pages" => pages, "AcroForm" => acro, "NeedsRendering" => true });
    doc.trailer.set("Root", cat);
    let mut b = vec![];
    doc.save_to(&mut b).unwrap();
    let v = sit_pdf::form_json(&b).unwrap();
    assert_eq!(v["dynamic_xfa"], true);
    assert_eq!(v["fields"].as_array().unwrap().len(), 0, "the invisible signature box is not a field to fill");
}
