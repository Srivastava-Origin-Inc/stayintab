//! Face detection for the Blur image tool, run entirely in the browser.
//!
//! The model is "version-RFB-640" from Ultra-Light-Fast-Generic-Face-Detector-1MB by Linzaer
//! (MIT License; see model/NOTICE.txt). It is compiled into this WebAssembly module, so the page
//! fetches nothing at run time. It looks at a 640 × 480 copy of the picture and returns face
//! boxes with a confidence score. Large pictures are also searched in overlapping tiles, so faces
//! that are small in a group photo are not lost when the picture is shrunk.

use serde::{Deserialize, Serialize};
use serde_json::json;
use std::cell::RefCell;
use tract_onnx::prelude::*;
use wasm_bindgen::prelude::*;

static MODEL: &[u8] = include_bytes!("../model/version-RFB-640.onnx");
const W: usize = 640;
const H: usize = 480;

type Plan = SimplePlan<TypedFact, Box<dyn TypedOp>, Graph<TypedFact, Box<dyn TypedOp>>>;

thread_local! {
    static PLAN: RefCell<Option<Plan>> = const { RefCell::new(None) };
}

fn plan() -> Result<(), String> {
    PLAN.with(|p| {
        if p.borrow().is_some() {
            return Ok(());
        }
        let m = tract_onnx::onnx()
            .model_for_read(&mut std::io::Cursor::new(MODEL))
            .and_then(|m| m.with_input_fact(0, f32::fact([1, 3, H, W]).into()))
            .and_then(|m| m.into_optimized())
            .and_then(|m| m.into_runnable())
            .map_err(|e| format!("Could not load the face model: {:?}", e))?;
        *p.borrow_mut() = Some(m);
        Ok(())
    })
}

/// A face: box corners in picture pixels and the model's confidence (0–1).
#[derive(Serialize, Debug, Clone, Copy)]
pub struct Face {
    pub x0: f32,
    pub y0: f32,
    pub x1: f32,
    pub y1: f32,
    pub score: f32,
}

#[derive(Deserialize, Debug, Clone)]
#[serde(default)]
pub struct Opts {
    /// Minimum confidence, 0–1. The model's authors use 0.7.
    pub threshold: f32,
    /// Also search overlapping tiles of large pictures (finds small faces in group photos).
    pub tiles: bool,
}

impl Default for Opts {
    fn default() -> Self {
        Opts { threshold: 0.7, tiles: true }
    }
}

/// How an area of `sw` × `sh` pixels fits the model's 640 × 480 input without changing its shape:
/// the scale, the size it takes, and where it sits (centred; the rest is padded).
fn letterbox(sw: usize, sh: usize) -> (f32, usize, usize, usize, usize) {
    let scale = (W as f32 / sw as f32).min(H as f32 / sh as f32);
    let cw = ((sw as f32 * scale).round() as usize).clamp(1, W);
    let ch = ((sh as f32 * scale).round() as usize).clamp(1, H);
    (scale, cw, ch, (W - cw) / 2, (H - ch) / 2)
}

/// Run the model on the area (sx, sy, sw, sh) of the picture, scaled to fit 640 × 480 with its
/// shape kept (padded with neutral grey). Stretching it to fill the input squashed faces in
/// portrait and wide pictures, and the model, trained on undistorted faces, missed them.
/// Returns faces in picture pixels.
fn run_area(rgba: &[u8], w: usize, h: usize, area: [usize; 4], threshold: f32) -> Result<Vec<Face>, String> {
    let [sx, sy, sw, sh] = area;
    let (scale, cw, ch, ox0, oy0) = letterbox(sw, sh);
    // Padding is 0, which is mid-grey after the model's normalisation.
    let mut input = vec![0f32; 3 * W * H];
    // Each input pixel is the mean of the source pixels it covers (at least one).
    for oy in oy0..oy0 + ch {
        let ry = oy - oy0;
        let y0 = sy + ry * sh / ch;
        let y1 = (sy + (ry + 1) * sh / ch).max(y0 + 1).min(h);
        for ox in ox0..ox0 + cw {
            let rx = ox - ox0;
            let x0 = sx + rx * sw / cw;
            let x1 = (sx + (rx + 1) * sw / cw).max(x0 + 1).min(w);
            let mut acc = [0u32; 3];
            let mut n = 0u32;
            for y in y0..y1 {
                let row = &rgba[(y * w + x0) * 4..(y * w + x1) * 4];
                for p in row.chunks_exact(4) {
                    acc[0] += p[0] as u32;
                    acc[1] += p[1] as u32;
                    acc[2] += p[2] as u32;
                    n += 1;
                }
            }
            for c in 0..3 {
                input[c * W * H + oy * W + ox] = (acc[c] as f32 / n as f32 - 127.0) / 128.0;
            }
        }
    }
    let t = tract_ndarray::Array4::from_shape_vec((1, 3, H, W), input).map_err(|e| e.to_string())?;
    let out = PLAN.with(|p| {
        let p = p.borrow();
        p.as_ref().unwrap().run(tvec!(Tensor::from(t).into())).map_err(|e| format!("The face model failed: {:?}", e))
    })?;
    let scores = out[0].to_array_view::<f32>().map_err(|e| e.to_string())?;
    let boxes = out[1].to_array_view::<f32>().map_err(|e| e.to_string())?;
    let n = scores.shape()[1];
    let mut faces = vec![];
    for i in 0..n {
        let s = scores[[0, i, 1]];
        if s < threshold {
            continue;
        }
        // Boxes come out as corners relative to the model's input (0–1); back to picture pixels.
        let (bx0, by0, bx1, by1) = (boxes[[0, i, 0]], boxes[[0, i, 1]], boxes[[0, i, 2]], boxes[[0, i, 3]]);
        let back = |v: f32, size: usize, off: usize, start: usize, len: usize| -> f32 {
            let px = (v.clamp(0.0, 1.0) * size as f32 - off as f32) / scale;
            start as f32 + px.clamp(0.0, len as f32)
        };
        faces.push(Face {
            x0: back(bx0, W, ox0, sx, sw),
            y0: back(by0, H, oy0, sy, sh),
            x1: back(bx1, W, ox0, sx, sw),
            y1: back(by1, H, oy0, sy, sh),
            score: s,
        });
    }
    Ok(faces)
}

fn iou(a: &Face, b: &Face) -> f32 {
    let ix = (a.x1.min(b.x1) - a.x0.max(b.x0)).max(0.0);
    let iy = (a.y1.min(b.y1) - a.y0.max(b.y0)).max(0.0);
    let inter = ix * iy;
    let area = |f: &Face| (f.x1 - f.x0).max(0.0) * (f.y1 - f.y0).max(0.0);
    let small = area(a).min(area(b));
    let union = area(a) + area(b) - inter;
    // Also merge a box mostly inside another (the same face found whole and cut by a tile edge).
    (inter / union.max(1e-6)).max(if small > 0.0 { inter / small * 0.75 } else { 0.0 })
}

/// Keep the most confident of overlapping boxes.
fn nms(mut faces: Vec<Face>, limit: f32) -> Vec<Face> {
    faces.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap_or(std::cmp::Ordering::Equal));
    let mut keep: Vec<Face> = vec![];
    for f in faces {
        if keep.iter().all(|k| iou(k, &f) < limit) {
            keep.push(f);
        }
    }
    keep
}

/// Faces in an RGBA picture, most confident first.
pub fn detect_faces(rgba: &[u8], w: usize, h: usize, o: &Opts) -> Result<Vec<Face>, String> {
    if w == 0 || h == 0 || rgba.len() != w * h * 4 {
        return Err("The picture data does not match its size.".into());
    }
    plan()?;
    let mut all = run_area(rgba, w, h, [0, 0, w, h], o.threshold)?;
    // Tiles with the model's own shape (4:3), overlapping by a quarter, over pictures large enough
    // that small faces would shrink below the model's smallest anchors (about 10 px at 640), and
    // over portrait pictures, which the whole-picture pass shrinks the most.
    if o.tiles && (w.max(h) > 1000 || (h > w && h > 600)) {
        let mut tw = (w as f32 / 1.6).round().max(320.0).min(w as f32) as usize;
        let mut th = ((tw as f32 * 0.75).round() as usize).min(h);
        // A wide, low picture (a panorama): the height limits the tile; keep it 4:3 all the same.
        if (th as f32) < tw as f32 * 0.75 - 1.0 {
            tw = ((th as f32 * 4.0 / 3.0).round() as usize).clamp(1, w);
        }
        th = th.max(1);
        let step_x = (tw * 3 / 4).max(1);
        let step_y = (th * 3 / 4).max(1);
        let mut y = 0;
        loop {
            let mut x = 0;
            loop {
                let ax = x.min(w - tw);
                let ay = y.min(h - th);
                all.extend(run_area(rgba, w, h, [ax, ay, tw, th], o.threshold)?);
                if ax + tw >= w {
                    break;
                }
                x += step_x;
            }
            if y.min(h - th) + th >= h {
                break;
            }
            y += step_y;
        }
    }
    Ok(nms(all, 0.3).into_iter().filter(|f| f.x1 - f.x0 >= 4.0 && f.y1 - f.y0 >= 4.0).collect())
}

/// JSON {ok, faces: [{x0, y0, x1, y1, score}]} for the page.
#[wasm_bindgen]
pub fn detect(rgba: &[u8], width: u32, height: u32, opts_json: &str) -> String {
    let o: Opts = serde_json::from_str(opts_json).unwrap_or_default();
    match detect_faces(rgba, width as usize, height as usize, &o) {
        Ok(f) => json!({ "ok": true, "faces": f }).to_string(),
        Err(e) => json!({ "ok": false, "error": e }).to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Review finding: areas were stretched to 4:3. Now they keep their shape.
    #[test]
    fn areas_keep_their_shape() {
        // A 750 × 1000 portrait: scaled by 0.48 both ways, 360 × 480, centred.
        let (s, cw, ch, ox, oy) = letterbox(750, 1000);
        assert!((s - 0.48).abs() < 1e-6);
        assert_eq!((cw, ch, ox, oy), (360, 480, 140, 0));
        // A 4:3 area fills the input exactly.
        assert_eq!(letterbox(1280, 960).1..letterbox(1280, 960).2, 640..480);
        // A 4000 × 600 panorama tile would be 640 × 96 if not tiled; tiles are what matter there.
        let (_, cw, ch, _, oy) = letterbox(4000, 600);
        assert_eq!((cw, ch, oy), (640, 96, 192));
    }

    #[test]
    fn blank_picture_has_no_faces() {
        let w = 400;
        let h = 300;
        let px: Vec<u8> = (0..w * h).flat_map(|i| [((i * 7) % 255) as u8, 120, 200, 255]).collect();
        let f = detect_faces(&px, w, h, &Opts::default()).unwrap();
        assert!(f.is_empty(), "{:?}", f);
    }

    /// A real photo, when one is given (public test photos are not kept in the repository).
    #[test]
    fn finds_faces_in_a_photo_when_given() {
        let Ok(path) = std::env::var("SIT_FACE_RGBA") else { return };
        let b = std::fs::read(&path).unwrap();
        let w = u32::from_le_bytes(b[0..4].try_into().unwrap()) as usize;
        let h = u32::from_le_bytes(b[4..8].try_into().unwrap()) as usize;
        let f = detect_faces(&b[8..], w, h, &Opts::default()).unwrap();
        println!("FACES {}", serde_json::to_string(&f).unwrap());
        assert!(!f.is_empty());
    }
}
