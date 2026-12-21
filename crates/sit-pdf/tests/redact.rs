//! Redaction must remove what it hides from the whole file, not just from the page. A test PDF
//! puts a secret in every place a page's content can live or be repeated (from an independent
//! review of the redaction tool), redacts page 1, and searches the output byte by byte,
//! decompressed streams included.

use lopdf::content::{Content, Operation};
use lopdf::{dictionary, Document, Object, Stream, StringFormat};

const JPG: &[u8] = &[
    0xFF, 0xD8, 0xFF, 0xE0, 0, 16, b'J', b'F', b'I', b'F', 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xFF, 0xDB, 0, 67, 0, 8, 6, 6, 7, 6, 5, 8, 7, 7, 7, 9, 9, 8, 10, 12, 20, 13, 12, 11, 11, 12, 25, 18, 19, 15, 20, 29, 26, 31, 30, 29, 26, 28, 28, 32, 36, 46, 39, 32, 34, 44, 35, 28, 28, 40, 55, 41, 44, 48, 49, 52, 52, 52, 31, 39, 57, 61, 56, 50, 60, 46, 51, 52, 50,
    0xFF, 0xC0, 0, 11, 8, 0, 1, 0, 1, 1, 1, 17, 0, 0xFF, 0xC4, 0, 20, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9, 0xFF, 0xC4, 0, 20, 16, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xFF, 0xDA, 0, 8, 1, 1, 0, 0, 63, 0, 0x2A, 0x9F, 0xFF, 0xD9,
];

fn s(t: &str) -> Object { Object::String(t.as_bytes().to_vec(), StringFormat::Literal) }

fn build_pdf() -> Vec<u8> {
    let mut doc = Document::with_version("1.7");
    let pages_id = doc.new_object_id();
    let font = doc.add_object(dictionary!{"Type"=>"Font","Subtype"=>"Type1","BaseFont"=>"Helvetica"});
    // Form XObject with secret text
    let xo = doc.add_object(Stream::new(dictionary!{"Type"=>"XObject","Subtype"=>"Form","BBox"=>vec![0.into(),0.into(),300.into(),50.into()],"Resources"=>dictionary!{"Font"=>dictionary!{"F1"=>font}}}, b"BT /F1 12 Tf 0 0 Td (SECRET_XOBJ) Tj ET".to_vec()));
    // image only used on page1, placed in inherited resources on the Pages node
    let img = doc.add_object(Stream::new(dictionary!{"Type"=>"XObject","Subtype"=>"Image","Width"=>1,"Height"=>1,"ColorSpace"=>"DeviceGray","BitsPerComponent"=>8, "SecretTag"=>s("SECRET_IMG")}, vec![0u8]));
    let content = Content{operations: vec![
        Operation::new("BT", vec![]), Operation::new("Tf", vec!["F1".into(), 12.into()]), Operation::new("Td", vec![50.into(), 700.into()]), Operation::new("Tj", vec![s("SECRET_TEXT")]), Operation::new("ET", vec![]),
        Operation::new("Do", vec!["X1".into()]),
    ]};
    let c1 = doc.add_object(Stream::new(dictionary!{}, content.encode().unwrap()));
    // annotation with contents
    let annot = doc.add_object(dictionary!{"Type"=>"Annot","Subtype"=>"Text","Rect"=>vec![0.into(),0.into(),10.into(),10.into()],"Contents"=>s("SECRET_ANNOT")});
    // hierarchical form field: parent "person" with kid "ssn" whose widget is on page 1
    let parent_field = doc.new_object_id();
    let kid = doc.add_object(dictionary!{"T"=>s("ssn"),"FT"=>"Tx","V"=>s("SECRET_FIELD_NESTED"),"Parent"=>parent_field,"Subtype"=>"Widget","Type"=>"Annot","Rect"=>vec![100.into(),100.into(),200.into(),120.into()]});
    doc.objects.insert(parent_field, Object::Dictionary(dictionary!{"T"=>s("person"),"Kids"=>vec![kid.into()]}));
    // top-level field on page 1 that is also in /CO
    let calc = doc.add_object(dictionary!{"T"=>s("total"),"FT"=>"Tx","V"=>s("SECRET_FIELD_CO"),"Subtype"=>"Widget","Type"=>"Annot","Rect"=>vec![100.into(),200.into(),200.into(),220.into()]});
    let p1 = doc.add_object(dictionary!{"Type"=>"Page","Parent"=>pages_id,"Contents"=>c1,"Annots"=>vec![annot.into(), kid.into(), calc.into()],
        "Resources"=>dictionary!{"Font"=>dictionary!{"F1"=>font},"XObject"=>dictionary!{"X1"=>xo}}});
    let c2 = doc.add_object(Stream::new(dictionary!{}, b"BT /F1 12 Tf 50 700 Td (PUBLIC_PAGE2) Tj ET".to_vec()));
    let p2 = doc.add_object(dictionary!{"Type"=>"Page","Parent"=>pages_id,"Contents"=>c2,"Resources"=>dictionary!{"Font"=>dictionary!{"F1"=>font}}});
    doc.objects.insert(pages_id, Object::Dictionary(dictionary!{"Type"=>"Pages","Kids"=>vec![p1.into(),p2.into()],"Count"=>2,"MediaBox"=>vec![0.into(),0.into(),612.into(),792.into()],
        "Resources"=>dictionary!{"XObject"=>dictionary!{"Im0"=>img}}}));
    // structure tree with ActualText + OBJR to the widget
    let se = doc.add_object(dictionary!{"Type"=>"StructElem","S"=>"P","Pg"=>p1,"ActualText"=>s("SECRET_ACTUALTEXT"),"Alt"=>s("SECRET_ALT"),"K"=>vec![Object::Dictionary(dictionary!{"Type"=>"OBJR","Obj"=>calc,"Pg"=>p1})]});
    let str_root = doc.add_object(dictionary!{"Type"=>"StructTreeRoot","K"=>vec![se.into()]});
    // outline
    let outlines = doc.new_object_id();
    let ol = doc.add_object(dictionary!{"Title"=>s("SECRET_BOOKMARK"),"Parent"=>outlines,"Dest"=>vec![p1.into(),"Fit".into()]});
    doc.objects.insert(outlines, Object::Dictionary(dictionary!{"Type"=>"Outlines","First"=>ol,"Last"=>ol,"Count"=>1}));
    let acro = doc.add_object(dictionary!{"Fields"=>vec![parent_field.into(), calc.into()],"CO"=>vec![calc.into()]});
    let meta = doc.add_object(Stream::new(dictionary!{"Type"=>"Metadata","Subtype"=>"XML"}, b"<x>SECRET_XMP</x>".to_vec()));
    let cat = doc.add_object(dictionary!{ "X"=>0,"Type"=>"Catalog","Pages"=>pages_id,"AcroForm"=>acro,"Outlines"=>outlines,"Metadata"=>meta,"MarkInfo"=>dictionary!{"Marked"=>true}});
    let info = doc.add_object(dictionary!{"Title"=>s("SECRET_INFO")});
    doc.trailer.set("Root", cat);
    doc.trailer.set("Info", info);
    doc.get_dictionary_mut(cat).unwrap().set("StructTreeRoot", str_root);
    let xfa = doc.add_object(Stream::new(dictionary! {}, b"<xfa:datasets><ssn>SECRET_XFA</ssn></xfa:datasets>".to_vec()));
    doc.get_dictionary_mut(acro).unwrap().set("XFA", vec![s("datasets"), xfa.into()]);
    let mut buf = vec![]; doc.save_to(&mut buf).unwrap();
    buf
}


/// A newer revision appended to the file, leaving an old object with a secret behind it.
fn with_old_revision(base: &[u8]) -> Vec<u8> {
    let mut inc = base.to_vec();
    let d = Document::load_mem(base).unwrap();
    let max = d.max_id + 1;
    let t = String::from_utf8_lossy(base).into_owned();
    let i = t.rfind("startxref").unwrap();
    let prev: usize = t[i + 9..].split_whitespace().next().unwrap().parse().unwrap();
    let off = inc.len();
    inc.extend_from_slice(format!("{} 0 obj\n(SECRET_OLDREV)\nendobj\n", max).as_bytes());
    let xref = inc.len();
    let root = d.trailer.get(b"Root").unwrap().as_reference().unwrap();
    let info = d.trailer.get(b"Info").unwrap().as_reference().unwrap();
    inc.extend_from_slice(format!("xref\n{} 1\n{:010} 00000 n \ntrailer\n<< /Size {} /Root {} 0 R /Info {} 0 R /Prev {} >>\nstartxref\n{}\n%%EOF\n", max, off, max + 1, root.0, info.0, prev, xref).as_bytes());
    inc
}

/// Every marker found in the raw bytes or any object (decompressed), independently of the engine.
fn found(bytes: &[u8]) -> Vec<&'static str> {
    let mut hay = String::from_utf8_lossy(bytes).into_owned();
    if let Ok(d) = Document::load_mem(bytes) {
        for o in d.objects.values() {
            match o.as_stream() {
                Ok(st) => {
                    hay += &String::from_utf8_lossy(&st.decompressed_content().unwrap_or_else(|_| st.content.clone()));
                    hay += &format!("{:?}", st.dict);
                }
                Err(_) => hay += &format!("{:?}", o),
            }
        }
    }
    MARKERS.iter().copied().filter(|k| hay.contains(k)).collect()
}

const SECRETS: &[&str] = &["SECRET_TEXT", "SECRET_XOBJ", "SECRET_IMG", "SECRET_ANNOT", "SECRET_FIELD_NESTED", "SECRET_FIELD_CO", "SECRET_ACTUALTEXT", "SECRET_ALT", "SECRET_BOOKMARK", "SECRET_XFA", "SECRET_OLDREV"];
const MARKERS: &[&str] = &["SECRET_TEXT", "SECRET_XOBJ", "SECRET_IMG", "SECRET_ANNOT", "SECRET_FIELD_NESTED", "SECRET_FIELD_CO", "SECRET_ACTUALTEXT", "SECRET_ALT", "SECRET_BOOKMARK", "SECRET_XFA", "SECRET_OLDREV", "SECRET_XMP", "SECRET_INFO", "PUBLIC_PAGE2"];

#[test]
fn redaction_leaves_nothing_of_the_page_anywhere_in_the_file() {
    let input = with_old_revision(&build_pdf());
    assert_eq!(found(&input), MARKERS, "the test file carries every secret");
    let out = sit_pdf::rasterize_pages(&input, &[JPG], &[1], true).unwrap();
    assert_eq!(found(&out), vec!["PUBLIC_PAGE2"], "only the page that was not redacted remains");
    // Keeping document properties keeps exactly those, nothing of the page.
    let kept = sit_pdf::rasterize_pages(&input, &[JPG], &[1], false).unwrap();
    assert_eq!(found(&kept), vec!["SECRET_XMP", "SECRET_INFO", "PUBLIC_PAGE2"]);
}

#[test]
fn the_engine_check_finds_what_is_left() {
    // The check Redact runs on its own output: it must see secrets wherever they are.
    let input = with_old_revision(&build_pdf());
    let terms: Vec<String> = SECRETS.iter().map(|s| s.to_string()).collect();
    let before = sit_pdf::terms_left(&build_pdf(), &terms).unwrap();
    let expect: Vec<String> = SECRETS.iter().filter(|s| **s != "SECRET_OLDREV").map(|s| s.to_lowercase()).collect();
    assert_eq!(before, expect, "found in every place, before redaction");
    let out = sit_pdf::rasterize_pages(&input, &[JPG], &[1], true).unwrap();
    assert!(sit_pdf::terms_left(&out, &terms).unwrap().is_empty());
    assert_eq!(sit_pdf::terms_left(&out, &["public_PAGE2".to_string()]).unwrap(), vec!["public_page2"], "ignores case");
}
