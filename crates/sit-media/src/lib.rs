//! Media engines: animated GIFs from video frames, and lossless MP3 cutting.
//!
//! GIF: the page draws video frames to a canvas and hands their pixels here one at a time. Each
//! frame gets its own palette (NeuQuant), which keeps colour gradients far better than one palette
//! for the whole clip.
//!
//! MP3: an MP3 file is a run of independent frames, each with a 4-byte header giving its length
//! and how many samples it holds. Cutting between frames needs no decoding or re-encoding, so the
//! cut keeps the original quality exactly. Tags (ID3v2 at the start, ID3v1 at the end) can be kept.

use color_quant::NeuQuant;
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

// ---------- GIF ----------

#[wasm_bindgen]
pub struct GifMaker {
    enc: gif::Encoder<Vec<u8>>,
    w: u16,
    h: u16,
    delay: u16,
    colors: usize,
    frames: u32,
}

#[wasm_bindgen]
impl GifMaker {
    /// A looping GIF of `width × height`, each frame shown for `delay_cs` hundredths of a second,
    /// with up to `colors` colours per frame (2–256).
    #[wasm_bindgen(constructor)]
    pub fn new(width: u16, height: u16, delay_cs: u16, colors: u16) -> Result<GifMaker, JsError> {
        if width == 0 || height == 0 {
            return Err(JsError::new("The GIF needs a size."));
        }
        let mut enc = gif::Encoder::new(Vec::new(), width, height, &[]).map_err(|e| JsError::new(&e.to_string()))?;
        enc.set_repeat(gif::Repeat::Infinite).map_err(|e| JsError::new(&e.to_string()))?;
        Ok(GifMaker { enc, w: width, h: height, delay: delay_cs.max(2), colors: colors.clamp(2, 256) as usize, frames: 0 })
    }

    /// Add one frame of RGBA pixels (width × height × 4 bytes).
    pub fn add(&mut self, rgba: &[u8]) -> Result<(), JsError> {
        let (w, h) = (self.w as usize, self.h as usize);
        if rgba.len() != w * h * 4 {
            return Err(JsError::new("The frame does not match the GIF's size."));
        }
        let (palette, indices) = quantize(rgba, self.colors);
        let mut frame = gif::Frame::from_indexed_pixels(self.w, self.h, indices, None);
        frame.palette = Some(palette);
        frame.delay = self.delay;
        self.enc.write_frame(&frame).map_err(|e| JsError::new(&e.to_string()))?;
        self.frames += 1;
        Ok(())
    }

    pub fn frames(&self) -> u32 {
        self.frames
    }

    /// The finished file.
    pub fn finish(self) -> Result<Vec<u8>, JsError> {
        self.enc.into_inner().map_err(|e| JsError::new(&e.to_string()))
    }
}

/// A palette (RGB triples) and one palette index per pixel.
pub fn quantize(rgba: &[u8], colors: usize) -> (Vec<u8>, Vec<u8>) {
    // Sample every 10th pixel when learning the palette: quick, and visually the same.
    let nq = NeuQuant::new(10, colors, rgba);
    let map = nq.color_map_rgb();
    let indices = rgba.chunks_exact(4).map(|p| nq.index_of(p) as u8).collect();
    (map, indices)
}

// ---------- MP3 ----------

#[derive(Clone, Copy, Debug)]
pub struct Header {
    pub len: usize,
    pub samples: u32,
    pub rate: u32,
    pub bitrate: u32,
    pub channels: u8,
    pub mpeg: &'static str,
    pub layer: u8,
}

/// The MPEG audio frame header at the start of `b`, if there is a valid one.
pub fn header(b: &[u8]) -> Option<Header> {
    if b.len() < 4 || b[0] != 0xFF || b[1] & 0xE0 != 0xE0 {
        return None;
    }
    let ver = (b[1] >> 3) & 3; // 0: MPEG 2.5, 2: MPEG 2, 3: MPEG 1
    let layer_bits = (b[1] >> 1) & 3; // 1: III, 2: II, 3: I
    let br_i = (b[2] >> 4) as usize;
    let sr_i = ((b[2] >> 2) & 3) as usize;
    let pad = ((b[2] >> 1) & 1) as usize;
    if ver == 1 || layer_bits == 0 || br_i == 0 || br_i == 15 || sr_i == 3 {
        return None;
    }
    let layer = 4 - layer_bits;
    let v1 = ver == 3;
    const BR_V1: [[u32; 15]; 3] = [
        [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448],
        [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
        [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
    ];
    const BR_V2: [[u32; 15]; 2] = [
        [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256],
        [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
    ];
    let bitrate = if v1 { BR_V1[(layer - 1) as usize][br_i] } else { BR_V2[if layer == 1 { 0 } else { 1 }][br_i] } * 1000;
    let rate = [[11025, 12000, 8000], [0, 0, 0], [22050, 24000, 16000], [44100, 48000, 32000]][ver as usize][sr_i];
    let samples: u32 = match (layer, v1) {
        (1, _) => 384,
        (2, _) => 1152,
        (3, true) => 1152,
        _ => 576,
    };
    let len = if layer == 1 { (12 * bitrate / rate + pad as u32) * 4 } else { samples / 8 * bitrate / rate + pad as u32 } as usize;
    if len < 4 {
        return None;
    }
    let channels = if (b[3] >> 6) == 3 { 1 } else { 2 };
    Some(Header { len, samples, rate, bitrate, channels, mpeg: ["2.5", "", "2", "1"][ver as usize], layer })
}

pub struct Mp3 {
    pub id3v2: usize,           // bytes of ID3v2 tag at the start
    pub id3v1: usize,           // bytes of ID3v1 tag at the end (0 or 128)
    pub frames: Vec<(usize, Header)>, // offset and header of every audio frame
    pub info_frame: Option<usize>, // index of a Xing/Info/VBRI frame (no audio), if any
}

fn syncsafe(b: &[u8]) -> usize {
    b.iter().fold(0usize, |n, &x| (n << 7) | (x as usize & 0x7F))
}

pub fn parse(b: &[u8]) -> Result<Mp3, String> {
    let mut at = 0;
    let mut id3v2 = 0;
    // One or more ID3v2 tags (some files carry two).
    while b.len() >= at + 10 && &b[at..at + 3] == b"ID3" {
        let size = syncsafe(&b[at + 6..at + 10]) + 10 + if b[at + 5] & 0x10 != 0 { 10 } else { 0 };
        at += size;
        id3v2 = at;
    }
    let id3v1 = if b.len() >= 128 && &b[b.len() - 128..b.len() - 125] == b"TAG" { 128 } else { 0 };
    let end = b.len() - id3v1;
    let mut frames: Vec<(usize, Header)> = vec![];
    let mut first: Option<Header> = None;
    while at + 4 <= end {
        match header(&b[at..end]) {
            // A frame counts when the next one follows right after it (or the file ends), and it
            // matches the first frame's rate: stray 0xFF bytes in tags or junk are skipped.
            Some(hd) if first.map_or(true, |f| f.rate == hd.rate && f.layer == hd.layer)
                && (at + hd.len >= end || header(&b[at + hd.len..end]).is_some_and(|n| n.rate == hd.rate)) =>
            {
                first.get_or_insert(hd);
                frames.push((at, hd));
                at += hd.len;
            }
            _ => at += 1,
        }
    }
    // Random bytes in other files (video, WAV, ZIP) can look like a pair of frame headers. A real
    // MP3 starts with its frames, right after any tags, and frames fill nearly all of it.
    let not_mp3 = "This does not look like an MP3 file: no MPEG audio frames were found.";
    if frames.len() < 2 {
        return Err(not_mp3.into());
    }
    let covered: usize = frames.iter().map(|(_, h)| h.len).sum();
    if frames[0].0 - id3v2 > 4096 || covered * 10 < (end - id3v2) * 9 {
        return Err(not_mp3.into());
    }
    // The first frame may be a Xing/Info or VBRI header: metadata, no audio.
    let (o, hd) = frames[0];
    let body = &b[o..(o + hd.len).min(end)];
    let info_frame = (body.windows(4).any(|w| w == b"Xing" || w == b"Info" || w == b"VBRI")).then_some(0);
    Ok(Mp3 { id3v2, id3v1, frames, info_frame })
}

fn audio_frames(m: &Mp3) -> &[(usize, Header)] {
    if m.info_frame.is_some() { &m.frames[1..] } else { &m.frames[..] }
}

pub fn info_str(b: &[u8]) -> Value {
    match parse(b) {
        Err(e) => json!({ "ok": false, "error": e }),
        Ok(m) => {
            let fr = audio_frames(&m);
            let h0 = fr[0].1;
            let samples: u64 = fr.iter().map(|(_, h)| h.samples as u64).sum();
            let duration = samples as f64 / h0.rate as f64;
            let vbr = fr.iter().any(|(_, h)| h.bitrate != h0.bitrate);
            let bytes: usize = fr.iter().map(|(_, h)| h.len).sum();
            json!({
                "ok": true,
                "duration": duration,
                "frames": fr.len(),
                "rate": h0.rate,
                "channels": h0.channels,
                "mpeg": h0.mpeg,
                "layer": h0.layer,
                "vbr": vbr,
                "bitrate": if vbr { (bytes as f64 * 8.0 / duration).round() as u32 } else { h0.bitrate },
                "frame_seconds": h0.samples as f64 / h0.rate as f64,
                "tags": m.id3v2 > 0 || m.id3v1 > 0,
            })
        }
    }
}

/// The part from `start` to `end` seconds, cut at frame boundaries. Tags are kept if asked.
pub fn cut_bytes(b: &[u8], start: f64, end: f64, keep_tags: bool) -> Result<Vec<u8>, String> {
    let m = parse(b)?;
    let fr = audio_frames(&m);
    let mut out = Vec::with_capacity(b.len());
    if keep_tags {
        out.extend_from_slice(&b[..m.id3v2]);
    }
    let mut t = 0.0;
    let mut kept = 0;
    for (o, h) in fr {
        let d = h.samples as f64 / h.rate as f64;
        // A frame is kept when its middle falls inside the selection.
        if t + d / 2.0 >= start && t + d / 2.0 < end {
            out.extend_from_slice(&b[*o..(*o + h.len).min(b.len())]);
            kept += 1;
        }
        t += d;
    }
    if kept == 0 {
        return Err("The selection is shorter than one MP3 frame.".into());
    }
    if keep_tags && m.id3v1 > 0 {
        out.extend_from_slice(&b[b.len() - 128..]);
    }
    Ok(out)
}

#[wasm_bindgen]
pub fn mp3_info(bytes: &[u8]) -> String {
    info_str(bytes).to_string()
}

#[wasm_bindgen]
pub fn mp3_cut(bytes: &[u8], start: f64, end: f64, keep_tags: bool) -> Result<Vec<u8>, JsError> {
    cut_bytes(bytes, start, end, keep_tags).map_err(|e| JsError::new(&e))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A valid MPEG-1 Layer III frame header: 128 kbit/s, 44.1 kHz, stereo. Frames are 417 or
    /// 418 bytes (with padding). The audio data is zeros, which is enough for frame parsing.
    fn frame(pad: bool) -> Vec<u8> {
        let mut f = vec![0xFF, 0xFB, 0x90 | if pad { 0x02 } else { 0 }, 0x00];
        let len = 1152 / 8 * 128_000 / 44_100 + pad as usize;
        f.resize(len, 0);
        f
    }
    fn mp3(n: usize, tags: bool) -> Vec<u8> {
        let mut b = vec![];
        if tags {
            b.extend_from_slice(b"ID3\x04\x00\x00\x00\x00\x00\x0A");
            b.extend_from_slice(&[0u8; 10]);
        }
        for i in 0..n {
            b.extend(frame(i % 3 == 1));
        }
        if tags {
            let mut t = b"TAG".to_vec();
            t.resize(128, b' ');
            b.extend(t);
        }
        b
    }

    #[test]
    fn header_values() {
        let h = header(&frame(false)).unwrap();
        assert_eq!((h.len, h.samples, h.rate, h.bitrate, h.channels, h.layer), (417, 1152, 44100, 128000, 2, 3));
        assert_eq!(header(&frame(true)).unwrap().len, 418);
        assert!(header(&[0xFF, 0xFB, 0xF0, 0]).is_none()); // bitrate index 15
        assert!(header(b"ID3\x04").is_none());
    }

    #[test]
    fn info_and_duration() {
        let r = info_str(&mp3(100, true));
        assert_eq!(r["ok"], true, "{r}");
        assert_eq!(r["frames"], 100);
        let d = r["duration"].as_f64().unwrap();
        assert!((d - 100.0 * 1152.0 / 44100.0).abs() < 1e-9, "{d}");
        assert_eq!(r["tags"], true);
        assert_eq!(r["vbr"], false);
    }

    #[test]
    fn cut_is_lossless_and_frame_aligned() {
        let b = mp3(100, true);
        let fd = 1152.0 / 44100.0;
        let out = cut_bytes(&b, 10.0 * fd, 20.0 * fd, false).unwrap();
        let m = parse(&out).unwrap();
        assert_eq!(m.frames.len(), 10);
        assert_eq!(m.id3v2, 0);
        // The kept frames are byte-for-byte the originals 10..20.
        let orig = parse(&b).unwrap();
        let want: Vec<u8> = orig.frames[10..20].iter().flat_map(|(o, h)| b[*o..o + h.len].to_vec()).collect();
        assert_eq!(out, want);
        let tagged = cut_bytes(&b, 0.0, 5.0 * fd, true).unwrap();
        assert!(tagged.starts_with(b"ID3") && &tagged[tagged.len() - 128..tagged.len() - 125] == b"TAG");
    }

    #[test]
    fn info_frame_is_not_audio() {
        let mut b = frame(false);
        b[36..40].copy_from_slice(b"Xing");
        for i in 0..20 {
            b.extend(frame(i % 2 == 0));
        }
        let r = info_str(&b);
        assert_eq!(r["frames"], 20);
        let out = cut_bytes(&b, 0.0, 100.0, false).unwrap();
        assert!(!out.windows(4).any(|w| w == b"Xing"));
    }

    #[test]
    fn junk_is_skipped_and_non_mp3_refused() {
        let mut b = vec![0xFF, 0x00, 0x12, 0xFF, 0xFB];
        b.extend(mp3(30, false));
        assert_eq!(info_str(&b)["frames"], 30);
        assert_eq!(info_str(b"RIFF....WAVEfmt ")["ok"], false);
        // Two chained frame headers buried in other data do not make an MP3.
        let mut fake = vec![7u8; 50_000];
        let two: Vec<u8> = [frame(false), frame(false)].concat();
        fake.splice(20_000..20_000, two.iter().copied());
        assert_eq!(info_str(&fake)["ok"], false);
        let mut late = vec![7u8; 10_000];
        late.extend(mp3(30, false));
        assert_eq!(info_str(&late)["ok"], false, "frames must start near the beginning");
        assert!(cut_bytes(&mp3(30, false), 5.0, 5.001, false).is_err());
    }

    #[test]
    fn gif_frames() {
        let mut g = GifMaker::new(4, 2, 10, 16).unwrap();
        let red: Vec<u8> = [255, 0, 0, 255].repeat(8);
        let blue: Vec<u8> = [0, 0, 255, 255].repeat(8);
        g.add(&red).unwrap();
        g.add(&blue).unwrap();
        assert_eq!(g.frames(), 2);
        let b = g.finish().unwrap();
        assert!(b.starts_with(b"GIF89a"));
        assert!(b.windows(11).any(|w| w == b"NETSCAPE2.0"), "loops");
        assert_eq!(*b.last().unwrap(), 0x3B);
    }
}
