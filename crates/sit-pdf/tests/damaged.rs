//! Damaged PDFs from real producers, kept from a study of 903 damaged files (cut-offs at 1-99%
//! and random byte overwrites of PDFs from Chrome, macOS, Ghostscript and this engine), scored
//! against pdf.js on the copy Unlock or Protect would save. Each file here is a case the page
//! check must keep getting right.

use lopdf::Document;
use sit_pdf::{check_pages, damaged_pages, protection};
use std::fs;

fn file(name: &str) -> Vec<u8> {
    fs::read(format!("{}/tests/damaged/{}", env!("CARGO_MANIFEST_DIR"), name)).unwrap()
}

#[test]
fn ghostscript_page_content_overwritten() {
    // Random bytes inside page 4's compressed content: it still inflates in part, so only zlib's
    // checksum shows it. pdf.js loses most of what that page draws.
    let d = Document::load_mem(&file("ghostscript-overwritten.pdf")).unwrap();
    assert_eq!(damaged_pages(&d), (vec![4], vec![]));
}

#[test]
fn macos_file_cut_off_before_its_fonts() {
    // Quartz writes the embedded font at the end: the text of every page survives, the font does
    // not. A note that the pages may look different, not a warning that they are unreadable.
    let d = Document::load_mem(&file("macos-cut-off.pdf")).unwrap();
    assert_eq!(damaged_pages(&d), (vec![], vec![1, 2, 3]));
}

#[test]
fn ghostscript_file_missing_only_its_index() {
    // The last 1% (the cross-reference index) is gone. pdf.js cannot open it, but every object is
    // there: the engine rebuilds it and the saved copy is complete. No warning.
    let b = file("ghostscript-no-index.pdf");
    assert_eq!(protection(&b), "none");
    let v: serde_json::Value = serde_json::from_str(&check_pages(&b)).unwrap();
    assert_eq!(v["pages"], 8);
    assert_eq!(v["unreadable"].as_array().unwrap().len(), 0);
    assert_eq!(v["incomplete"].as_array().unwrap().len(), 0);
}

#[test]
fn protected_file_cut_off_before_its_encryption_entry() {
    // A password-protected file cut off before the /Encrypt entry at its end: it reads as
    // unprotected, but its page is still encrypted, so the content does not inflate.
    let b = file("ghostscript-protected-cut-off.pdf");
    assert_eq!(protection(&b), "none");
    let d = Document::load_mem(&b).unwrap();
    assert_eq!(damaged_pages(&d).0, vec![1]);
}

#[test]
fn page_description_overwritten() {
    // Bytes over page 5's own dictionary: its size and font list are gone, its content is not.
    // The content still draws with a font the page no longer defines, on a page with no size.
    let d = Document::load_mem(&file("page-description-overwritten.pdf")).unwrap();
    assert_eq!(damaged_pages(&d).0, vec![5]);
}

#[test]
fn ghostscript_packed_objects_overwritten() {
    // Bytes inside an object stream, where Ghostscript packs fonts and other small objects. Every
    // page still draws, but pdf.js gets none of the original words back.
    let d = Document::load_mem(&file("ghostscript-packed-objects-overwritten.pdf")).unwrap();
    assert_eq!(damaged_pages(&d).0, (1..=8).collect::<Vec<u32>>());
}
