//! Image work for the compress, resize/crop and convert tools.
//!
//! The page decodes the picture with the browser (so every format the browser can show works,
//! and phone orientation is already applied) and hands us plain RGBA pixels. We rotate, flip,
//! crop, resize and encode. Re-encoding from pixels also leaves behind every piece of metadata
//! the original carried (location, camera, comments).

use serde::Deserialize;
use serde_json::{json, Value};
#[cfg(feature = "exports")]
use wasm_bindgen::prelude::*;

pub mod edit;

/// Largest picture we accept, in pixels (about 16000 x 6000). Bigger ones exhaust tab memory.
pub const MAX_PIXELS: u64 = 100_000_000;

#[derive(Deserialize, Debug, Clone)]
#[serde(default)]
pub struct Ops {
    /// Quarter turns clockwise: 0, 90, 180 or 270. Applied first.
    pub rotate: u32,
    pub flip_h: bool,
    pub flip_v: bool,
    /// x, y, width, height in the rotated picture. Applied after rotation.
    pub crop: Option<[u32; 4]>,
    /// Output size. 0 keeps the size; one of them 0 keeps the aspect ratio.
    pub width: u32,
    pub height: u32,
    /// "jpeg" | "png" | "webp" (lossless) | "ico"
    pub format: String,
    /// JPEG quality 1–100.
    pub quality: u8,
    /// PNG: 0 = lossless, 2–256 = reduce to that many colours.
    pub colors: u16,
    /// Colour put behind transparent areas when the format has no transparency (JPEG).
    pub background: String,
    pub progressive: bool,
    /// ICO: the sizes to include.
    pub ico_sizes: Vec<u32>,
    /// JPEG: dots per inch recorded in the file, so it prints at its real size (passport photos).
    /// 0 records none.
    pub dpi: u16,
}

impl Default for Ops {
    fn default() -> Self {
        Ops {
            rotate: 0,
            flip_h: false,
            flip_v: false,
            crop: None,
            width: 0,
            height: 0,
            format: "jpeg".into(),
            quality: 80,
            colors: 0,
            background: "#ffffff".into(),
            progressive: true,
            ico_sizes: vec![16, 32, 48, 256],
            dpi: 0,
        }
    }
}

#[derive(Clone)]
pub struct Rgba {
    pub w: u32,
    pub h: u32,
    pub px: Vec<u8>,
}

impl Rgba {
    pub fn new(w: u32, h: u32, px: Vec<u8>) -> Result<Rgba, String> {
        if w == 0 || h == 0 {
            return Err("The picture is empty.".into());
        }
        if w as u64 * h as u64 > MAX_PIXELS {
            return Err(format!("The picture is {} × {} pixels; the limit is 100 megapixels.", w, h));
        }
        if px.len() != w as usize * h as usize * 4 {
            return Err("Pixel data does not match the size.".into());
        }
        Ok(Rgba { w, h, px })
    }
    fn at(&self, x: u32, y: u32) -> usize {
        (y as usize * self.w as usize + x as usize) * 4
    }
    pub fn has_alpha(&self) -> bool {
        self.px.chunks_exact(4).any(|p| p[3] != 255)
    }
    fn is_gray(&self) -> bool {
        self.px.chunks_exact(4).all(|p| p[0] == p[1] && p[1] == p[2])
    }
}

/// Quarter-turn rotation, clockwise.
pub fn rotate(img: &Rgba, deg: u32) -> Rgba {
    let deg = deg % 360;
    if deg == 0 {
        return img.clone();
    }
    let (w, h) = if deg == 180 { (img.w, img.h) } else { (img.h, img.w) };
    let mut px = vec![0u8; img.px.len()];
    for y in 0..img.h {
        for x in 0..img.w {
            let (nx, ny) = match deg {
                90 => (img.h - 1 - y, x),
                180 => (img.w - 1 - x, img.h - 1 - y),
                _ => (y, img.w - 1 - x), // 270
            };
            let s = img.at(x, y);
            let d = (ny as usize * w as usize + nx as usize) * 4;
            px[d..d + 4].copy_from_slice(&img.px[s..s + 4]);
        }
    }
    Rgba { w, h, px }
}

pub fn flip(img: &mut Rgba, horizontal: bool) {
    let (w, h) = (img.w as usize, img.h as usize);
    if horizontal {
        for y in 0..h {
            let row = &mut img.px[y * w * 4..(y + 1) * w * 4];
            for x in 0..w / 2 {
                for c in 0..4 {
                    row.swap(x * 4 + c, (w - 1 - x) * 4 + c);
                }
            }
        }
    } else {
        for y in 0..h / 2 {
            let (top, bottom) = img.px.split_at_mut((h - 1 - y) * w * 4);
            top[y * w * 4..(y + 1) * w * 4].swap_with_slice(&mut bottom[..w * 4]);
        }
    }
}

pub fn crop(img: &Rgba, r: [u32; 4]) -> Result<Rgba, String> {
    let [x, y, w, h] = r;
    if w == 0 || h == 0 || x >= img.w || y >= img.h {
        return Err("The crop area is outside the picture.".into());
    }
    let w = w.min(img.w - x);
    let h = h.min(img.h - y);
    let mut px = Vec::with_capacity(w as usize * h as usize * 4);
    for row in y..y + h {
        let s = img.at(x, row);
        px.extend_from_slice(&img.px[s..s + w as usize * 4]);
    }
    Ok(Rgba { w, h, px })
}

/// The output size for a requested width and height (0 = keep / follow the aspect ratio).
pub fn target_size(w: u32, h: u32, tw: u32, th: u32) -> (u32, u32) {
    match (tw, th) {
        (0, 0) => (w, h),
        (tw, 0) => (tw, ((h as f64 * tw as f64 / w as f64).round() as u32).max(1)),
        (0, th) => (((w as f64 * th as f64 / h as f64).round() as u32).max(1), th),
        (tw, th) => (tw, th),
    }
}

fn lanczos3(x: f64) -> f64 {
    let x = x.abs();
    if x < 1e-9 {
        1.0
    } else if x < 3.0 {
        let px = std::f64::consts::PI * x;
        3.0 * px.sin() * (px / 3.0).sin() / (px * px)
    } else {
        0.0
    }
}

/// Catmull-Rom cubic, a sharp filter for enlarging.
fn cubic(x: f64) -> f64 {
    let x = x.abs();
    if x < 1.0 {
        1.5 * x * x * x - 2.5 * x * x + 1.0
    } else if x < 2.0 {
        -0.5 * x * x * x + 2.5 * x * x - 4.0 * x + 2.0
    } else {
        0.0
    }
}

/// For each output position: the first input index and normalised weights.
fn weights(src: u32, dst: u32, up: bool) -> Vec<(usize, Vec<f32>)> {
    let (f, support): (fn(f64) -> f64, f64) = if up { (cubic, 2.0) } else { (lanczos3, 3.0) };
    let scale = dst as f64 / src as f64;
    let stretch = if scale < 1.0 { 1.0 / scale } else { 1.0 };
    let radius = support * stretch;
    (0..dst)
        .map(|i| {
            let centre = (i as f64 + 0.5) / scale;
            let lo = ((centre - radius).floor().max(0.0)) as usize;
            let hi = ((centre + radius).ceil() as usize).min(src as usize);
            let mut w: Vec<f64> = (lo..hi).map(|j| f((j as f64 + 0.5 - centre) / stretch)).collect();
            let sum: f64 = w.iter().sum();
            if sum.abs() > 1e-12 {
                w.iter_mut().for_each(|v| *v /= sum);
            }
            (lo, w.into_iter().map(|v| v as f32).collect())
        })
        .collect()
}

/// Resampling in two passes (rows, then columns): Lanczos3 when shrinking, Catmull-Rom when
/// enlarging. Colours are weighted by alpha so transparent pixels do not bleed dark fringes.
pub fn resize(img: &Rgba, w: u32, h: u32) -> Result<Rgba, String> {
    if w == img.w && h == img.h {
        return Ok(img.clone());
    }
    if w == 0 || h == 0 || w as u64 * h as u64 > MAX_PIXELS {
        return Err("That size is over the 100-megapixel limit.".into());
    }
    let (sw, sh) = (img.w as usize, img.h as usize);
    // Premultiplied floats.
    let pre: Vec<f32> = img
        .px
        .chunks_exact(4)
        .flat_map(|p| {
            let a = p[3] as f32 / 255.0;
            [p[0] as f32 * a, p[1] as f32 * a, p[2] as f32 * a, p[3] as f32]
        })
        .collect();
    let wx = weights(img.w, w, w > img.w);
    let mut mid = vec![0f32; w as usize * sh * 4];
    for y in 0..sh {
        let row = &pre[y * sw * 4..(y + 1) * sw * 4];
        for (x, (lo, ws)) in wx.iter().enumerate() {
            let mut acc = [0f32; 4];
            for (k, wt) in ws.iter().enumerate() {
                let p = &row[(lo + k) * 4..(lo + k) * 4 + 4];
                for c in 0..4 {
                    acc[c] += p[c] * wt;
                }
            }
            mid[(y * w as usize + x) * 4..(y * w as usize + x) * 4 + 4].copy_from_slice(&acc);
        }
    }
    let wy = weights(img.h, h, h > img.h);
    let mut px = vec![0u8; w as usize * h as usize * 4];
    let ww = w as usize;
    for (y, (lo, ws)) in wy.iter().enumerate() {
        for x in 0..ww {
            let mut acc = [0f32; 4];
            for (k, wt) in ws.iter().enumerate() {
                let i = ((lo + k) * ww + x) * 4;
                for c in 0..4 {
                    acc[c] += mid[i + c] * wt;
                }
            }
            let a = acc[3].clamp(0.0, 255.0);
            let o = (y * ww + x) * 4;
            if a < 0.5 {
                px[o..o + 4].copy_from_slice(&[0, 0, 0, 0]);
            } else {
                let k = 255.0 / a;
                for c in 0..3 {
                    px[o + c] = (acc[c] * k).round().clamp(0.0, 255.0) as u8;
                }
                px[o + 3] = a.round() as u8;
            }
        }
    }
    Ok(Rgba { w, h, px })
}

fn hex(s: &str) -> [u8; 3] {
    let s = s.trim_start_matches('#');
    let v = u32::from_str_radix(s, 16).unwrap_or(0xffffff);
    if s.len() == 6 { [(v >> 16) as u8, (v >> 8) as u8, v as u8] } else { [255, 255, 255] }
}

/// RGB with transparent areas blended onto a background colour.
fn flatten(img: &Rgba, bg: [u8; 3]) -> Vec<u8> {
    let mut out = Vec::with_capacity(img.w as usize * img.h as usize * 3);
    for p in img.px.chunks_exact(4) {
        let a = p[3] as u32;
        for c in 0..3 {
            out.push(((p[c] as u32 * a + bg[c] as u32 * (255 - a) + 127) / 255) as u8);
        }
    }
    out
}

pub fn encode_jpeg(img: &Rgba, quality: u8, progressive: bool, bg: [u8; 3]) -> Result<Vec<u8>, String> {
    if img.w > 65535 || img.h > 65535 {
        return Err("JPEG allows at most 65,535 pixels per side.".into());
    }
    let mut buf = vec![];
    let mut enc = jpeg_encoder::Encoder::new(&mut buf, quality.clamp(1, 100));
    enc.set_progressive(progressive);
    enc.set_optimized_huffman_tables(true);
    // Keep full colour detail at high quality; halve it (as cameras do) below that.
    enc.set_sampling_factor(if quality >= 90 { jpeg_encoder::SamplingFactor::R_4_4_4 } else { jpeg_encoder::SamplingFactor::R_4_2_0 });
    enc.encode(&flatten(img, bg), img.w as u16, img.h as u16, jpeg_encoder::ColorType::Rgb).map_err(|e| e.to_string())?;
    Ok(buf)
}

/// Baseline or progressive JPEG of one grey channel (scans, black-and-white pages).
pub fn encode_jpeg_gray(px: &[u8], w: u32, h: u32, quality: u8) -> Result<Vec<u8>, String> {
    if w > 65535 || h > 65535 || px.len() != w as usize * h as usize {
        return Err("Bad grey image size.".into());
    }
    let mut buf = vec![];
    let mut enc = jpeg_encoder::Encoder::new(&mut buf, quality.clamp(1, 100));
    enc.set_optimized_huffman_tables(true);
    enc.encode(px, w as u16, h as u16, jpeg_encoder::ColorType::Luma).map_err(|e| e.to_string())?;
    Ok(buf)
}

/// Lossless PNG in the smallest colour type that holds the picture exactly,
/// or a palette PNG of at most `colors` colours.
pub fn encode_png(img: &Rgba, colors: u16) -> Result<Vec<u8>, String> {
    let mut buf = vec![];
    {
        let mut enc = png::Encoder::new(&mut buf, img.w, img.h);
        enc.set_compression(png::Compression::High);
        enc.set_depth(png::BitDepth::Eight);
        let alpha = img.has_alpha();
        let data: Vec<u8> = if colors >= 2 {
            let n = colors.min(256) as usize;
            let nq = color_quant::NeuQuant::new(10, n, &img.px);
            let map = nq.color_map_rgba();
            let mut pal = Vec::with_capacity(n * 3);
            let mut trns = Vec::with_capacity(n);
            for c in map.chunks_exact(4) {
                pal.extend_from_slice(&c[..3]);
                trns.push(c[3]);
            }
            enc.set_color(png::ColorType::Indexed);
            enc.set_palette(pal);
            if alpha {
                enc.set_trns(trns);
            }
            img.px.chunks_exact(4).map(|p| nq.index_of(p) as u8).collect()
        } else {
            match (alpha, img.is_gray()) {
                (false, true) => {
                    enc.set_color(png::ColorType::Grayscale);
                    img.px.chunks_exact(4).map(|p| p[0]).collect()
                }
                (true, true) => {
                    enc.set_color(png::ColorType::GrayscaleAlpha);
                    img.px.chunks_exact(4).flat_map(|p| [p[0], p[3]]).collect()
                }
                (false, false) => {
                    enc.set_color(png::ColorType::Rgb);
                    img.px.chunks_exact(4).flat_map(|p| [p[0], p[1], p[2]]).collect()
                }
                (true, false) => {
                    enc.set_color(png::ColorType::Rgba);
                    img.px.clone()
                }
            }
        };
        let mut w = enc.write_header().map_err(|e| e.to_string())?;
        w.write_image_data(&data).map_err(|e| e.to_string())?;
    }
    Ok(buf)
}

pub fn encode_webp_lossless(img: &Rgba) -> Result<Vec<u8>, String> {
    if img.w > 16383 || img.h > 16383 {
        return Err("WebP allows at most 16,383 pixels per side.".into());
    }
    let mut buf = vec![];
    let alpha = img.has_alpha();
    let (data, ct) = if alpha {
        (img.px.clone(), image_webp::ColorType::Rgba8)
    } else {
        (img.px.chunks_exact(4).flat_map(|p| [p[0], p[1], p[2]]).collect(), image_webp::ColorType::Rgb8)
    };
    image_webp::WebPEncoder::new(&mut buf).encode(&data, img.w, img.h, ct).map_err(|e| e.to_string())?;
    Ok(buf)
}

/// A Windows icon holding one PNG per size. Non-square pictures are centred on a transparent square.
pub fn encode_ico(img: &Rgba, sizes: &[u32]) -> Result<Vec<u8>, String> {
    let side = img.w.max(img.h);
    let mut square = Rgba { w: side, h: side, px: vec![0; side as usize * side as usize * 4] };
    let (ox, oy) = ((side - img.w) / 2, (side - img.h) / 2);
    for y in 0..img.h {
        let s = img.at(0, y);
        let d = square.at(ox, oy + y);
        square.px[d..d + img.w as usize * 4].copy_from_slice(&img.px[s..s + img.w as usize * 4]);
    }
    let mut sizes: Vec<u32> = sizes.iter().copied().filter(|s| (1..=256).contains(s)).collect();
    sizes.sort_unstable();
    sizes.dedup();
    if sizes.is_empty() {
        return Err("Choose at least one icon size.".into());
    }
    let pngs = sizes
        .iter()
        .map(|&s| resize(&square, s, s).and_then(|r| encode_png(&r, 0)))
        .collect::<Result<Vec<_>, _>>()?;
    let mut out = vec![0, 0, 1, 0];
    out.extend_from_slice(&(sizes.len() as u16).to_le_bytes());
    let mut offset = 6 + 16 * sizes.len() as u32;
    for (s, p) in sizes.iter().zip(&pngs) {
        let b = if *s == 256 { 0 } else { *s as u8 };
        out.extend_from_slice(&[b, b, 0, 0]);
        out.extend_from_slice(&1u16.to_le_bytes()); // colour planes
        out.extend_from_slice(&32u16.to_le_bytes()); // bits per pixel
        out.extend_from_slice(&(p.len() as u32).to_le_bytes());
        out.extend_from_slice(&offset.to_le_bytes());
        offset += p.len() as u32;
    }
    for p in pngs {
        out.extend_from_slice(&p);
    }
    Ok(out)
}

/// Rotate, flip, crop and resize; the pixels the encoder will get.
pub fn transform(img: Rgba, ops: &Ops) -> Result<Rgba, String> {
    if ![0, 90, 180, 270].contains(&(ops.rotate % 360)) {
        return Err("Rotation must be a quarter turn.".into());
    }
    let mut img = rotate(&img, ops.rotate);
    if ops.flip_h {
        flip(&mut img, true);
    }
    if ops.flip_v {
        flip(&mut img, false);
    }
    if let Some(r) = ops.crop {
        img = crop(&img, r)?;
    }
    let (w, h) = target_size(img.w, img.h, ops.width, ops.height);
    resize(&img, w, h)
}

/// Record a print resolution in a JPEG's JFIF header (APP0), adding the header if it has none.
pub fn set_jpeg_dpi(mut b: Vec<u8>, dpi: u16) -> Vec<u8> {
    if dpi == 0 || b.len() < 4 || b[0] != 0xFF || b[1] != 0xD8 {
        return b;
    }
    let d = dpi.to_be_bytes();
    if b.len() >= 18 && b[2] == 0xFF && b[3] == 0xE0 && &b[6..11] == b"JFIF\0" {
        b[13] = 1; // dots per inch
        b[14..16].copy_from_slice(&d);
        b[16..18].copy_from_slice(&d);
        return b;
    }
    let app0 = [0xFF, 0xE0, 0x00, 0x10, b'J', b'F', b'I', b'F', 0x00, 0x01, 0x01, 0x01, d[0], d[1], d[0], d[1], 0x00, 0x00];
    b.splice(2..2, app0);
    b
}

pub fn encode(img: &Rgba, ops: &Ops) -> Result<Vec<u8>, String> {
    match ops.format.as_str() {
        "jpeg" | "jpg" => encode_jpeg(img, ops.quality, ops.progressive, hex(&ops.background)).map(|b| set_jpeg_dpi(b, ops.dpi)),
        "png" => encode_png(img, ops.colors),
        "webp" => encode_webp_lossless(img),
        "ico" => encode_ico(img, &ops.ico_sizes),
        f => Err(format!("Unknown output format: {}", f)),
    }
}

pub fn process_rgba(px: Vec<u8>, w: u32, h: u32, ops: &Ops) -> Result<Vec<u8>, String> {
    let img = transform(Rgba::new(w, h, px)?, ops)?;
    encode(&img, ops)
}

// ---------- What metadata a file carries ----------

/// Latitude and longitude in degrees from the EXIF GPS block, when present and sane.
fn gps_coords(tiff: &[u8], ifd: usize, u16at: &dyn Fn(usize) -> Option<u16>, u32at: &dyn Fn(usize) -> Option<u32>) -> Option<(f64, f64)> {
    let n = u16at(ifd)? as usize;
    let (mut lat, mut lon, mut lat_ref, mut lon_ref) = (None, None, b'N', b'E');
    let dms = |at: usize| -> Option<f64> {
        let off = u32at(at)? as usize;
        let r = |k: usize| -> Option<f64> { let (a, b) = (u32at(off + k * 8)? as f64, u32at(off + k * 8 + 4)? as f64); if b == 0.0 { None } else { Some(a / b) } };
        Some(r(0)? + r(1)? / 60.0 + r(2)? / 3600.0)
    };
    for i in 0..n {
        let e = ifd + 2 + i * 12;
        match u16at(e)? {
            1 => lat_ref = *tiff.get(e + 8)?,
            2 => lat = dms(e + 8),
            3 => lon_ref = *tiff.get(e + 8)?,
            4 => lon = dms(e + 8),
            _ => {}
        }
    }
    let (la, lo) = (lat?, lon?);
    let la = if lat_ref == b'S' { -la } else { la };
    let lo = if lon_ref == b'W' { -lo } else { lo };
    if la.abs() <= 90.0 && lo.abs() <= 180.0 && !(la == 0.0 && lo == 0.0) { Some((la, lo)) } else { None }
}

fn exif_summary(tiff: &[u8], out: &mut Meta) {
    out.exif = true;
    if tiff.len() < 8 {
        return;
    }
    let le = &tiff[..2] == b"II";
    let u16at = |i: usize| tiff.get(i..i + 2).map(|b| if le { u16::from_le_bytes([b[0], b[1]]) } else { u16::from_be_bytes([b[0], b[1]]) });
    let u32at = |i: usize| tiff.get(i..i + 4).map(|b| if le { u32::from_le_bytes([b[0], b[1], b[2], b[3]]) } else { u32::from_be_bytes([b[0], b[1], b[2], b[3]]) });
    let Some(ifd) = u32at(4).map(|v| v as usize) else { return };
    let Some(n) = u16at(ifd) else { return };
    let ascii = |count: u32, val_at: usize| -> String {
        let count = count as usize;
        let start = if count <= 4 { Some(val_at) } else { u32at(val_at).map(|o| o as usize) };
        start
            .and_then(|s| tiff.get(s..s + count))
            .map(|b| String::from_utf8_lossy(b).trim_end_matches('\0').trim().to_string())
            .unwrap_or_default()
    };
    let (mut make, mut model) = (String::new(), String::new());
    for i in 0..n as usize {
        let e = ifd + 2 + i * 12;
        let (Some(tag), Some(count)) = (u16at(e), u32at(e + 4)) else { break };
        match tag {
            0x8825 => {
                out.gps = true;
                if let Some(g) = u32at(e + 8) {
                    out.coords = gps_coords(tiff, g as usize, &u16at, &u32at);
                }
            }
            0x010F => make = ascii(count, e + 8),
            0x0110 => model = ascii(count, e + 8),
            0x0132 => out.date = ascii(count, e + 8),
            0x0112 => out.orientation = u16at(e + 8).unwrap_or(1),
            _ => out.exif_other = true,
        }
    }
    let cam = if model.starts_with(&make) { model } else { format!("{} {}", make, model) };
    out.camera = cam.trim().chars().take(60).collect();
}

#[derive(Default)]
pub struct Meta {
    pub exif: bool,
    pub gps: bool,
    pub camera: String,
    pub date: String,
    pub xmp: bool,
    pub icc: bool,
    pub comments: bool,
    /// EXIF orientation (1 = upright), kept when stripping so photos do not turn sideways.
    pub orientation: u16,
    /// Where the photo was taken, if it says.
    pub coords: Option<(f64, f64)>,
    /// EXIF holds something besides orientation (which is harmless and kept when stripping).
    pub exif_other: bool,
}

pub fn scan_meta(b: &[u8]) -> (String, Meta) {
    let mut m = Meta::default();
    let xmp_gps = |s: &[u8]| s.windows(11).any(|w| w == b"GPSLatitude");
    if b.starts_with(&[0xFF, 0xD8]) {
        let mut i = 2;
        while i + 4 <= b.len() && b[i] == 0xFF {
            let marker = b[i + 1];
            if marker == 0xDA || marker == 0xD9 {
                break;
            }
            let len = u16::from_be_bytes([b[i + 2], b[i + 3]]) as usize;
            let seg = b.get(i + 4..i + 2 + len).unwrap_or(&[]);
            match marker {
                0xE1 if seg.starts_with(b"Exif\0\0") => exif_summary(&seg[6..], &mut m),
                0xE1 if seg.starts_with(b"http://ns.adobe.com/xap/") => {
                    m.xmp = true;
                    m.gps |= xmp_gps(seg);
                }
                0xE2 if seg.starts_with(b"ICC_PROFILE") => m.icc = true,
                0xFE => m.comments = true,
                _ => {}
            }
            i += 2 + len;
        }
        return ("JPEG".into(), m);
    }
    if b.starts_with(b"\x89PNG\r\n\x1a\n") {
        let mut i = 8;
        while i + 8 <= b.len() {
            let len = u32::from_be_bytes([b[i], b[i + 1], b[i + 2], b[i + 3]]) as usize;
            let kind = &b[i + 4..i + 8];
            let data = b.get(i + 8..i + 8 + len).unwrap_or(&[]);
            match kind {
                b"eXIf" => exif_summary(data, &mut m),
                b"iCCP" => m.icc = true,
                b"iTXt" if data.starts_with(b"XML:com.adobe.xmp") => {
                    m.xmp = true;
                    m.gps |= xmp_gps(data);
                }
                b"tEXt" | b"zTXt" | b"iTXt" => m.comments = true,
                b"IEND" => break,
                _ => {}
            }
            i += 12 + len;
        }
        return ("PNG".into(), m);
    }
    if b.len() > 12 && &b[..4] == b"RIFF" && &b[8..12] == b"WEBP" {
        let mut i = 12;
        while i + 8 <= b.len() {
            let kind = &b[i..i + 4];
            let len = u32::from_le_bytes([b[i + 4], b[i + 5], b[i + 6], b[i + 7]]) as usize;
            let data = b.get(i + 8..i + 8 + len).unwrap_or(&[]);
            match kind {
                b"EXIF" => exif_summary(data.strip_prefix(b"Exif\0\0").unwrap_or(data), &mut m),
                b"XMP " => {
                    m.xmp = true;
                    m.gps |= xmp_gps(data);
                }
                b"ICCP" => m.icc = true,
                _ => {}
            }
            i += 8 + len + (len & 1);
        }
        return ("WebP".into(), m);
    }
    let kind = if b.starts_with(b"GIF8") {
        "GIF"
    } else if b.starts_with(b"BM") {
        "BMP"
    } else if b.len() > 12 && &b[4..8] == b"ftyp" {
        if b[8..12].starts_with(b"avi") { "AVIF" } else { "HEIC" }
    } else {
        ""
    };
    (kind.into(), m)
}

pub fn meta_json(b: &[u8]) -> Value {
    let (format, m) = scan_meta(b);
    let mut found = vec![];
    if let Some((la, lo)) = m.coords {
        found.push(format!("location ({:.4}° {}, {:.4}° {})", la.abs(), if la < 0.0 { "S" } else { "N" }, lo.abs(), if lo < 0.0 { "W" } else { "E" }));
    } else if m.gps {
        found.push("location (GPS)".to_string());
    }
    if !m.camera.is_empty() {
        found.push(format!("camera ({})", m.camera));
    }
    if !m.date.is_empty() {
        found.push(format!("date taken ({})", m.date));
    }
    if m.exif && m.exif_other && found.is_empty() {
        found.push("EXIF data".into());
    }
    if m.xmp {
        found.push("XMP data".into());
    }
    if m.comments {
        found.push("text comments".into());
    }
    json!({ "format": format, "gps": m.gps, "coords": m.coords.map(|(a, b)| vec![a, b]), "camera": m.camera, "date": m.date, "exif": m.exif, "icc": m.icc, "found": found })
}

// ---------- Remove metadata without touching the picture ----------

/// A minimal EXIF block holding only the orientation, so a phone photo stays upright.
fn orientation_exif(o: u16) -> Vec<u8> {
    let mut t = b"Exif\0\0MM\0\x2a\0\0\0\x08\0\x01".to_vec();
    t.extend_from_slice(&0x0112u16.to_be_bytes());
    t.extend_from_slice(&3u16.to_be_bytes()); // SHORT
    t.extend_from_slice(&1u32.to_be_bytes());
    t.extend_from_slice(&o.to_be_bytes());
    t.extend_from_slice(&[0, 0, 0, 0, 0, 0]); // padding, then no next IFD
    t
}

/// The file with location, camera, date, comments and other metadata removed, and the
/// picture data copied byte for byte. Colour profiles are kept so colours do not shift.
pub fn strip_meta(b: &[u8]) -> Result<Vec<u8>, String> {
    let (format, meta) = scan_meta(b);
    match format.as_str() {
        "JPEG" => {
            let mut out = vec![0xFF, 0xD8];
            if meta.orientation > 1 && meta.orientation <= 8 {
                let seg = orientation_exif(meta.orientation);
                out.extend_from_slice(&[0xFF, 0xE1]);
                out.extend_from_slice(&((seg.len() + 2) as u16).to_be_bytes());
                out.extend_from_slice(&seg);
            }
            let mut i = 2;
            loop {
                if i + 4 > b.len() || b[i] != 0xFF {
                    return Err("This JPEG is damaged: its header ends early.".into());
                }
                let marker = b[i + 1];
                if marker == 0xFF {
                    i += 1; // fill byte
                    continue;
                }
                if marker == 0xDA {
                    // Start of scan: copy the picture data up to and including the end-of-image
                    // marker. Anything after it (preview images that phones append, which carry
                    // their own location data) is left out.
                    let mut j = i + 2;
                    let mut end = b.len();
                    while j + 1 < b.len() {
                        if b[j] == 0xFF && b[j + 1] == 0xD9 {
                            end = j + 2;
                            break;
                        }
                        j += 1;
                    }
                    out.extend_from_slice(&b[i..end]);
                    return Ok(out);
                }
                let len = u16::from_be_bytes([b[i + 2], b[i + 3]]) as usize;
                let seg = b.get(i..i + 2 + len).ok_or("This JPEG is damaged: a header segment is cut short.")?;
                let body = &seg[4..];
                let drop = match marker {
                    0xE1 => true,                                    // EXIF, XMP
                    0xE2 => !body.starts_with(b"ICC_PROFILE\0"),     // keep colour profile, drop MPF and others
                    0xE3..=0xED | 0xEF => true,                      // maker data, IPTC (APP13), etc.
                    0xFE => true,                                    // comments
                    _ => false,                                      // JFIF, Adobe (colour transform), tables, frame
                };
                if !drop {
                    out.extend_from_slice(seg);
                }
                i += 2 + len;
            }
        }
        "PNG" => {
            let mut out = b[..8].to_vec();
            let mut i = 8;
            while i + 12 <= b.len() {
                let len = u32::from_be_bytes([b[i], b[i + 1], b[i + 2], b[i + 3]]) as usize;
                let end = i + 12 + len;
                if end > b.len() {
                    return Err("This PNG is damaged: a chunk is cut short.".into());
                }
                let kind = &b[i + 4..i + 8];
                if !matches!(kind, b"eXIf" | b"tEXt" | b"zTXt" | b"iTXt" | b"tIME") {
                    out.extend_from_slice(&b[i..end]);
                }
                i = end;
                if kind == b"IEND" {
                    break;
                }
            }
            Ok(out)
        }
        "WebP" => {
            let mut body = b"WEBP".to_vec();
            let mut i = 12;
            while i + 8 <= b.len() {
                let kind = &b[i..i + 4];
                let len = u32::from_le_bytes([b[i + 4], b[i + 5], b[i + 6], b[i + 7]]) as usize;
                let end = (i + 8 + len + (len & 1)).min(b.len());
                if kind == b"VP8X" && i + 8 < b.len() {
                    let mut c = b[i..end].to_vec();
                    c[8] &= !(0x08 | 0x04); // clear the EXIF and XMP flags
                    body.extend_from_slice(&c);
                } else if kind != b"EXIF" && kind != b"XMP " {
                    body.extend_from_slice(&b[i..end]);
                }
                i = end;
            }
            let mut out = b"RIFF".to_vec();
            out.extend_from_slice(&(body.len() as u32).to_le_bytes());
            out.extend_from_slice(&body);
            Ok(out)
        }
        "" => Err("This is not a JPEG, PNG or WebP picture.".into()),
        f => Err(format!("{} files are not supported here; use Convert image to save a copy as JPEG or PNG, which leaves the data out.", f)),
    }
}

// ---------- Background removal (no AI: paper and plain backgrounds) ----------

#[derive(Deserialize, Debug, Clone)]
#[serde(default)]
pub struct BgOpts {
    /// "paper": ink on paper (signatures, stamps, documents); light background estimated locally,
    /// so shadows and uneven light disappear. "plain": a uniform background (logos, products),
    /// removed from the edges inward.
    pub mode: String,
    /// 0–100. Paper: how faint a mark still counts as ink. Plain: how different from the
    /// background a colour may be and still be removed.
    pub tolerance: f32,
    /// Plain mode: the background colour, or empty to use the colour around the edges.
    pub color: String,
    /// Plain mode: also remove background-coloured areas not connected to the edges (inside an O).
    pub everywhere: bool,
    /// Paper mode: "" keeps the ink's own colour; a hex colour recolours all ink to it.
    pub ink: String,
}

impl Default for BgOpts {
    fn default() -> Self {
        BgOpts { mode: "plain".into(), tolerance: 30.0, color: String::new(), everywhere: false, ink: String::new() }
    }
}

fn smooth(e0: f32, e1: f32, x: f32) -> f32 {
    let t = ((x - e0) / (e1 - e0)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

/// Brightest value in each window, by separable sliding maximum: the "paper" under the ink.
fn max_filter(src: &[f32], w: usize, h: usize, r: usize) -> Vec<f32> {
    let mut tmp = vec![0f32; w * h];
    for y in 0..h {
        for x in 0..w {
            let (a, b) = (x.saturating_sub(r), (x + r).min(w - 1));
            tmp[y * w + x] = src[y * w + a..=y * w + b].iter().cloned().fold(0.0, f32::max);
        }
    }
    let mut out = vec![0f32; w * h];
    for y in 0..h {
        let (a, b) = (y.saturating_sub(r), (y + r).min(h - 1));
        for x in 0..w {
            out[y * w + x] = (a..=b).map(|yy| tmp[yy * w + x]).fold(0.0, f32::max);
        }
    }
    out
}

fn box_blur(src: &[f32], w: usize, h: usize, r: usize) -> Vec<f32> {
    let mut tmp = vec![0f32; w * h];
    for y in 0..h {
        for x in 0..w {
            let (a, b) = (x.saturating_sub(r), (x + r).min(w - 1));
            tmp[y * w + x] = src[y * w + a..=y * w + b].iter().sum::<f32>() / (b - a + 1) as f32;
        }
    }
    let mut out = vec![0f32; w * h];
    for y in 0..h {
        let (a, b) = (y.saturating_sub(r), (y + r).min(h - 1));
        for x in 0..w {
            out[y * w + x] = (a..=b).map(|yy| tmp[yy * w + x]).sum::<f32>() / (b - a + 1) as f32;
        }
    }
    out
}

/// Ink on paper: estimate the paper brightness around every pixel on a small copy (a large
/// maximum filter, then a blur), so shadows and gradients count as paper. Ink is whatever is
/// clearly darker than its local paper; partial darkness gives partial transparency, which
/// keeps pen strokes smooth.
fn remove_paper(img: &Rgba, o: &BgOpts) -> Rgba {
    let (w, h) = (img.w as usize, img.h as usize);
    let lum: Vec<f32> = img.px.chunks_exact(4).map(|p| 0.2126 * p[0] as f32 + 0.7152 * p[1] as f32 + 0.0722 * p[2] as f32).collect();
    // Work at about 256 px on the long side for the paper estimate.
    let k = ((w.max(h) as f32) / 256.0).ceil().max(1.0) as usize;
    let (sw, sh) = (w.div_ceil(k), h.div_ceil(k));
    let mut small = vec![0f32; sw * sh];
    for sy in 0..sh {
        for sx in 0..sw {
            let mut m = 0f32;
            for y in sy * k..((sy + 1) * k).min(h) {
                for x in sx * k..((sx + 1) * k).min(w) {
                    m = m.max(lum[y * w + x]);
                }
            }
            small[sy * sw + sx] = m;
        }
    }
    // Just wider than a pen stroke, so the estimate follows shadows instead of reaching past them.
    let r = (sw.max(sh) / 64).max(2);
    let paper = box_blur(&max_filter(&small, sw, sh, r), sw, sh, r);
    let paper_at = |x: usize, y: usize| -> f32 {
        // Bilinear sample of the small paper map.
        let fx = ((x as f32 + 0.5) / k as f32 - 0.5).clamp(0.0, (sw - 1) as f32);
        let fy = ((y as f32 + 0.5) / k as f32 - 0.5).clamp(0.0, (sh - 1) as f32);
        let (x0, y0) = (fx.floor() as usize, fy.floor() as usize);
        let (x1, y1) = ((x0 + 1).min(sw - 1), (y0 + 1).min(sh - 1));
        let (tx, ty) = (fx - x0 as f32, fy - y0 as f32);
        let a = paper[y0 * sw + x0] * (1.0 - tx) + paper[y0 * sw + x1] * tx;
        let b = paper[y1 * sw + x0] * (1.0 - tx) + paper[y1 * sw + x1] * tx;
        a * (1.0 - ty) + b * ty
    };
    // Tolerance 0–100 maps to the darkness (relative to paper) where ink starts.
    let t = o.tolerance.clamp(0.0, 100.0) / 100.0;
    // Pen ink is typically 60–80% darker than its paper; even a strong shadow is about 25%.
    let (lo, hi) = (0.16 + 0.16 * (1.0 - t), 0.4 + 0.2 * (1.0 - t));
    let ink = if o.ink.is_empty() { None } else { Some(hex(&o.ink)) };
    let mut px = img.px.clone();
    for y in 0..h {
        for x in 0..w {
            let i = y * w + x;
            let pp = paper_at(x, y).max(1.0);
            let dark = ((pp - lum[i]) / pp).max(0.0);
            let a = smooth(lo, hi, dark) * (img.px[i * 4 + 3] as f32 / 255.0);
            let q = &mut px[i * 4..i * 4 + 4];
            match ink {
                Some(c) => q[..3].copy_from_slice(&c),
                None if a > 0.0 => {
                    // Un-mix the paper: the colour the ink would have on its own.
                    let scale = 255.0 / pp;
                    for c in 0..3 {
                        let seen = (img.px[i * 4 + c] as f32 * scale).min(255.0);
                        q[c] = ((seen - (1.0 - a) * 255.0) / a).clamp(0.0, 255.0) as u8;
                    }
                }
                None => {}
            }
            q[3] = (a * 255.0).round() as u8;
        }
    }
    Rgba { w: img.w, h: img.h, px }
}

/// Colour distance in OKLab-like terms (perceptual enough for keying), 0–~100.
fn color_dist(a: &[u8], b: [u8; 3]) -> f32 {
    let f = |v: u8| { let c = v as f32 / 255.0; if c <= 0.04045 { c / 12.92 } else { ((c + 0.055) / 1.055).powf(2.4) } };
    let lab = |r: f32, g: f32, b: f32| {
        let l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b).cbrt();
        let m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b).cbrt();
        let s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b).cbrt();
        [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s]
    };
    let p = lab(f(a[0]), f(a[1]), f(a[2]));
    let q = lab(f(b[0]), f(b[1]), f(b[2]));
    ((p[0] - q[0]).powi(2) + (p[1] - q[1]).powi(2) + (p[2] - q[2]).powi(2)).sqrt() * 100.0
}

/// The most common colour along the picture's edges (bucketed), as the background guess.
fn edge_color(img: &Rgba) -> [u8; 3] {
    let mut counts: std::collections::HashMap<[u8; 3], (u32, [u64; 3])> = std::collections::HashMap::new();
    let (w, h) = (img.w as usize, img.h as usize);
    let mut add = |x: usize, y: usize| {
        let p = &img.px[(y * w + x) * 4..(y * w + x) * 4 + 3];
        let e = counts.entry([p[0] >> 4, p[1] >> 4, p[2] >> 4]).or_insert((0, [0; 3]));
        e.0 += 1;
        for c in 0..3 {
            e.1[c] += p[c] as u64;
        }
    };
    for x in 0..w {
        add(x, 0);
        add(x, h - 1);
    }
    for y in 0..h {
        add(0, y);
        add(w - 1, y);
    }
    let (n, sum) = counts.into_values().max_by_key(|v| v.0).unwrap_or((1, [255; 3]));
    [(sum[0] / n as u64) as u8, (sum[1] / n as u64) as u8, (sum[2] / n as u64) as u8]
}

/// A uniform background removed from the edges inward (or everywhere), with a soft edge band
/// so outlines are not jagged.
fn remove_plain(img: &Rgba, o: &BgOpts) -> Rgba {
    let (w, h) = (img.w as usize, img.h as usize);
    let bg = if o.color.trim().is_empty() { edge_color(img) } else { hex(&o.color) };
    let tol = 2.0 + o.tolerance.clamp(0.0, 100.0) * 0.4; // 2–42 distance units
    let soft = tol * 0.5;
    let d: Vec<f32> = img.px.chunks_exact(4).map(|p| color_dist(p, bg)).collect();
    // Background = connected to an edge through pixels within tolerance (or anywhere, if asked).
    let mut is_bg = vec![false; w * h];
    if o.everywhere {
        for i in 0..w * h {
            is_bg[i] = d[i] <= tol;
        }
    } else {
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
            if is_bg[i] || d[i] > tol {
                continue;
            }
            is_bg[i] = true;
            let (x, y) = (i % w, i / w);
            if x > 0 { stack.push(i - 1); }
            if x + 1 < w { stack.push(i + 1); }
            if y > 0 { stack.push(i - w); }
            if y + 1 < h { stack.push(i + w); }
        }
    }
    let mut px = img.px.clone();
    for y in 0..h {
        for x in 0..w {
            let i = y * w + x;
            let a = if is_bg[i] {
                0.0
            } else {
                // Pixels next to the background and close to its colour fade out (anti-aliased edge).
                let near = (x > 0 && is_bg[i - 1]) || (x + 1 < w && is_bg[i + 1]) || (y > 0 && is_bg[i - w]) || (y + 1 < h && is_bg[i + w]);
                if near { smooth(tol, tol + soft, d[i]) } else { 1.0 }
            };
            let q = &mut px[i * 4..i * 4 + 4];
            if a > 0.0 && a < 1.0 {
                // Remove the background's tint from edge pixels.
                for c in 0..3 {
                    q[c] = ((q[c] as f32 - (1.0 - a) * bg[c] as f32) / a).clamp(0.0, 255.0) as u8;
                }
            }
            q[3] = (q[3] as f32 * a).round() as u8;
        }
    }
    Rgba { w: img.w, h: img.h, px }
}

pub fn remove_background(img: &Rgba, o: &BgOpts) -> Result<Rgba, String> {
    match o.mode.as_str() {
        "paper" => Ok(remove_paper(img, o)),
        "plain" => Ok(remove_plain(img, o)),
        m => Err(format!("Unknown background mode: {}", m)),
    }
}

// ---------- WebAssembly entry points ----------

/// `rgba` is the decoded picture; `ops_json` is an [`Ops`] object. Returns the encoded file.
#[cfg(feature = "exports")]
#[wasm_bindgen]
pub fn process(rgba: Vec<u8>, width: u32, height: u32, ops_json: &str) -> Result<Vec<u8>, JsError> {
    let ops: Ops = serde_json::from_str(ops_json).map_err(|e| JsError::new(&e.to_string()))?;
    process_rgba(rgba, width, height, &ops).map_err(|e| JsError::new(&e))
}

/// The pixels after rotation, flips, crop and resize, for encoders the browser provides
/// (lossy WebP). Size as reported by [`output_size`].
#[cfg(feature = "exports")]
#[wasm_bindgen]
pub fn pixels(rgba: Vec<u8>, width: u32, height: u32, ops_json: &str) -> Result<Vec<u8>, JsError> {
    let ops: Ops = serde_json::from_str(ops_json).map_err(|e| JsError::new(&e.to_string()))?;
    transform(Rgba::new(width, height, rgba).map_err(|e| JsError::new(&e))?, &ops).map(|i| i.px).map_err(|e| JsError::new(&e))
}

/// Output size for a picture of width × height after `ops` (rotation, crop, resize), as JSON {w, h}.
#[cfg(feature = "exports")]
#[wasm_bindgen]
pub fn output_size(width: u32, height: u32, ops_json: &str) -> String {
    let ops: Ops = serde_json::from_str(ops_json).unwrap_or_default();
    let (mut w, mut h) = if ops.rotate % 180 == 90 { (height, width) } else { (width, height) };
    if let Some([x, y, cw, ch]) = ops.crop {
        w = cw.min(w.saturating_sub(x));
        h = ch.min(h.saturating_sub(y));
    }
    let (w, h) = if w == 0 || h == 0 { (0, 0) } else { target_size(w, h, ops.width, ops.height) };
    json!({ "w": w, "h": h }).to_string()
}

/// RGBA with the background made transparent; `opts_json` is a [`BgOpts`].
#[cfg(feature = "exports")]
#[wasm_bindgen]
pub fn remove_bg(rgba: Vec<u8>, width: u32, height: u32, opts_json: &str) -> Result<Vec<u8>, JsError> {
    let o: BgOpts = serde_json::from_str(opts_json).map_err(|e| JsError::new(&e.to_string()))?;
    remove_background(&Rgba::new(width, height, rgba).map_err(|e| JsError::new(&e))?, &o).map(|r| r.px).map_err(|e| JsError::new(&e))
}

/// The picture with its metadata removed; see [`strip_meta`].
#[cfg(feature = "exports")]
#[wasm_bindgen]
pub fn strip(bytes: &[u8]) -> Result<Vec<u8>, JsError> {
    strip_meta(bytes).map_err(|e| JsError::new(&e))
}

/// What metadata the original file carries, as JSON.
#[cfg(feature = "exports")]
#[wasm_bindgen]
pub fn meta(bytes: &[u8]) -> String {
    meta_json(bytes).to_string()
}

/// Rotate by any angle (with flips); `opts_json` is an [`edit::RotateOpts`]. Returns RGBA of the
/// size given by [`rotate_size`].
#[cfg(feature = "exports")]
#[wasm_bindgen]
pub fn rotate_free(rgba: Vec<u8>, width: u32, height: u32, opts_json: &str) -> Result<Vec<u8>, JsError> {
    let o: edit::RotateOpts = serde_json::from_str(opts_json).map_err(|e| JsError::new(&e.to_string()))?;
    edit::rotate_any(&Rgba::new(width, height, rgba).map_err(|e| JsError::new(&e))?, &o).map(|r| r.px).map_err(|e| JsError::new(&e))
}

/// Size after [`rotate_free`], as JSON {w, h}.
#[cfg(feature = "exports")]
#[wasm_bindgen]
pub fn rotate_size(width: u32, height: u32, opts_json: &str) -> String {
    let o: edit::RotateOpts = serde_json::from_str(opts_json).unwrap_or_default();
    let (w, h) = edit::rotated_size(width, height, o.angle, &o.fit);
    json!({ "w": w, "h": h }).to_string()
}

/// Blur, pixelate or cover areas; `opts_json` is an [`edit::HideOpts`]. Returns RGBA, same size.
#[cfg(feature = "exports")]
#[wasm_bindgen]
pub fn hide_areas(rgba: Vec<u8>, width: u32, height: u32, opts_json: &str) -> Result<Vec<u8>, JsError> {
    let o: edit::HideOpts = serde_json::from_str(opts_json).map_err(|e| JsError::new(&e.to_string()))?;
    edit::hide(&Rgba::new(width, height, rgba).map_err(|e| JsError::new(&e))?, &o).map(|r| r.px).map_err(|e| JsError::new(&e))
}

/// Lay `layer` (RGBA, lw × lh) over the picture, once or tiled; `opts_json` is an
/// [`edit::OverlayOpts`]. Returns RGBA, same size as the picture.
#[cfg(feature = "exports")]
#[wasm_bindgen]
pub fn overlay_layer(rgba: Vec<u8>, width: u32, height: u32, layer: Vec<u8>, lw: u32, lh: u32, opts_json: &str) -> Result<Vec<u8>, JsError> {
    let o: edit::OverlayOpts = serde_json::from_str(opts_json).map_err(|e| JsError::new(&e.to_string()))?;
    let base = Rgba::new(width, height, rgba).map_err(|e| JsError::new(&e))?;
    let top = Rgba::new(lw, lh, layer).map_err(|e| JsError::new(&e))?;
    edit::overlay(&base, &top, &o).map(|r| r.px).map_err(|e| JsError::new(&e))
}

/// Where each picture goes in a collage, as JSON {ok, w, h, cells} or {ok: false, error}.
/// `sizes` holds width, height pairs.
#[cfg(feature = "exports")]
#[wasm_bindgen]
pub fn collage_plan(sizes: &[u32], opts_json: &str) -> String {
    let o: edit::CollageOpts = serde_json::from_str(opts_json).unwrap_or_default();
    let s: Vec<(u32, u32)> = sizes.chunks_exact(2).map(|c| (c[0], c[1])).collect();
    match edit::collage_layout(&s, &o) {
        Ok(l) => json!({ "ok": true, "w": l.w, "h": l.h, "cells": l.cells }).to_string(),
        Err(e) => json!({ "ok": false, "error": e }).to_string(),
    }
}

/// The collage as RGBA (size from [`collage_plan`]). `blob` is every picture's RGBA end to end,
/// `sizes` their width, height pairs.
#[cfg(feature = "exports")]
#[wasm_bindgen]
pub fn collage_make(blob: &[u8], sizes: &[u32], opts_json: &str) -> Result<Vec<u8>, JsError> {
    let o: edit::CollageOpts = serde_json::from_str(opts_json).map_err(|e| JsError::new(&e.to_string()))?;
    let mut pics = vec![];
    let mut at = 0usize;
    for c in sizes.chunks_exact(2) {
        let n = c[0] as usize * c[1] as usize * 4;
        if at + n > blob.len() {
            return Err(JsError::new("The picture data does not match the sizes."));
        }
        pics.push(Rgba::new(c[0], c[1], blob[at..at + n].to_vec()).map_err(|e| JsError::new(&e))?);
        at += n;
    }
    edit::collage(&pics, &o).map(|(r, _)| r.px).map_err(|e| JsError::new(&e))
}

/// Several outputs in one ZIP. `blob` is the files end to end, `lens` their sizes, names \n-joined.
#[cfg(feature = "exports")]
#[wasm_bindgen]
pub fn zip(blob: &[u8], lens: &[u32], names: &str) -> Result<Vec<u8>, JsError> {
    let names: Vec<&str> = names.split('\n').collect();
    if names.len() != lens.len() || lens.iter().map(|&l| l as usize).sum::<usize>() != blob.len() {
        return Err(JsError::new("File list does not match the data."));
    }
    let mut at = 0;
    let mut used = std::collections::HashSet::new();
    let mut files = vec![];
    for (n, &l) in names.iter().zip(lens) {
        let mut name = n.replace(['/', '\\'], "_");
        let mut k = 2;
        while !used.insert(name.clone()) {
            name = match n.rsplit_once('.') {
                Some((s, e)) => format!("{}-{}.{}", s, k, e),
                None => format!("{}-{}", n, k),
            };
            k += 1;
        }
        files.push((name, blob[at..at + l as usize].to_vec()));
        at += l as usize;
    }
    Ok(sit_zip::zip_store(&files))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A test card: red/green gradient, a blue square near the top-left, transparent bottom-right corner.
    fn card(w: u32, h: u32) -> Rgba {
        let mut px = vec![];
        for y in 0..h {
            for x in 0..w {
                let blue = x < w / 4 && y < h / 4;
                let clear = x >= w * 3 / 4 && y >= h * 3 / 4;
                px.extend_from_slice(&[(x * 255 / w) as u8, (y * 255 / h) as u8, if blue { 255 } else { 0 }, if clear { 0 } else { 255 }]);
            }
        }
        Rgba::new(w, h, px).unwrap()
    }

    fn px(img: &Rgba, x: u32, y: u32) -> [u8; 4] {
        let i = img.at(x, y);
        [img.px[i], img.px[i + 1], img.px[i + 2], img.px[i + 3]]
    }

    #[test]
    fn rotation_and_flips_move_pixels_correctly() {
        let img = card(8, 4);
        let corner = px(&img, 0, 0); // blue, top-left
        let r = rotate(&img, 90);
        assert_eq!((r.w, r.h), (4, 8));
        assert_eq!(px(&r, 3, 0), corner, "90° clockwise moves top-left to top-right");
        let r = rotate(&img, 180);
        assert_eq!(px(&r, 7, 3), corner);
        let r = rotate(&img, 270);
        assert_eq!(px(&r, 0, 7), corner);
        let mut f = img.clone();
        flip(&mut f, true);
        assert_eq!(px(&f, 7, 0), corner);
        let mut f = img.clone();
        flip(&mut f, false);
        assert_eq!(px(&f, 0, 3), corner);
        assert_eq!(rotate(&rotate(&img, 90), 270).px, img.px);
    }

    #[test]
    fn crop_and_sizes() {
        let img = card(100, 50);
        let c = crop(&img, [10, 5, 20, 10]).unwrap();
        assert_eq!((c.w, c.h), (20, 10));
        assert_eq!(px(&c, 0, 0), px(&img, 10, 5));
        assert_eq!((crop(&img, [90, 40, 50, 50]).unwrap().w), 10, "clipped to the picture");
        assert!(crop(&img, [100, 0, 5, 5]).is_err());
        assert_eq!(target_size(4000, 3000, 1200, 0), (1200, 900));
        assert_eq!(target_size(4000, 3000, 0, 300), (400, 300));
        assert_eq!(target_size(4000, 3000, 0, 0), (4000, 3000));
        let ops = r#"{"rotate":90,"crop":[0,0,50,60],"width":25}"#;
        assert_eq!(output_size(100, 50, ops), r#"{"w":25,"h":30}"#);
    }

    #[test]
    fn resize_keeps_colours_and_clear_edges() {
        let img = card(400, 200);
        let r = resize(&img, 100, 50).unwrap();
        assert_eq!((r.w, r.h, r.px.len()), (100, 50, 100 * 50 * 4));
        let blue = px(&r, 5, 5);
        assert!(blue[2] > 240 && blue[3] == 255, "{:?}", blue);
        assert_eq!(px(&r, 95, 45)[3], 0, "transparent corner stays transparent");
        let up = resize(&card(10, 10), 40, 40).unwrap();
        assert_eq!(up.w, 40);
        assert!(resize(&img, 20000, 20000).is_err());
    }

    fn png_decode(b: &[u8]) -> (png::OutputInfo, Vec<u8>) {
        let mut d = png::Decoder::new(std::io::Cursor::new(b));
        d.set_transformations(png::Transformations::EXPAND);
        let mut d = d.read_info().unwrap();
        let mut buf = vec![0; d.output_buffer_size().unwrap()];
        let info = d.next_frame(&mut buf).unwrap();
        (info, buf)
    }

    #[test]
    fn png_is_exact_and_picks_the_smallest_type() {
        let img = card(64, 32);
        let out = encode_png(&img, 0).unwrap();
        let (info, data) = png_decode(&out);
        assert_eq!(info.color_type, png::ColorType::Rgba);
        assert_eq!(&data[..info.buffer_size()], &img.px[..]);

        let gray = Rgba::new(4, 4, (0..16).flat_map(|i| [i * 10, i * 10, i * 10, 255]).collect()).unwrap();
        let (info, data) = png_decode(&encode_png(&gray, 0).unwrap());
        assert_eq!(info.color_type, png::ColorType::Grayscale);
        assert_eq!(data[15], 150);

        let opaque = transform(card(64, 32), &Ops { crop: Some([0, 0, 40, 20]), ..Ops::default() }).unwrap();
        let (info, _) = png_decode(&encode_png(&opaque, 0).unwrap());
        assert_eq!(info.color_type, png::ColorType::Rgb, "no alpha channel when nothing is transparent");
    }

    #[test]
    fn png_colour_reduction_shrinks_and_keeps_transparency() {
        // Photo-like: the test card with sensor-style noise, which lossless PNG compresses poorly.
        let mut img = card(300, 200);
        let mut seed = 12345u32;
        for (i, v) in img.px.iter_mut().enumerate() {
            if i % 4 == 3 { continue; }
            seed = seed.wrapping_mul(1_103_515_245).wrapping_add(12345);
            *v = v.saturating_add(((seed >> 16) % 24) as u8);
        }
        let full = encode_png(&img, 0).unwrap();
        let small = encode_png(&img, 64).unwrap();
        assert!(small.len() < full.len() / 2, "{} vs {}", small.len(), full.len());
        let (info, data) = png_decode(&small);
        assert_eq!(info.color_type, png::ColorType::Rgba, "decoder expands palette + tRNS");
        let i = ((190 * 300 + 290) * 4) as usize;
        assert_eq!(data[i + 3], 0);
    }

    #[test]
    fn jpeg_quality_controls_size_and_flattens_alpha() {
        let img = card(320, 240);
        let hi = encode_jpeg(&img, 95, true, [255, 255, 255]).unwrap();
        let lo = encode_jpeg(&img, 40, true, [255, 255, 255]).unwrap();
        assert!(hi.starts_with(&[0xFF, 0xD8]) && lo.ends_with(&[0xFF, 0xD9]));
        assert!(lo.len() < hi.len());
        let (_, m) = scan_meta(&hi);
        assert!(!m.exif && !m.gps, "re-encoded files carry no metadata");
    }

    #[test]
    fn webp_and_ico() {
        let img = card(50, 30);
        let w = encode_webp_lossless(&img).unwrap();
        assert!(&w[..4] == b"RIFF" && &w[8..12] == b"WEBP");
        let ico = encode_ico(&img, &[16, 32, 256]).unwrap();
        assert_eq!(&ico[..6], &[0, 0, 1, 0, 3, 0]);
        assert_eq!(ico[6], 16);
        assert_eq!(ico[6 + 32], 0, "256 is written as 0");
        let first = u32::from_le_bytes(ico[18..22].try_into().unwrap()) as usize;
        assert_eq!(first, 6 + 16 * 3);
        assert!(ico[first..].starts_with(b"\x89PNG"));
        let (info, _) = png_decode(&ico[first..]);
        assert_eq!((info.width, info.height), (16, 16));
    }

    #[test]
    fn finds_location_and_camera_in_exif() {
        // A minimal JPEG with an EXIF block: Make "Phone", Model "Phone X1", a GPS pointer.
        let mut t = b"MM\0\x2a\0\0\0\x08".to_vec();
        t.extend_from_slice(&3u16.to_be_bytes());
        let ent = |tag: u16, ty: u16, count: u32, val: [u8; 4]| {
            let mut e = tag.to_be_bytes().to_vec();
            e.extend_from_slice(&ty.to_be_bytes());
            e.extend_from_slice(&count.to_be_bytes());
            e.extend_from_slice(&val);
            e
        };
        let strings_at = 8 + 2 + 3 * 12 + 4;
        t.extend(ent(0x010F, 2, 6, (strings_at as u32).to_be_bytes()));
        t.extend(ent(0x0110, 2, 9, (strings_at as u32 + 6).to_be_bytes()));
        t.extend(ent(0x8825, 4, 1, 0u32.to_be_bytes()));
        t.extend_from_slice(&[0; 4]);
        t.extend_from_slice(b"Phone\0Phone X1\0");
        let mut app1 = b"Exif\0\0".to_vec();
        app1.extend(t);
        let mut jpg = vec![0xFF, 0xD8, 0xFF, 0xE1];
        jpg.extend_from_slice(&((app1.len() + 2) as u16).to_be_bytes());
        jpg.extend(app1);
        jpg.extend_from_slice(&[0xFF, 0xD9]);
        let v = meta_json(&jpg);
        assert_eq!(v["format"], "JPEG");
        assert_eq!(v["gps"], true);
        assert_eq!(v["camera"], "Phone X1");
        assert_eq!(v["found"][0], "location (GPS)", "a GPS pointer with no readable block still counts");
        assert_eq!(meta_json(b"not an image")["format"], "");
    }

    #[test]
    fn whole_pipeline() {
        let img = card(200, 100);
        let ops: Ops = serde_json::from_str(r#"{"rotate":90,"width":50,"format":"png"}"#).unwrap();
        let out = process_rgba(img.px.clone(), 200, 100, &ops).unwrap();
        let (info, _) = png_decode(&out);
        assert_eq!((info.width, info.height), (50, 100));
        assert!(process_rgba(vec![0; 10], 200, 100, &ops).is_err());
        let bad: Ops = serde_json::from_str(r#"{"rotate":45}"#).unwrap();
        assert!(process_rgba(img.px, 200, 100, &bad).is_err());
    }

    fn jpeg_with_exif(orientation: u16, trailer: bool) -> Vec<u8> {
        // A real 8x8 JPEG, with an EXIF block (GPS pointer, camera, orientation), a comment,
        // an XMP block and, optionally, a phone-style preview appended after the image.
        let img = Rgba::new(8, 8, (0..64).flat_map(|i| [i as u8 * 4, 100, 200, 255]).collect()).unwrap();
        let plain = encode_jpeg(&img, 90, false, [255, 255, 255]).unwrap();
        let mut t = b"MM\0\x2a\0\0\0\x08".to_vec();
        t.extend_from_slice(&3u16.to_be_bytes());
        let ent = |tag: u16, ty: u16, count: u32, val: [u8; 4]| [tag.to_be_bytes().to_vec(), ty.to_be_bytes().to_vec(), count.to_be_bytes().to_vec(), val.to_vec()].concat();
        let strings_at = 8 + 2 + 3 * 12 + 4;
        t.extend(ent(0x010F, 2, 6, (strings_at as u32).to_be_bytes()));
        t.extend(ent(0x0112, 3, 1, [(orientation >> 8) as u8, orientation as u8, 0, 0]));
        t.extend(ent(0x8825, 4, 1, 0u32.to_be_bytes()));
        t.extend_from_slice(&[0; 4]);
        t.extend_from_slice(b"Phone\0");
        let seg = |m: u8, body: &[u8]| { let mut v = vec![0xFF, m]; v.extend_from_slice(&((body.len() + 2) as u16).to_be_bytes()); v.extend_from_slice(body); v };
        let mut out = vec![0xFF, 0xD8];
        out.extend(seg(0xE1, &[b"Exif\0\0".as_slice(), &t].concat()));
        out.extend(seg(0xE1, b"http://ns.adobe.com/xap/1.0/\0<x:xmpmeta><exif:GPSLatitude>43,39N</exif:GPSLatitude></x:xmpmeta>"));
        out.extend(seg(0xE2, b"ICC_PROFILE\0\x01\x01fake-profile"));
        out.extend(seg(0xFE, b"taken at home"));
        out.extend_from_slice(&plain[2..]);
        if trailer {
            out.extend_from_slice(&[0xFF, 0xD8, 0xFF, 0xE1, 0, 8, b'G', b'P', b'S', b'!', 0, 0, 0xFF, 0xD9]);
        }
        out
    }

    #[test]
    fn strip_removes_jpeg_metadata_and_keeps_the_picture() {
        let src = jpeg_with_exif(6, true);
        let (_, before) = scan_meta(&src);
        assert!(before.gps && before.xmp && before.comments && before.orientation == 6);
        let out = strip_meta(&src).unwrap();
        let (fmt, after) = scan_meta(&out);
        assert_eq!(fmt, "JPEG");
        assert!(!after.gps && !after.xmp && !after.comments && after.camera.is_empty(), "{:?}", meta_json(&out));
        assert_eq!(after.orientation, 6, "orientation kept so the photo stays upright");
        assert!(after.icc, "colour profile kept");
        assert!(out.ends_with(&[0xFF, 0xD9]) && !out.windows(4).any(|w| w == b"GPS!"), "appended preview dropped");
        // The scan data is byte-identical: the picture is not re-encoded.
        let scan = |b: &[u8]| { let i = b.windows(2).position(|w| w == [0xFF, 0xDA]).unwrap(); b[i..].to_vec() };
        assert_eq!(scan(&out), scan(&src[..src.len() - 14]));
        // An upright photo gets no EXIF at all.
        let (_, up) = scan_meta(&strip_meta(&jpeg_with_exif(1, false)).unwrap());
        assert!(!up.exif);
        // The orientation-only block left on a turned photo is not reported as data.
        assert_eq!(meta_json(&out)["found"].as_array().unwrap().len(), 0);
    }

    #[test]
    fn strip_png_and_webp() {
        let img = card(20, 10);
        let png = encode_png(&img, 0).unwrap();
        // Insert a tEXt and an eXIf chunk after IHDR.
        let chunk = |k: &[u8], d: &[u8]| { let mut c = (d.len() as u32).to_be_bytes().to_vec(); c.extend_from_slice(k); c.extend_from_slice(d); c.extend_from_slice(&[0; 4]); c };
        let mut src = png[..33].to_vec();
        src.extend(chunk(b"tEXt", b"Comment\0secret"));
        src.extend(chunk(b"eXIf", b"MM\0\x2a\0\0\0\x08\0\0"));
        src.extend_from_slice(&png[33..]);
        let out = strip_meta(&src).unwrap();
        assert_eq!(out, png, "back to exactly the clean PNG");

        let web = encode_webp_lossless(&img).unwrap();
        let mut body = b"WEBP".to_vec();
        body.extend_from_slice(b"VP8X\x0a\0\0\0\x08\0\0\0\x13\0\0\x09\0\0");
        body.extend_from_slice(&web[12..]);
        body.extend_from_slice(b"EXIF\x04\0\0\0abcd");
        let mut src = b"RIFF".to_vec();
        src.extend_from_slice(&(body.len() as u32).to_le_bytes());
        src.extend(body);
        assert!(scan_meta(&src).1.exif);
        let out = strip_meta(&src).unwrap();
        assert!(!scan_meta(&out).1.exif);
        assert_eq!(u32::from_le_bytes(out[4..8].try_into().unwrap()) as usize, out.len() - 8);
        assert_eq!(out[20] & 0x08, 0, "EXIF flag cleared");
        assert!(strip_meta(b"GIF89a....").is_err());
    }

    #[test]
    fn reads_gps_coordinates() {
        // II (little-endian) TIFF: IFD0 with a GPS pointer; GPS IFD with 43°39'11.52"N 79°22'59.52"W.
        let mut t = b"II\x2a\0\x08\0\0\0".to_vec();
        let ent = |tag: u16, ty: u16, count: u32, val: [u8; 4]| [tag.to_le_bytes().to_vec(), ty.to_le_bytes().to_vec(), count.to_le_bytes().to_vec(), val.to_vec()].concat();
        t.extend_from_slice(&1u16.to_le_bytes());
        let gps_at = 8 + 2 + 12 + 4;
        t.extend(ent(0x8825, 4, 1, (gps_at as u32).to_le_bytes()));
        t.extend_from_slice(&[0; 4]);
        let rats_at = gps_at + 2 + 4 * 12 + 4;
        t.extend_from_slice(&4u16.to_le_bytes());
        t.extend(ent(1, 2, 2, [b'N', 0, 0, 0]));
        t.extend(ent(2, 5, 3, (rats_at as u32).to_le_bytes()));
        t.extend(ent(3, 2, 2, [b'W', 0, 0, 0]));
        t.extend(ent(4, 5, 3, (rats_at as u32 + 24).to_le_bytes()));
        t.extend_from_slice(&[0; 4]);
        for (a, b) in [(43u32, 1u32), (39, 1), (1152, 100), (79, 1), (22, 1), (5952, 100)] {
            t.extend_from_slice(&a.to_le_bytes());
            t.extend_from_slice(&b.to_le_bytes());
        }
        let mut m = Meta::default();
        exif_summary(&t, &mut m);
        let (la, lo) = m.coords.unwrap();
        assert!((la - 43.6532).abs() < 1e-4 && (lo + 79.3832).abs() < 1e-4, "{} {}", la, lo);
    }

    /// A signature photo: grey paper lit from the left (bright to dim), a soft shadow band,
    /// and dark blue strokes.
    fn signature_photo() -> Rgba {
        let (w, h) = (300u32, 120u32);
        let mut px = vec![];
        for y in 0..h {
            for x in 0..w {
                let paper = 235.0 - x as f32 * 0.25 - if (60..80).contains(&y) { 25.0 } else { 0.0 };
                let stroke = (y as i32 - 60 - ((x as f32 / 12.0).sin() * 20.0) as i32).abs() < 3 && (40..260).contains(&x);
                let (r, g, b) = if stroke { (30.0, 40.0, 110.0) } else { (paper, paper - 3.0, paper - 8.0) };
                px.extend_from_slice(&[r as u8, g as u8, b as u8, 255]);
            }
        }
        Rgba::new(w, h, px).unwrap()
    }

    #[test]
    fn paper_mode_keeps_ink_and_drops_shadows() {
        let img = signature_photo();
        let out = remove_background(&img, &BgOpts { mode: "paper".into(), tolerance: 50.0, ..BgOpts::default() }).unwrap();
        let a = |x: u32, y: u32| out.px[((y * 300 + x) * 4 + 3) as usize];
        assert_eq!(a(5, 5), 0, "bright paper");
        assert_eq!(a(290, 110), 0, "dim paper on the right");
        assert_eq!(a(150, 10), 0);
        // Find a stroke pixel and check it is opaque and blue.
        let i = (0..out.px.len() / 4).find(|&i| img.px[i * 4] == 30).unwrap();
        assert!(out.px[i * 4 + 3] > 240, "ink stays solid");
        assert!(out.px[i * 4 + 2] > out.px[i * 4], "still blue");
        // The shadow band without ink is gone.
        assert!(a(5, 70) < 20, "shadow treated as paper: {}", a(5, 70));
        // Recolour to black.
        let black = remove_background(&img, &BgOpts { mode: "paper".into(), tolerance: 50.0, ink: "#000000".into(), ..BgOpts::default() }).unwrap();
        assert_eq!(&black.px[i * 4..i * 4 + 3], &[0, 0, 0]);
    }

    #[test]
    fn plain_mode_keys_out_the_edge_colour() {
        // A red ring on light grey, with a grey hole inside the ring.
        let (w, h) = (100u32, 100u32);
        let mut px = vec![];
        for y in 0..h {
            for x in 0..w {
                let d = (((x as f32 - 50.0).powi(2) + (y as f32 - 50.0).powi(2)).sqrt()) as i32;
                let ring = (20..35).contains(&d);
                px.extend_from_slice(&if ring { [200, 30, 40, 255] } else { [238, 238, 236, 255] });
            }
        }
        let img = Rgba::new(w, h, px).unwrap();
        let out = remove_background(&img, &BgOpts::default()).unwrap();
        let a = |x: u32, y: u32| out.px[((y * w + x) * 4 + 3) as usize];
        assert_eq!(a(2, 2), 0);
        assert_eq!(a(50, 22), 255, "ring kept");
        assert_eq!(a(50, 50), 255, "hole kept: not connected to the edge");
        let all = remove_background(&img, &BgOpts { everywhere: true, ..BgOpts::default() }).unwrap();
        assert_eq!(all.px[((50 * w + 50) * 4 + 3) as usize], 0, "hole removed when asked");
        assert!(remove_background(&img, &BgOpts { mode: "magic".into(), ..BgOpts::default() }).is_err());
        assert_eq!(edge_color(&img), [238, 238, 236]);
    }

    #[test]
    fn jpeg_records_dpi() {
        let img = Rgba::new(8, 8, vec![200; 8 * 8 * 4]).unwrap();
        let ops = Ops { dpi: 300, ..Default::default() };
        let b = encode(&img, &ops).unwrap();
        let at = (0..b.len() - 5).find(|&i| &b[i..i + 5] == b"JFIF\0").expect("JFIF header");
        assert_eq!(b[at + 7], 1);
        assert_eq!(u16::from_be_bytes([b[at + 8], b[at + 9]]), 300);
        assert_eq!(u16::from_be_bytes([b[at + 10], b[at + 11]]), 300);
        // No header: one is added after the start marker.
        let bare = vec![0xFF, 0xD8, 0xFF, 0xDB, 0, 2, 0xFF, 0xD9];
        let fixed = set_jpeg_dpi(bare, 300);
        assert_eq!(&fixed[6..11], b"JFIF\0");
        assert_eq!(u16::from_be_bytes([fixed[14], fixed[15]]), 300);
    }

}
