//! Hostile files must give an answer, not crash or hang the tab.

use lopdf::{dictionary, Document, Object, Stream};

fn one_page(doc: &mut Document, resources: lopdf::Dictionary, annots: Vec<Object>) -> Vec<u8> {
    let pages = doc.new_object_id();
    let content = doc.add_object(Stream::new(dictionary! {}, b"q 10 0 0 10 0 0 cm /Im Do Q".to_vec()));
    let page = doc.add_object(dictionary! { "Type" => "Page", "Parent" => pages, "MediaBox" => vec![0.into(), 0.into(), 100.into(), 100.into()], "Resources" => resources, "Contents" => content, "Annots" => annots });
    doc.objects.insert(pages, Object::Dictionary(dictionary! { "Type" => "Pages", "Kids" => vec![page.into()], "Count" => 1 }));
    let cat = doc.add_object(dictionary! { "Type" => "Catalog", "Pages" => pages });
    doc.trailer.set("Root", cat);
    let mut b = vec![];
    doc.save_to(&mut b).unwrap();
    b
}

#[test]
fn an_image_whose_mask_is_itself() {
    // Its /SMask points back at the image: decoding it used to recurse until the stack overflowed.
    let mut doc = Document::with_version("1.7");
    let id = doc.new_object_id();
    let st = Stream::new(dictionary! { "Type" => "XObject", "Subtype" => "Image", "Width" => 2, "Height" => 2, "ColorSpace" => "DeviceGray", "BitsPerComponent" => 8, "SMask" => id }, vec![0, 255, 255, 0]);
    doc.objects.insert(id, Object::Stream(st));
    let pdf = one_page(&mut doc, dictionary! { "XObject" => dictionary! { "Im" => id } }, vec![]);
    let (zip, report) = sit_pdf::extract_images_pdf(&pdf, 1).unwrap();
    assert!(!zip.is_empty());
    let _ = report;
}

#[test]
fn a_field_tree_that_reuses_its_children() {
    // 30 levels, each node listing the same child twice: 2^30 paths if walked naively.
    let mut doc = Document::with_version("1.7");
    let mut child = doc.add_object(dictionary! { "T" => Object::string_literal("leaf"), "FT" => "Tx", "Subtype" => "Widget", "Rect" => vec![0.into(), 0.into(), 10.into(), 10.into()] });
    for i in 0..30 {
        child = doc.add_object(dictionary! { "T" => Object::string_literal(format!("n{i}")), "Kids" => vec![child.into(), child.into()] });
    }
    let pdf = one_page(&mut doc, dictionary! {}, vec![]);
    let mut d = Document::load_mem(&pdf).unwrap();
    let form = d.add_object(dictionary! { "Fields" => vec![child.into()] });
    let root = d.trailer.get(b"Root").unwrap().as_reference().unwrap();
    d.get_dictionary_mut(root).unwrap().set("AcroForm", form);
    let mut b = vec![];
    d.save_to(&mut b).unwrap();
    let t = std::time::Instant::now();
    let _ = sit_pdf::form_json(&b);
    assert!(t.elapsed().as_secs() < 2, "walked each object once");
}
