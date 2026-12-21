//! The main colours of a picture, for the image colour picker: median cut over a sample of its
//! pixels (up to about 60,000, evenly spread), each colour the average of its box, with the share
//! of the picture it covers. Transparent pixels are left out.

use crate::{hex, nearest_name, Rgb};
use serde_json::{json, Value};

const SAMPLE: usize = 60_000;

/// `rgba`: width × height pixels, 4 bytes each. `k`: how many colours (2 to 16).
pub fn palette_json(rgba: &[u8], w: u32, h: u32, k: u32) -> Value {
    let n = (w as usize).saturating_mul(h as usize);
    if n == 0 || rgba.len() < n * 4 {
        return json!({ "ok": false, "error": "No picture to read." });
    }
    let k = k.clamp(2, 16) as usize;
    let step = n.div_ceil(SAMPLE).max(1);
    let mut px: Vec<[u8; 3]> = Vec::with_capacity(n / step + 1);
    let mut i = 0;
    while i < n {
        let p = &rgba[i * 4..i * 4 + 4];
        if p[3] >= 128 {
            px.push([p[0], p[1], p[2]]);
        }
        i += step;
    }
    if px.is_empty() {
        return json!({ "ok": false, "error": "The picture is fully transparent." });
    }
    let total = px.len();
    // Boxes as ranges of `px`; split the one with the widest channel at its median.
    let mut boxes: Vec<(usize, usize)> = vec![(0, total)];
    while boxes.len() < k {
        let mut best: Option<(usize, usize, u8)> = None; // (box index, channel, range)
        for (bi, &(a, b)) in boxes.iter().enumerate() {
            if b - a < 2 {
                continue;
            }
            for ch in 0..3 {
                let (lo, hi) = px[a..b].iter().fold((255u8, 0u8), |(lo, hi), p| (lo.min(p[ch]), hi.max(p[ch])));
                let range = hi - lo;
                if range > 0 && best.map_or(true, |(_, _, r)| range > r) {
                    best = Some((bi, ch, range));
                }
            }
        }
        let Some((bi, ch, _)) = best else { break };
        let (a, b) = boxes[bi];
        px[a..b].sort_unstable_by_key(|p| p[ch]);
        // Split near the middle, but where the value changes, so one colour is never cut in two
        // and blended with its neighbour. The channel's range is not zero, so such a place exists.
        let half = a + (b - a) / 2;
        let mid = (a + 1..b)
            .filter(|&i| px[i - 1][ch] != px[i][ch])
            .min_by_key(|&i| i.abs_diff(half))
            .unwrap_or(half);
        boxes[bi] = (a, mid);
        boxes.push((mid, b));
    }
    let mut colours: Vec<(Rgb, usize)> = boxes
        .iter()
        .filter(|&&(a, b)| b > a)
        .map(|&(a, b)| {
            let (mut r, mut g, mut bl) = (0u64, 0u64, 0u64);
            for p in &px[a..b] {
                r += p[0] as u64;
                g += p[1] as u64;
                bl += p[2] as u64;
            }
            let c = (b - a) as u64;
            let avg = |v: u64| (v as f64 / c as f64) / 255.0;
            (Rgb { r: avg(r), g: avg(g), b: avg(bl), a: 1.0 }, b - a)
        })
        .collect();
    // Merge colours that come out the same.
    colours.sort_by_key(|c| std::cmp::Reverse(c.1));
    let mut merged: Vec<(String, Rgb, usize)> = Vec::new();
    for (c, count) in colours {
        let hx = hex(c);
        match merged.iter_mut().find(|m| m.0 == hx) {
            Some(m) => m.2 += count,
            None => merged.push((hx, c, count)),
        }
    }
    let list: Vec<Value> = merged
        .iter()
        .map(|(hx, c, count)| {
            let share = *count as f64 * 100.0 / total as f64;
            json!({ "hex": hx, "name": nearest_name(*c).0, "share": (share * 10.0).round() / 10.0 })
        })
        .collect();
    json!({ "ok": true, "colours": list, "sampled": total })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn picture(parts: &[([u8; 4], usize)]) -> (Vec<u8>, u32) {
        let mut v = Vec::new();
        for (c, n) in parts {
            for _ in 0..*n {
                v.extend_from_slice(c);
            }
        }
        let n = (v.len() / 4) as u32;
        (v, n)
    }

    #[test]
    fn finds_the_colours_and_their_shares() {
        let (px, n) = picture(&[([255, 0, 0, 255], 600), ([0, 0, 255, 255], 300), ([255, 255, 255, 255], 100)]);
        let r = palette_json(&px, n, 1, 3);
        let c = r["colours"].as_array().unwrap();
        assert_eq!(c.len(), 3);
        assert_eq!(c[0]["hex"], "#ff0000");
        assert_eq!(c[0]["share"], 60.0);
        assert_eq!(c[1]["hex"], "#0000ff");
        assert_eq!(c[2]["hex"], "#ffffff");
        assert_eq!(c[2]["name"], "white");
    }

    #[test]
    fn skips_transparency_and_merges_duplicates() {
        let (px, n) = picture(&[([10, 200, 10, 255], 50), ([0, 0, 0, 0], 950)]);
        let r = palette_json(&px, n, 1, 6);
        let c = r["colours"].as_array().unwrap();
        assert_eq!(c.len(), 1);
        assert_eq!(c[0]["share"], 100.0);
        assert_eq!(palette_json(&[0, 0, 0, 0], 1, 1, 4)["ok"], false);
        assert_eq!(palette_json(&[], 0, 0, 4)["ok"], false);
    }

    #[test]
    fn large_pictures_are_sampled() {
        let w = 2000u32;
        let h = 1500u32;
        let mut px = vec![0u8; (w * h * 4) as usize];
        for (i, p) in px.chunks_mut(4).enumerate() {
            let left = (i as u32 % w) < w / 2;
            p.copy_from_slice(if left { &[30, 60, 90, 255] } else { &[240, 220, 200, 255] });
        }
        let r = palette_json(&px, w, h, 4);
        assert!(r["sampled"].as_u64().unwrap() <= 60_001);
        let c = r["colours"].as_array().unwrap();
        assert_eq!(c.len(), 2);
        assert!((c[0]["share"].as_f64().unwrap() - 50.0).abs() < 1.0);
    }
}
