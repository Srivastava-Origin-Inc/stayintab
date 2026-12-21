//! AI background removal, run entirely in the browser.
//!
//! The model is U²-Netp (Qin et al., "U²-Net: Going Deeper with Nested U-Structure for Salient
//! Object Detection", 2020; Apache License 2.0), in the ONNX form published by the rembg
//! project. It is compiled into this WebAssembly module, so the page fetches nothing at run time.
//! The model finds the main subject at 320 × 320; the mask is then scaled to full size and its
//! edges refined against the full-resolution picture (a guided filter), which recovers hair and
//! fine outlines that the small mask alone would blur.

use std::cell::RefCell;
use tract_onnx::prelude::*;
use wasm_bindgen::prelude::*;

static MODEL: &[u8] = include_bytes!("../model/u2netp.onnx");
const SIDE: usize = 320;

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
            .and_then(|m| m.with_input_fact(0, f32::fact([1, 3, SIDE, SIDE]).into()))
            .and_then(|m| m.into_optimized())
            .and_then(|m| m.into_runnable())
            .map_err(|e| format!("Could not load the model: {:?}", e))?;
        *p.borrow_mut() = Some(m);
        Ok(())
    })
}

/// Bilinear sample of a w × h single-channel map at (x, y) in its own pixel units.
fn sample(map: &[f32], w: usize, h: usize, x: f32, y: f32) -> f32 {
    let x = x.clamp(0.0, (w - 1) as f32);
    let y = y.clamp(0.0, (h - 1) as f32);
    let (x0, y0) = (x.floor() as usize, y.floor() as usize);
    let (x1, y1) = ((x0 + 1).min(w - 1), (y0 + 1).min(h - 1));
    let (tx, ty) = (x - x0 as f32, y - y0 as f32);
    let a = map[y0 * w + x0] * (1.0 - tx) + map[y0 * w + x1] * tx;
    let b = map[y1 * w + x0] * (1.0 - tx) + map[y1 * w + x1] * tx;
    a * (1.0 - ty) + b * ty
}

/// The model's foreground probability (0–1) for an RGBA picture, at 320 × 320.
pub fn saliency(rgba: &[u8], w: usize, h: usize) -> Result<Vec<f32>, String> {
    plan()?;
    // Area-average down to 320 × 320 (stretching is what the model was trained on), then
    // normalise with the ImageNet mean and deviation, as U²-Net expects.
    let mut input = vec![0f32; 3 * SIDE * SIDE];
    let max = rgba.chunks_exact(4).map(|p| p[0].max(p[1]).max(p[2])).max().unwrap_or(255).max(1) as f32;
    let mean = [0.485f32, 0.456, 0.406];
    let std = [0.229f32, 0.224, 0.225];
    for oy in 0..SIDE {
        let (y0, y1) = (oy * h / SIDE, ((oy + 1) * h / SIDE).max(oy * h / SIDE + 1).min(h));
        for ox in 0..SIDE {
            let (x0, x1) = (ox * w / SIDE, ((ox + 1) * w / SIDE).max(ox * w / SIDE + 1).min(w));
            let mut acc = [0f32; 3];
            let mut n = 0f32;
            for y in y0..y1 {
                for x in x0..x1 {
                    let p = &rgba[(y * w + x) * 4..(y * w + x) * 4 + 3];
                    for c in 0..3 {
                        acc[c] += p[c] as f32;
                    }
                    n += 1.0;
                }
            }
            for c in 0..3 {
                input[c * SIDE * SIDE + oy * SIDE + ox] = (acc[c] / n / max - mean[c]) / std[c];
            }
        }
    }
    let t = tract_ndarray::Array4::from_shape_vec((1, 3, SIDE, SIDE), input).map_err(|e| e.to_string())?;
    let out = PLAN.with(|p| p.borrow().as_ref().unwrap().run(tvec!(Tensor::from(t).into()))).map_err(|e| format!("The model failed: {:?}", e))?;
    let v: Vec<f32> = out[0].to_array_view::<f32>().map_err(|e| e.to_string())?.iter().copied().collect();
    let (lo, hi) = v.iter().fold((f32::MAX, f32::MIN), |(a, b), &x| (a.min(x), b.max(x)));
    let span = (hi - lo).max(1e-6);
    Ok(v.iter().map(|x| (x - lo) / span).collect())
}

/// Box mean of a w × h map with radius r, by integral image.
fn box_mean(src: &[f32], w: usize, h: usize, r: usize) -> Vec<f32> {
    let mut sat = vec![0f64; (w + 1) * (h + 1)];
    for y in 0..h {
        let mut row = 0f64;
        for x in 0..w {
            row += src[y * w + x] as f64;
            sat[(y + 1) * (w + 1) + x + 1] = sat[y * (w + 1) + x + 1] + row;
        }
    }
    let mut out = vec![0f32; w * h];
    for y in 0..h {
        let (ya, yb) = (y.saturating_sub(r), (y + r + 1).min(h));
        for x in 0..w {
            let (xa, xb) = (x.saturating_sub(r), (x + r + 1).min(w));
            let s = sat[yb * (w + 1) + xb] - sat[ya * (w + 1) + xb] - sat[yb * (w + 1) + xa] + sat[ya * (w + 1) + xa];
            out[y * w + x] = (s / ((yb - ya) * (xb - xa)) as f64) as f32;
        }
    }
    out
}

/// Guided filter (He et al.): smooths the mask while making its edges follow the edges of the
/// picture's brightness, so outlines and strands of hair line up with the real photo.
fn guided(gray: &[f32], mask: &[f32], w: usize, h: usize, r: usize, eps: f32) -> Vec<f32> {
    let mi = box_mean(gray, w, h, r);
    let mp = box_mean(mask, w, h, r);
    let ip: Vec<f32> = gray.iter().zip(mask).map(|(a, b)| a * b).collect();
    let ii: Vec<f32> = gray.iter().map(|a| a * a).collect();
    let mip = box_mean(&ip, w, h, r);
    let mii = box_mean(&ii, w, h, r);
    let mut a = vec![0f32; w * h];
    let mut b = vec![0f32; w * h];
    for i in 0..w * h {
        let var = mii[i] - mi[i] * mi[i];
        let cov = mip[i] - mi[i] * mp[i];
        a[i] = cov / (var + eps);
        b[i] = mp[i] - a[i] * mi[i];
    }
    let ma = box_mean(&a, w, h, r);
    let mb = box_mean(&b, w, h, r);
    (0..w * h).map(|i| (ma[i] * gray[i] + mb[i]).clamp(0.0, 1.0)).collect()
}

/// How to turn the model's 320 × 320 result into the final mask.
#[derive(serde::Deserialize, Debug, Clone, Copy)]
#[serde(default)]
pub struct Compose {
    /// Follow the photo's own edges (hair, fur) with a guided filter.
    pub refine: bool,
    /// −1 (keep more of the picture) … 0 … +1 (remove more).
    pub level: f32,
    /// Restore areas enclosed by the subject that the model was unsure about, such as a white
    /// shirt between the lapels of a jacket. Real background always reaches the picture's edge.
    pub fill: bool,
}

impl Default for Compose {
    fn default() -> Self {
        Compose { refine: true, level: 0.0, fill: true }
    }
}

/// Final alpha (0–255) from the model's result for this picture.
pub fn compose_alpha(rgba: &[u8], w: usize, h: usize, sal: &[f32], o: &Compose) -> Result<Vec<u8>, String> {
    if w == 0 || h == 0 || rgba.len() != w * h * 4 || sal.len() != SIDE * SIDE {
        return Err("Pixel data does not match the size.".into());
    }
    let (sx, sy) = (SIDE as f32 / w as f32, SIDE as f32 / h as f32);
    let up: Vec<f32> = (0..w * h).map(|i| sample(sal, SIDE, SIDE, ((i % w) as f32 + 0.5) * sx - 0.5, ((i / w) as f32 + 0.5) * sy - 0.5)).collect();
    let soft = if o.refine {
        let gray: Vec<f32> = rgba.chunks_exact(4).map(|p| (0.299 * p[0] as f32 + 0.587 * p[1] as f32 + 0.114 * p[2] as f32) / 255.0).collect();
        let r = ((w.max(h) as f32) / 160.0).round().max(2.0) as usize;
        guided(&gray, &up, w, h, r, 1e-3)
    } else {
        up
    };
    // The cut-off moves with the level; the band around it gives soft, anti-aliased edges.
    let c = 0.5 + 0.3 * o.level.clamp(-1.0, 1.0);
    let (lo, hi) = (c - 0.3, c + 0.3);
    let mut alpha: Vec<u8> = soft.iter().map(|a| (((a - lo) / (hi - lo)).clamp(0.0, 1.0) * 255.0).round() as u8).collect();
    if o.fill {
        fill_enclosed(&mut alpha, w, h);
    }
    Ok(alpha)
}

/// Background is whatever is mostly transparent and connected to the picture's border. Mostly
/// transparent areas the border cannot reach are enclosed by the subject: make them solid,
/// unless they are a large share of it (a real gap, like between an arm and the body).
fn fill_enclosed(alpha: &mut [u8], w: usize, h: usize) {
    let solid = |v: u8| v >= 128;
    let mut outside = vec![false; w * h];
    let mut stack: Vec<usize> = vec![];
    for x in 0..w {
        stack.push(x);
        stack.push((h - 1) * w + x);
    }
    for y in 0..h {
        stack.push(y * w);
        stack.push(y * w + w - 1);
    }
    while let Some(i) = stack.pop() {
        if outside[i] || solid(alpha[i]) {
            continue;
        }
        outside[i] = true;
        let (x, y) = (i % w, i / w);
        if x > 0 { stack.push(i - 1); }
        if x + 1 < w { stack.push(i + 1); }
        if y > 0 { stack.push(i - w); }
        if y + 1 < h { stack.push(i + w); }
    }
    // Label each enclosed region and keep it only if it is small next to the subject.
    let subject = alpha.iter().filter(|&&v| solid(v)).count().max(1);
    let mut seen = vec![false; w * h];
    for start in 0..w * h {
        if seen[start] || outside[start] || solid(alpha[start]) {
            continue;
        }
        let mut region = vec![];
        stack.push(start);
        seen[start] = true;
        while let Some(i) = stack.pop() {
            region.push(i);
            let (x, y) = (i % w, i / w);
            let mut go = |j: usize| {
                if !seen[j] && !outside[j] && !solid(alpha[j]) {
                    seen[j] = true;
                    stack.push(j);
                }
            };
            if x > 0 { go(i - 1); }
            if x + 1 < w { go(i + 1); }
            if y > 0 { go(i - w); }
            if y + 1 < h { go(i + w); }
        }
        if region.len() * 5 < subject {
            for i in region {
                alpha[i] = 255;
            }
        }
    }
}

/// Full-size alpha (0–255) for the main subject of an RGBA picture, with default settings.
pub fn cutout_alpha(rgba: &[u8], w: usize, h: usize, refine: bool) -> Result<Vec<u8>, String> {
    if w == 0 || h == 0 || rgba.len() != w * h * 4 {
        return Err("Pixel data does not match the size.".into());
    }
    let sal = saliency(rgba, w, h)?;
    compose_alpha(rgba, w, h, &sal, &Compose { refine, ..Compose::default() })
}

/// Runs the model once and returns its result (320 × 320, 0–255) for [`compose`].
#[wasm_bindgen]
pub fn detect(rgba: &[u8], width: u32, height: u32) -> Result<Vec<u8>, JsError> {
    let (w, h) = (width as usize, height as usize);
    if w == 0 || h == 0 || rgba.len() != w * h * 4 {
        return Err(JsError::new("Pixel data does not match the size."));
    }
    saliency(rgba, w, h).map(|s| s.iter().map(|v| (v * 255.0).round() as u8).collect()).map_err(|e| JsError::new(&e))
}

/// The final alpha (0–255, one per pixel) from [`detect`]'s result and a [`Compose`] as JSON. Fast.
#[wasm_bindgen]
pub fn compose(rgba: &[u8], width: u32, height: u32, detected: &[u8], opts_json: &str) -> Result<Vec<u8>, JsError> {
    let o: Compose = serde_json::from_str(opts_json).map_err(|e| JsError::new(&e.to_string()))?;
    let sal: Vec<f32> = detected.iter().map(|v| *v as f32 / 255.0).collect();
    compose_alpha(rgba, width as usize, height as usize, &sal, &o).map_err(|e| JsError::new(&e))
}

/// RGBA with the background made transparent. `refine` follows fine edges such as hair.
#[wasm_bindgen]
pub fn cutout(rgba: &[u8], width: u32, height: u32, refine: bool) -> Result<Vec<u8>, JsError> {
    let (w, h) = (width as usize, height as usize);
    let a = cutout_alpha(rgba, w, h, refine).map_err(|e| JsError::new(&e))?;
    let mut out = rgba.to_vec();
    for (i, v) in a.iter().enumerate() {
        out[i * 4 + 3] = ((out[i * 4 + 3] as u16 * *v as u16) / 255) as u8;
    }
    Ok(out)
}

/// Loads the model ahead of time so the first cut-out is quicker.
#[wasm_bindgen]
pub fn warm_up() -> Result<(), JsError> {
    plan().map_err(|e| JsError::new(&e))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A dark disc (the "subject") in the middle of a bright, slightly textured backdrop.
    fn scene(w: usize, h: usize) -> Vec<u8> {
        let mut px = vec![];
        for y in 0..h {
            for x in 0..w {
                let d = ((x as f32 - w as f32 / 2.0).powi(2) + (y as f32 - h as f32 / 2.0).powi(2)).sqrt();
                let inside = d < h as f32 * 0.28;
                let (r, g, b) = if inside { (180u8, 40, 50) } else { (225 - (y * 20 / h) as u8, 228, 230) };
                px.extend_from_slice(&[r, g, b, 255]);
            }
        }
        px
    }

    #[test]
    fn model_loads_and_finds_the_subject() {
        let (w, h) = (480, 360);
        let a = cutout_alpha(&scene(w, h), w, h, true).unwrap();
        let at = |x: usize, y: usize| a[y * w + x];
        assert!(at(w / 2, h / 2) > 200, "centre of the subject: {}", at(w / 2, h / 2));
        assert!(at(10, 10) < 40, "corner of the backdrop: {}", at(10, 10));
        assert!(at(w - 10, h - 10) < 40);
        assert!(cutout_alpha(&[0; 8], 5, 5, false).is_err());
    }

    #[test]
    fn fills_small_enclosed_gaps_only() {
        // A 100 x 100 solid square subject with a small hole (a "white shirt") and, separately,
        // a big hole (a real gap), on a clear background.
        let (w, h) = (200, 140);
        let mut a = vec![0u8; w * h];
        for y in 20..120 {
            for x in 20..180 {
                a[y * w + x] = 255;
            }
        }
        for y in 50..60 { for x in 40..50 { a[y * w + x] = 30; } }      // small: 100 px
        for y in 30..110 { for x in 100..170 { a[y * w + x] = 0; } }    // large: 5600 px
        fill_enclosed(&mut a, w, h);
        assert_eq!(a[55 * w + 45], 255, "small enclosed gap filled");
        assert_eq!(a[70 * w + 130], 0, "large gap kept");
        assert_eq!(a[5 * w + 5], 0, "background untouched");
    }
}
