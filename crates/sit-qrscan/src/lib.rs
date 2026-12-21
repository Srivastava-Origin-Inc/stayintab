//! QR code reader for the QR scanner page: finds and decodes every QR code in a picture.
//!
//! Its own engine, so the QR generator page does not carry the decoder (rqrr). It links the
//! generator crate too, whose `generate` export the scanner page uses to draw its sample code.

use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

// The generator's wasm export (`generate`) is part of this engine as well.
pub use sit_qr;

// ---------- Reading QR codes from a picture ----------

fn decode_gray(gray: &[u8], w: usize, h: usize) -> Vec<(String, [[i32; 2]; 4])> {
    let mut img = rqrr::PreparedImage::prepare_from_greyscale(w, h, |x, y| gray[y * w + x]);
    img.detect_grids()
        .into_iter()
        .filter_map(|g| {
            let b = g.bounds;
            g.decode().ok().map(|(_, text)| (text, [[b[0].x, b[0].y], [b[1].x, b[1].y], [b[2].x, b[2].y], [b[3].x, b[3].y]]))
        })
        .collect()
}

/// Every QR code found in an RGBA picture: the text and the corners (in picture pixels).
/// Large photos are scaled down first, and light-on-dark codes are tried inverted.
pub fn scan_json(rgba: &[u8], w: usize, h: usize) -> Value {
    if w == 0 || h == 0 || rgba.len() != w * h * 4 {
        return json!({ "ok": false, "error": "Pixel data does not match the size." });
    }
    let gray: Vec<u8> = rgba.chunks_exact(4).map(|p| ((p[0] as u32 * 299 + p[1] as u32 * 587 + p[2] as u32 * 114) / 1000) as u8).collect();
    let mut tries: Vec<(Vec<u8>, usize, usize, f32)> = vec![];
    let long = w.max(h);
    for target in [1600usize, 1000, 600] {
        if long > target {
            let k = target as f32 / long as f32;
            let (sw, sh) = (((w as f32) * k).round().max(1.0) as usize, ((h as f32) * k).round().max(1.0) as usize);
            let mut small = vec![0u8; sw * sh];
            for y in 0..sh {
                for x in 0..sw {
                    let (x0, x1) = (x * w / sw, ((x + 1) * w / sw).max(x * w / sw + 1));
                    let (y0, y1) = (y * h / sh, ((y + 1) * h / sh).max(y * h / sh + 1));
                    let (mut s, mut n) = (0u32, 0u32);
                    for yy in y0..y1 {
                        for xx in x0..x1 {
                            s += gray[yy * w + xx] as u32;
                            n += 1;
                        }
                    }
                    small[y * sw + x] = (s / n) as u8;
                }
            }
            tries.push((small, sw, sh, 1.0 / k));
        }
    }
    if long <= 2400 {
        tries.insert(0, (gray.clone(), w, h, 1.0));
    }
    for (g, sw, sh, scale) in &tries {
        for invert in [false, true] {
            let g2: Vec<u8> = if invert { g.iter().map(|v| 255 - v).collect() } else { g.clone() };
            let found = decode_gray(&g2, *sw, *sh);
            if !found.is_empty() {
                let codes: Vec<Value> = found
                    .into_iter()
                    .map(|(text, b)| json!({ "text": text, "corners": b.iter().map(|p| [(p[0] as f32 * scale).round(), (p[1] as f32 * scale).round()]).collect::<Vec<_>>(), "inverted": invert }))
                    .collect();
                return json!({ "ok": true, "codes": codes });
            }
        }
    }
    json!({ "ok": true, "codes": [] })
}

#[wasm_bindgen]
pub fn scan(rgba: &[u8], width: u32, height: u32) -> String {
    scan_json(rgba, width as usize, height as usize).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    use sit_qr::{generate_json, Input, Style};

    /// Draws a generated code into an RGBA picture: placed in a larger photo-like scene, scaled up.
    fn picture_of(text: &str, invert: bool) -> (Vec<u8>, usize, usize) {
        let v = generate_json(&Input { kind: "text".into(), text: text.into(), ..Default::default() }, &Style::default());
        let rows: Vec<String> = v["rows"].as_array().unwrap().iter().map(|r| r.as_str().unwrap().to_string()).collect();
        let n = rows.len();
        let (w, h, scale, ox, oy) = (900usize, 700usize, 8usize, 250usize, 150usize);
        let mut px = vec![0u8; w * h * 4];
        for y in 0..h {
            for x in 0..w {
                let bg = (120 + (x * 60 / w) + (y * 40 / h)) as u8; // a gradient "table"
                let mut v = bg;
                let (qx, qy) = (x as i64 - ox as i64, y as i64 - oy as i64);
                let side = ((n + 8) * scale) as i64;
                if qx >= 0 && qy >= 0 && qx < side && qy < side {
                    let (mx, my) = (qx as usize / scale, qy as usize / scale);
                    let dark = mx >= 4 && my >= 4 && mx < n + 4 && my < n + 4 && rows[my - 4].as_bytes()[mx - 4] == b'1';
                    v = if dark != invert { 20 } else { 245 };
                }
                px[(y * w + x) * 4..(y * w + x) * 4 + 4].copy_from_slice(&[v, v, v, 255]);
            }
        }
        (px, w, h)
    }

    #[test]
    fn scans_codes_in_a_picture() {
        let (px, w, h) = picture_of("https://stayintab.com/qr-code-generator/", false);
        let v = scan_json(&px, w, h);
        assert_eq!(v["codes"][0]["text"], "https://stayintab.com/qr-code-generator/", "{}", v);
        let (px, w, h) = picture_of("dark mode", true);
        let v = scan_json(&px, w, h);
        assert_eq!(v["codes"][0]["text"], "dark mode");
        assert_eq!(v["codes"][0]["inverted"], true);
        let blank = vec![200u8; 300 * 200 * 4];
        assert_eq!(scan_json(&blank, 300, 200)["codes"].as_array().unwrap().len(), 0);
    }
}
