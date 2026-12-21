//! Picture edits for the rotate, blur, watermark and collage tools: rotation by any angle,
//! blurring, pixelating or covering areas, laying one picture over another (once or tiled), and
//! arranging several pictures into one.

use crate::Rgba;
use serde::{Deserialize, Serialize};

fn hex4(s: &str) -> [u8; 4] {
    let t = s.trim().trim_start_matches('#');
    if t.eq_ignore_ascii_case("transparent") || t.is_empty() {
        return [0, 0, 0, 0];
    }
    let v = u32::from_str_radix(t, 16).unwrap_or(0xffffff);
    match t.len() {
        6 => [(v >> 16) as u8, (v >> 8) as u8, v as u8, 255],
        8 => [(v >> 24) as u8, (v >> 16) as u8, (v >> 8) as u8, v as u8],
        _ => [255, 255, 255, 255],
    }
}

// ---------- Rotation by any angle ----------

#[derive(Deserialize, Debug, Clone)]
#[serde(default)]
pub struct RotateOpts {
    /// Degrees clockwise, any value.
    pub angle: f64,
    /// "expand": the canvas grows to show the whole picture, corners filled with `background`.
    /// "crop": the largest upright rectangle of the original shape that has no empty corners.
    /// "same": the original size, corners cut off and filled.
    pub fit: String,
    /// Fill for uncovered corners: "#rrggbb", "#rrggbbaa" or "transparent".
    pub background: String,
    pub flip_h: bool,
    pub flip_v: bool,
}

impl Default for RotateOpts {
    fn default() -> Self {
        RotateOpts { angle: 0.0, fit: "expand".into(), background: "#ffffff".into(), flip_h: false, flip_v: false }
    }
}

/// Output size for a w × h picture rotated by `angle` degrees with the given fit.
pub fn rotated_size(w: u32, h: u32, angle: f64, fit: &str) -> (u32, u32) {
    let a = angle.rem_euclid(360.0);
    let quarter = (a / 90.0).round();
    if (a - quarter * 90.0).abs() < 1e-9 {
        // Exact quarter turns keep every pixel.
        return if quarter as i64 % 2 == 1 { (h, w) } else { (w, h) };
    }
    let r = a.to_radians();
    let (c, s) = (r.cos().abs(), r.sin().abs());
    let (fw, fh) = (w as f64, h as f64);
    match fit {
        "same" => (w, h),
        "crop" => {
            // Largest rectangle with the original aspect ratio inside the rotated picture:
            // scale k so that the rotated corners of (k·w, k·h) stay inside (w, h) rotated.
            let k = (fw / (fw * c + fh * s)).min(fh / (fw * s + fh * c));
            (((fw * k).floor() as u32).max(1), ((fh * k).floor() as u32).max(1))
        }
        _ => (((fw * c + fh * s).round() as u32).max(1), ((fw * s + fh * c).round() as u32).max(1)),
    }
}

/// Bilinear sample with straight (non-premultiplied) colour, so edges against transparency
/// do not darken. Outside the picture gives None.
fn sample(img: &Rgba, x: f64, y: f64) -> Option<[f64; 4]> {
    let (w, h) = (img.w as f64, img.h as f64);
    if x < -0.5 || y < -0.5 || x > w - 0.5 || y > h - 0.5 {
        return None;
    }
    let x = x.clamp(0.0, w - 1.0);
    let y = y.clamp(0.0, h - 1.0);
    let (x0, y0) = (x.floor() as u32, y.floor() as u32);
    let (x1, y1) = ((x0 + 1).min(img.w - 1), (y0 + 1).min(img.h - 1));
    let (tx, ty) = (x - x0 as f64, y - y0 as f64);
    let p = |xx: u32, yy: u32| {
        let i = ((yy * img.w + xx) * 4) as usize;
        let a = img.px[i + 3] as f64 / 255.0;
        [img.px[i] as f64 * a, img.px[i + 1] as f64 * a, img.px[i + 2] as f64 * a, a]
    };
    let (a, b, c, d) = (p(x0, y0), p(x1, y0), p(x0, y1), p(x1, y1));
    let mut o = [0f64; 4];
    for k in 0..4 {
        o[k] = (a[k] * (1.0 - tx) + b[k] * tx) * (1.0 - ty) + (c[k] * (1.0 - tx) + d[k] * tx) * ty;
    }
    Some(o)
}

pub fn rotate_any(img: &Rgba, o: &RotateOpts) -> Result<Rgba, String> {
    let mut src = img.clone();
    if o.flip_h {
        crate::flip(&mut src, true);
    }
    if o.flip_v {
        crate::flip(&mut src, false);
    }
    let a = o.angle.rem_euclid(360.0);
    let quarter = (a / 90.0).round();
    if (a - quarter * 90.0).abs() < 1e-9 {
        return Ok(crate::rotate(&src, (quarter as u32 % 4) * 90));
    }
    let (ow, oh) = rotated_size(src.w, src.h, a, &o.fit);
    if ow as u64 * oh as u64 > crate::MAX_PIXELS {
        return Err("The rotated picture would be too large.".into());
    }
    let bg = hex4(&o.background);
    let r = a.to_radians();
    let (c, s) = (r.cos(), r.sin());
    let (cx, cy) = (src.w as f64 / 2.0, src.h as f64 / 2.0);
    let (ocx, ocy) = (ow as f64 / 2.0, oh as f64 / 2.0);
    let mut px = vec![0u8; ow as usize * oh as usize * 4];
    let bga = bg[3] as f64 / 255.0;
    for y in 0..oh {
        for x in 0..ow {
            // Inverse rotation of the output pixel centre into the source.
            let (dx, dy) = (x as f64 + 0.5 - ocx, y as f64 + 0.5 - ocy);
            let sx = c * dx + s * dy + cx - 0.5;
            let sy = -s * dx + c * dy + cy - 0.5;
            let i = (y as usize * ow as usize + x as usize) * 4;
            // Edge pixels: blend the sample over the background by its coverage.
            let v = sample(&src, sx, sy).unwrap_or([0.0; 4]);
            let alpha = v[3] + bga * (1.0 - v[3]);
            if alpha <= 0.0 {
                px[i..i + 4].copy_from_slice(&[0, 0, 0, 0]);
                continue;
            }
            for k in 0..3 {
                let premul = v[k] + bg[k] as f64 * bga * (1.0 - v[3]);
                px[i + k] = (premul / alpha).round().clamp(0.0, 255.0) as u8;
            }
            px[i + 3] = (alpha * 255.0).round() as u8;
        }
    }
    Rgba::new(ow, oh, px)
}

// ---------- Blur, pixelate or cover areas ----------

#[derive(Deserialize, Serialize, Debug, Clone, Copy, Default)]
#[serde(default)]
pub struct Area {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
    /// Ellipse inside the box (faces) instead of the whole rectangle.
    pub ellipse: bool,
}

#[derive(Deserialize, Debug, Clone)]
#[serde(default)]
pub struct HideOpts {
    pub areas: Vec<Area>,
    /// "blur", "pixelate" or "fill".
    pub mode: String,
    /// 1–100: how strong the blur or how large the blocks, relative to the picture's size.
    pub strength: f64,
    /// Colour for "fill".
    pub color: String,
    /// Apply to the whole picture except the areas (blur the background).
    pub invert: bool,
}

impl Default for HideOpts {
    fn default() -> Self {
        HideOpts { areas: vec![], mode: "blur".into(), strength: 50.0, color: "#000000".into(), invert: false }
    }
}

/// One horizontal pass of a box blur of radius r over rows y0..y1, in place, edge pixels repeated.
fn box_h(px: &mut [f32], w: usize, y0: usize, y1: usize, r: usize) {
    let mut line = vec![0f32; w * 4];
    for y in y0..y1 {
        let row = &mut px[y * w * 4..(y + 1) * w * 4];
        line.copy_from_slice(row);
        let n = (2 * r + 1) as f32;
        let mut acc = [0f32; 4];
        for i in 0..=2 * r {
            let xi = (i as isize - r as isize).clamp(0, w as isize - 1) as usize;
            for k in 0..4 {
                acc[k] += line[xi * 4 + k];
            }
        }
        for x in 0..w {
            for k in 0..4 {
                row[x * 4 + k] = acc[k] / n;
            }
            let out = (x as isize - r as isize).clamp(0, w as isize - 1) as usize;
            let inn = (x + r + 1).min(w - 1);
            for k in 0..4 {
                acc[k] += line[inn * 4 + k] - line[out * 4 + k];
            }
        }
    }
}

fn transpose(px: &[f32], w: usize, h: usize) -> Vec<f32> {
    let mut t = vec![0f32; px.len()];
    for y in 0..h {
        for x in 0..w {
            t[(x * h + y) * 4..(x * h + y) * 4 + 4].copy_from_slice(&px[(y * w + x) * 4..(y * w + x) * 4 + 4]);
        }
    }
    t
}

/// Gaussian-like blur (three box passes each way) of premultiplied pixels.
fn blur(px: &mut Vec<f32>, w: usize, h: usize, sigma: f64) {
    // Box radius for three passes approximating a Gaussian of this sigma.
    let r = ((((12.0 * sigma * sigma / 3.0) + 1.0).sqrt() - 1.0) / 2.0).round().max(1.0) as usize;
    for _ in 0..3 {
        box_h(px, w, 0, h, r);
    }
    let mut t = transpose(px, w, h);
    for _ in 0..3 {
        box_h(&mut t, h, 0, w, r);
    }
    *px = transpose(&t, h, w);
}

/// Coverage (0–1) of pixel (x, y) by the areas, with a one-pixel soft edge.
fn coverage(areas: &[Area], x: f64, y: f64) -> f64 {
    let mut best = 0f64;
    for a in areas {
        let v = if a.ellipse {
            let (cx, cy, rx, ry) = (a.x + a.w / 2.0, a.y + a.h / 2.0, (a.w / 2.0).max(0.5), (a.h / 2.0).max(0.5));
            let d = (((x - cx) / rx).powi(2) + ((y - cy) / ry).powi(2)).sqrt();
            // Distance outside the edge, in pixels (approx.).
            ((1.0 - d) * rx.min(ry) + 0.5).clamp(0.0, 1.0)
        } else {
            let dx = (x - a.x + 0.5).min(a.x + a.w - x + 0.5);
            let dy = (y - a.y + 0.5).min(a.y + a.h - y + 0.5);
            dx.min(dy).clamp(0.0, 1.0)
        };
        best = best.max(v);
        if best >= 1.0 {
            break;
        }
    }
    best
}

pub fn hide(img: &Rgba, o: &HideOpts) -> Result<Rgba, String> {
    if o.areas.is_empty() && !o.invert {
        return Err("Mark at least one area.".into());
    }
    let (w, h) = (img.w as usize, img.h as usize);
    let st = o.strength.clamp(1.0, 100.0);
    let side = w.max(h) as f64;
    // The changed picture, for the whole frame (simple and fast enough for photos).
    let changed: Vec<u8> = match o.mode.as_str() {
        "fill" => {
            let c = hex4(&o.color);
            img.px.chunks_exact(4).flat_map(|_| [c[0], c[1], c[2], 255]).collect()
        }
        "pixelate" => {
            // Block size: 0.5 % to 8 % of the picture's longer side, at least 4 px.
            let b = ((side * (0.005 + 0.075 * st / 100.0)).round() as usize).max(4);
            let mut out = img.px.clone();
            for by in (0..h).step_by(b) {
                for bx in (0..w).step_by(b) {
                    let (ex, ey) = ((bx + b).min(w), (by + b).min(h));
                    let mut acc = [0u64; 4];
                    for y in by..ey {
                        for x in bx..ex {
                            let i = (y * w + x) * 4;
                            let a = img.px[i + 3] as u64;
                            acc[0] += img.px[i] as u64 * a;
                            acc[1] += img.px[i + 1] as u64 * a;
                            acc[2] += img.px[i + 2] as u64 * a;
                            acc[3] += a;
                        }
                    }
                    let n = ((ex - bx) * (ey - by)) as u64;
                    let colour = if acc[3] == 0 { [0, 0, 0, 0] } else { [(acc[0] / acc[3]) as u8, (acc[1] / acc[3]) as u8, (acc[2] / acc[3]) as u8, (acc[3] / n) as u8] };
                    for y in by..ey {
                        for x in bx..ex {
                            let i = (y * w + x) * 4;
                            out[i..i + 4].copy_from_slice(&colour);
                        }
                    }
                }
            }
            out
        }
        "blur" => {
            // Sigma: 0.4 % to 4 % of the longer side, at least 2 px.
            let sigma = (side * (0.004 + 0.036 * st / 100.0)).max(2.0);
            let mut f: Vec<f32> = img.px.chunks_exact(4).flat_map(|p| {
                let a = p[3] as f32 / 255.0;
                [p[0] as f32 * a, p[1] as f32 * a, p[2] as f32 * a, p[3] as f32]
            }).collect();
            blur(&mut f, w, h, sigma);
            f.chunks_exact(4).flat_map(|p| {
                let a = p[3] / 255.0;
                if a <= 0.0 { [0, 0, 0, 0] } else { [(p[0] / a).round().clamp(0.0, 255.0) as u8, (p[1] / a).round().clamp(0.0, 255.0) as u8, (p[2] / a).round().clamp(0.0, 255.0) as u8, p[3].round().clamp(0.0, 255.0) as u8] }
            }).collect()
        }
        m => return Err(format!("Unknown mode: {}", m)),
    };
    let mut px = img.px.clone();
    for y in 0..h {
        for x in 0..w {
            let mut k = coverage(&o.areas, x as f64 + 0.5, y as f64 + 0.5);
            if o.invert {
                k = 1.0 - k;
            }
            if k <= 0.0 {
                continue;
            }
            let i = (y * w + x) * 4;
            for c in 0..4 {
                px[i + c] = (img.px[i + c] as f64 * (1.0 - k) + changed[i + c] as f64 * k).round() as u8;
            }
        }
    }
    Rgba::new(img.w, img.h, px)
}

// ---------- One picture over another (watermarks, text) ----------

#[derive(Deserialize, Debug, Clone)]
#[serde(default)]
pub struct OverlayOpts {
    /// Top-left of the layer in the base picture, in pixels (single placement).
    pub x: f64,
    pub y: f64,
    /// 0–1.
    pub opacity: f64,
    /// Repeat the layer across the whole picture.
    pub tile: bool,
    /// Space between tiles, in pixels.
    pub gap_x: f64,
    pub gap_y: f64,
    /// Shift every other row by half a step (brick pattern), harder to crop out.
    pub stagger: bool,
}

impl Default for OverlayOpts {
    fn default() -> Self {
        OverlayOpts { x: 0.0, y: 0.0, opacity: 1.0, tile: false, gap_x: 0.0, gap_y: 0.0, stagger: true }
    }
}

/// "Over" compositing of one layer pixel onto a base pixel, with extra opacity.
fn over(base: &mut [u8], top: &[u8], opacity: f64) {
    let ta = top[3] as f64 / 255.0 * opacity;
    if ta <= 0.0 {
        return;
    }
    let ba = base[3] as f64 / 255.0;
    let oa = ta + ba * (1.0 - ta);
    for k in 0..3 {
        let v = (top[k] as f64 * ta + base[k] as f64 * ba * (1.0 - ta)) / oa;
        base[k] = v.round().clamp(0.0, 255.0) as u8;
    }
    base[3] = (oa * 255.0).round() as u8;
}

pub fn overlay(base: &Rgba, layer: &Rgba, o: &OverlayOpts) -> Result<Rgba, String> {
    let mut out = base.clone();
    let op = o.opacity.clamp(0.0, 1.0);
    let place = |out: &mut Rgba, ox: i64, oy: i64| {
        for ly in 0..layer.h as i64 {
            let y = oy + ly;
            if y < 0 || y >= out.h as i64 {
                continue;
            }
            for lx in 0..layer.w as i64 {
                let x = ox + lx;
                if x < 0 || x >= out.w as i64 {
                    continue;
                }
                let li = ((ly as u32 * layer.w + lx as u32) * 4) as usize;
                let bi = ((y as u32 * out.w + x as u32) * 4) as usize;
                let top = [layer.px[li], layer.px[li + 1], layer.px[li + 2], layer.px[li + 3]];
                over(&mut out.px[bi..bi + 4], &top, op);
            }
        }
    };
    if o.tile {
        let sx = (layer.w as f64 + o.gap_x.max(0.0)).max(1.0);
        let sy = (layer.h as f64 + o.gap_y.max(0.0)).max(1.0);
        let rows = (base.h as f64 / sy).ceil() as i64 + 2;
        let cols = (base.w as f64 / sx).ceil() as i64 + 2;
        if rows * cols > 20_000 {
            return Err("The watermark is too small to repeat this many times; make it larger or add more space.".into());
        }
        for r in -1..rows {
            let shift = if o.stagger && r.rem_euclid(2) == 1 { sx / 2.0 } else { 0.0 };
            for c in -1..cols {
                place(&mut out, (o.x + c as f64 * sx + shift).round() as i64 - sx as i64 / 2, (o.y + r as f64 * sy).round() as i64 - sy as i64 / 2);
            }
        }
    } else {
        place(&mut out, o.x.round() as i64, o.y.round() as i64);
    }
    Ok(out)
}

// ---------- Collage ----------

#[derive(Deserialize, Debug, Clone)]
#[serde(default)]
pub struct CollageOpts {
    /// "row" (side by side), "column" (stacked) or "grid".
    pub layout: String,
    /// Grid columns.
    pub cols: u32,
    /// Output width in pixels (the height follows), for row, column and grid.
    pub width: u32,
    /// Space between pictures and around the edge, in pixels.
    pub gap: u32,
    pub padding: u32,
    pub background: String,
    /// Grid cells: "cover" (fill the cell, cropping) or "contain" (whole picture, letterboxed).
    pub fit: String,
    /// Grid cell shape, width / height. 0 uses the first picture's shape.
    pub cell_aspect: f64,
}

impl Default for CollageOpts {
    fn default() -> Self {
        CollageOpts { layout: "row".into(), cols: 2, width: 2000, gap: 16, padding: 16, background: "#ffffff".into(), fit: "cover".into(), cell_aspect: 0.0 }
    }
}

#[derive(Serialize, Debug, Clone)]
pub struct Cell {
    /// Index of the picture.
    pub i: usize,
    /// Where it goes in the output.
    pub x: u32,
    pub y: u32,
    pub w: u32,
    pub h: u32,
    /// The part of the picture shown: x, y, width, height in its own pixels.
    pub src: [u32; 4],
}

#[derive(Serialize, Debug, Clone)]
pub struct Layout {
    pub w: u32,
    pub h: u32,
    pub cells: Vec<Cell>,
}

/// Where each picture (given by its size) goes in the collage.
pub fn collage_layout(sizes: &[(u32, u32)], o: &CollageOpts) -> Result<Layout, String> {
    if sizes.is_empty() {
        return Err("Add at least one picture.".into());
    }
    if sizes.len() > 60 {
        return Err("Up to 60 pictures at a time.".into());
    }
    let n = sizes.len() as f64;
    let (gap, pad) = (o.gap as f64, o.padding as f64);
    let width = (o.width.clamp(100, 12000)) as f64;
    let full = |i: usize| [0, 0, sizes[i].0, sizes[i].1];
    let mut cells = vec![];
    let (ow, oh) = match o.layout.as_str() {
        "row" => {
            // Same height for all; widths follow each shape; the row fills the width.
            let ar: f64 = sizes.iter().map(|&(w, h)| w as f64 / h as f64).sum();
            let row_h = ((width - 2.0 * pad - gap * (n - 1.0)) / ar).max(1.0);
            let mut x = pad;
            for (i, &(w, h)) in sizes.iter().enumerate() {
                let cw = (row_h * w as f64 / h as f64).max(1.0);
                let nx = x + cw;
                cells.push(Cell { i, x: x.round() as u32, y: pad as u32, w: (nx.round() - x.round()).max(1.0) as u32, h: row_h.round() as u32, src: full(i) });
                x = nx + gap;
            }
            (width.round() as u32, (row_h + 2.0 * pad).round() as u32)
        }
        "column" => {
            let inner = (width - 2.0 * pad).max(1.0);
            let mut y = pad;
            for (i, &(w, h)) in sizes.iter().enumerate() {
                let ch = (inner * h as f64 / w as f64).max(1.0);
                let ny = y + ch;
                cells.push(Cell { i, x: pad as u32, y: y.round() as u32, w: inner.round() as u32, h: (ny.round() - y.round()).max(1.0) as u32, src: full(i) });
                y = ny + gap;
            }
            (width.round() as u32, (y - gap + pad).round() as u32)
        }
        "grid" => {
            let cols = o.cols.clamp(1, 12) as usize;
            let rows = sizes.len().div_ceil(cols);
            let aspect = if o.cell_aspect > 0.0 { o.cell_aspect } else { sizes[0].0 as f64 / sizes[0].1 as f64 };
            let cw = ((width - 2.0 * pad - gap * (cols as f64 - 1.0)) / cols as f64).max(1.0);
            let ch = (cw / aspect).max(1.0);
            for (i, &(w, h)) in sizes.iter().enumerate() {
                let (r, c) = (i / cols, i % cols);
                let (x0, y0) = (pad + c as f64 * (cw + gap), pad + r as f64 * (ch + gap));
                let (pw, ph) = (w as f64, h as f64);
                if o.fit == "contain" {
                    let k = (cw / pw).min(ch / ph);
                    let (dw, dh) = (pw * k, ph * k);
                    cells.push(Cell { i, x: (x0 + (cw - dw) / 2.0).round() as u32, y: (y0 + (ch - dh) / 2.0).round() as u32, w: dw.round().max(1.0) as u32, h: dh.round().max(1.0) as u32, src: full(i) });
                } else {
                    // Cover: the centred part of the picture with the cell's shape.
                    let (sw, sh) = if pw / ph > cw / ch { (ph * cw / ch, ph) } else { (pw, pw * ch / cw) };
                    let src = [((pw - sw) / 2.0).round() as u32, ((ph - sh) / 2.0).round() as u32, sw.round().max(1.0) as u32, sh.round().max(1.0) as u32];
                    cells.push(Cell { i, x: x0.round() as u32, y: y0.round() as u32, w: cw.round() as u32, h: ch.round() as u32, src });
                }
            }
            (width.round() as u32, (2.0 * pad + rows as f64 * ch + gap * (rows as f64 - 1.0)).round() as u32)
        }
        l => return Err(format!("Unknown layout: {}", l)),
    };
    if ow as u64 * oh as u64 > crate::MAX_PIXELS / 2 {
        return Err("The collage would be too large. Choose a smaller width or fewer pictures in a column.".into());
    }
    Ok(Layout { w: ow.max(1), h: oh.max(1), cells })
}

pub fn collage(pictures: &[Rgba], o: &CollageOpts) -> Result<(Rgba, Layout), String> {
    let sizes: Vec<(u32, u32)> = pictures.iter().map(|p| (p.w, p.h)).collect();
    let lay = collage_layout(&sizes, o)?;
    let bg = hex4(&o.background);
    let mut px: Vec<u8> = Vec::with_capacity(lay.w as usize * lay.h as usize * 4);
    for _ in 0..lay.w as usize * lay.h as usize {
        px.extend_from_slice(&bg);
    }
    let mut out = Rgba::new(lay.w, lay.h, px)?;
    for c in &lay.cells {
        let part = crate::crop(&pictures[c.i], c.src)?;
        let fitted = crate::resize(&part, c.w.max(1), c.h.max(1))?;
        for y in 0..fitted.h {
            let oy = c.y + y;
            if oy >= out.h {
                break;
            }
            for x in 0..fitted.w {
                let ox = c.x + x;
                if ox >= out.w {
                    break;
                }
                let si = ((y * fitted.w + x) * 4) as usize;
                let di = ((oy * out.w + ox) * 4) as usize;
                let top = [fitted.px[si], fitted.px[si + 1], fitted.px[si + 2], fitted.px[si + 3]];
                over(&mut out.px[di..di + 4], &top, 1.0);
            }
        }
    }
    Ok((out, lay))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn solid(w: u32, h: u32, c: [u8; 4]) -> Rgba {
        Rgba::new(w, h, (0..w * h).flat_map(|_| c).collect()).unwrap()
    }

    #[test]
    fn rotation_sizes_and_quarter_turns() {
        assert_eq!(rotated_size(400, 300, 90.0, "expand"), (300, 400));
        assert_eq!(rotated_size(400, 300, -270.0, "crop"), (300, 400));
        let (w, h) = rotated_size(400, 300, 45.0, "expand");
        assert_eq!((w, h), (495, 495));
        let (w, h) = rotated_size(400, 300, 10.0, "crop");
        assert!(w < 400 && h < 300 && ((w as f64 / h as f64) - 4.0 / 3.0).abs() < 0.02, "{} {}", w, h);
        // A quarter turn through rotate_any equals the exact rotation.
        let mut img = solid(3, 2, [0, 0, 0, 255]);
        img.px[0] = 255; // top-left red
        let r = rotate_any(&img, &RotateOpts { angle: 90.0, ..Default::default() }).unwrap();
        assert_eq!((r.w, r.h), (2, 3));
        assert_eq!(r.px[(2 - 1) * 4], 255); // red now top-right
    }

    #[test]
    fn small_rotation_fills_corners_and_keeps_centre() {
        let img = solid(200, 100, [10, 200, 30, 255]);
        let r = rotate_any(&img, &RotateOpts { angle: 12.0, background: "#ff0000".into(), ..Default::default() }).unwrap();
        let at = |x: u32, y: u32| { let i = ((y * r.w + x) * 4) as usize; [r.px[i], r.px[i + 1], r.px[i + 2], r.px[i + 3]] };
        assert_eq!(at(0, 0), [255, 0, 0, 255]);
        assert_eq!(at(r.w / 2, r.h / 2), [10, 200, 30, 255]);
        let t = rotate_any(&img, &RotateOpts { angle: 12.0, background: "transparent".into(), ..Default::default() }).unwrap();
        assert_eq!(t.px[3], 0);
        // Crop mode leaves no background at all.
        let c = rotate_any(&img, &RotateOpts { angle: 12.0, fit: "crop".into(), background: "#ff0000".into(), ..Default::default() }).unwrap();
        assert!(c.px.chunks_exact(4).all(|p| p[0] < 40 && p[3] == 255));
    }

    #[test]
    fn hiding_changes_only_the_area() {
        // Stripes, so blurring and pixelating visibly change them.
        let w = 120;
        let h = 80;
        let px: Vec<u8> = (0..w * h).flat_map(|i| if (i % w) % 2 == 0 { [0, 0, 0, 255] } else { [255, 255, 255, 255] }).collect();
        let img = Rgba::new(w, h, px).unwrap();
        let area = Area { x: 20.0, y: 20.0, w: 40.0, h: 30.0, ellipse: false };
        for mode in ["blur", "pixelate", "fill"] {
            let out = hide(&img, &HideOpts { areas: vec![area], mode: mode.into(), strength: 60.0, color: "#336699".into(), invert: false }).unwrap();
            let at = |x: u32, y: u32| ((y * w + x) * 4) as usize;
            // Outside: unchanged.
            assert_eq!(&out.px[at(5, 5)..at(5, 5) + 4], &img.px[at(5, 5)..at(5, 5) + 4], "{}", mode);
            assert_eq!(&out.px[at(100, 70)..at(100, 70) + 4], &img.px[at(100, 70)..at(100, 70) + 4], "{}", mode);
            // Inside: the stripes are gone (neighbours close in value).
            let (a, b) = (out.px[at(40, 35)] as i32, out.px[at(41, 35)] as i32);
            assert!((a - b).abs() < 60, "{} {} {}", mode, a, b);
        }
        let filled = hide(&img, &HideOpts { areas: vec![area], mode: "fill".into(), color: "#336699".into(), ..Default::default() }).unwrap();
        assert_eq!(&filled.px[((35 * w + 40) * 4) as usize..((35 * w + 40) * 4 + 3) as usize], &[0x33, 0x66, 0x99]);
        // Inverted: the area stays sharp, the rest changes.
        let inv = hide(&img, &HideOpts { areas: vec![area], mode: "fill".into(), color: "#336699".into(), invert: true, ..Default::default() }).unwrap();
        assert_eq!(inv.px[((35 * w + 40) * 4) as usize], img.px[((35 * w + 40) * 4) as usize]);
        assert_eq!(inv.px[0], 0x33);
        assert!(hide(&img, &HideOpts::default()).is_err());
    }

    #[test]
    fn overlay_once_and_tiled() {
        let base = solid(100, 100, [0, 0, 0, 255]);
        let layer = solid(10, 10, [255, 255, 255, 255]);
        let one = overlay(&base, &layer, &OverlayOpts { x: 20.0, y: 30.0, opacity: 0.5, ..Default::default() }).unwrap();
        let at = |r: &Rgba, x: u32, y: u32| r.px[((y * r.w + x) * 4) as usize];
        assert_eq!(at(&one, 25, 35), 128);
        assert_eq!(at(&one, 5, 5), 0);
        let tiled = overlay(&base, &layer, &OverlayOpts { tile: true, gap_x: 10.0, gap_y: 10.0, opacity: 1.0, stagger: false, ..Default::default() }).unwrap();
        let white = tiled.px.chunks_exact(4).filter(|p| p[0] == 255).count();
        // A quarter of the picture is covered (10 × 10 tiles every 20 px).
        assert!((2300..=2700).contains(&white), "{}", white);
    }

    #[test]
    fn collage_layouts() {
        let sizes = [(400, 300), (300, 300), (200, 400)];
        let row = collage_layout(&sizes, &CollageOpts { layout: "row".into(), width: 1000, gap: 10, padding: 10, ..Default::default() }).unwrap();
        assert_eq!(row.w, 1000);
        assert!(row.cells.iter().all(|c| c.h == row.cells[0].h));
        let last = row.cells.last().unwrap();
        assert!((last.x + last.w) as i32 - 990 <= 1);
        let col = collage_layout(&sizes, &CollageOpts { layout: "column".into(), width: 600, gap: 0, padding: 0, ..Default::default() }).unwrap();
        assert_eq!(col.h, 450 + 600 + 1200);
        let grid = collage_layout(&sizes, &CollageOpts { layout: "grid".into(), cols: 2, width: 1000, gap: 0, padding: 0, cell_aspect: 1.0, ..Default::default() }).unwrap();
        assert_eq!((grid.w, grid.h), (1000, 1000));
        // Cover crops the 400 × 300 picture to a centred 300 × 300 square.
        assert_eq!(grid.cells[0].src, [50, 0, 300, 300]);
        let pics: Vec<Rgba> = sizes.iter().map(|&(w, h)| solid(w, h, [200, 10, 10, 255])).collect();
        let (img, _) = collage(&pics, &CollageOpts { layout: "grid".into(), cols: 2, width: 400, gap: 20, padding: 20, cell_aspect: 1.0, background: "#00ff00".into(), ..Default::default() }).unwrap();
        assert_eq!(&img.px[0..4], &[0, 255, 0, 255]);
        let mid = ((60 * img.w + 60) * 4) as usize;
        assert_eq!(&img.px[mid..mid + 3], &[200, 10, 10]);
    }
}
