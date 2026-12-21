//! Markdown to HTML for the Markdown editor: GitHub-flavoured (tables, task lists,
//! strikethrough, footnotes, bare-URL links, alerts) via pulldown-cmark, made safe to show.
//!
//! Safety: raw HTML in the Markdown is shown as text, except a short list of harmless tags
//! written without attributes (<br>, <kbd>, <details>, <sub>…). Link and image addresses are
//! limited to http(s), mailto, tel, relative paths and in-page #anchors (raster data: images for
//! pictures); anything else, such as javascript:, becomes "#". Links get rel="noopener noreferrer".
//! In preview mode, pictures from other sites are shown as a placeholder instead of being loaded.

use pulldown_cmark::{html, CowStr, Event, HeadingLevel, LinkType, Options, Parser, Tag, TagEnd};
use serde_json::{json, Value};
use std::collections::HashMap;
use wasm_bindgen::prelude::*;

const SAFE_TAGS: [&str; 19] = ["br", "hr", "kbd", "sub", "sup", "b", "i", "u", "em", "strong", "s", "del", "ins", "mark", "small", "details", "summary", "code", "abbr"];

fn esc(s: &str) -> String {
    let mut o = String::with_capacity(s.len());
    for c in s.chars() {
        match c {
            '&' => o.push_str("&amp;"),
            '<' => o.push_str("&lt;"),
            '>' => o.push_str("&gt;"),
            '"' => o.push_str("&quot;"),
            '\'' => o.push_str("&#39;"),
            _ => o.push(c),
        }
    }
    o
}

/// A raw HTML fragment with every tag that is not a bare safe tag shown as text.
fn sanitize_fragment(s: &str, escaped: &mut usize) -> String {
    let mut out = String::new();
    let mut rest = s;
    while let Some(i) = rest.find('<') {
        out.push_str(&esc(&rest[..i]));
        let after = &rest[i..];
        let end = after.find('>');
        let ok = end.and_then(|e| {
            let inner = after[1..e].trim();
            let (close, name) = match inner.strip_prefix('/') {
                Some(n) => (true, n.trim()),
                None => (false, inner.trim_end_matches('/').trim()),
            };
            let lname = name.to_ascii_lowercase();
            if SAFE_TAGS.contains(&lname.as_str()) && name.chars().all(|c| c.is_ascii_alphanumeric()) {
                Some((e, if close { format!("</{}>", lname) } else { format!("<{}>", lname) }))
            } else {
                None
            }
        });
        match ok {
            Some((e, tag)) => {
                out.push_str(&tag);
                rest = &after[e + 1..];
            }
            None => {
                if after.len() > 1 && (after[1..].starts_with(|c: char| c.is_ascii_alphabetic() || c == '/' || c == '!' || c == '?')) {
                    *escaped += 1;
                }
                out.push_str("&lt;");
                rest = &after[1..];
            }
        }
    }
    out.push_str(&esc(rest));
    out
}

fn scheme_of(url: &str) -> Option<String> {
    let u: String = url.chars().filter(|c| !c.is_whitespace() && !c.is_control()).collect();
    let colon = u.find(':')?;
    let slash = u.find(|c| c == '/' || c == '?' || c == '#').unwrap_or(usize::MAX);
    if colon < slash {
        Some(u[..colon].to_ascii_lowercase())
    } else {
        None
    }
}

/// A link address that is safe to keep, or "#".
pub fn safe_href(url: &str) -> String {
    match scheme_of(url).as_deref() {
        None | Some("http") | Some("https") | Some("mailto") | Some("tel") => url.to_string(),
        _ => "#".to_string(),
    }
}

fn safe_data_image(url: &str) -> bool {
    let l = url.trim().to_ascii_lowercase();
    ["data:image/png", "data:image/jpeg", "data:image/jpg", "data:image/gif", "data:image/webp", "data:image/avif"].iter().any(|p| l.starts_with(p))
}

/// GitHub-style heading anchor: lower case, spaces to hyphens, punctuation dropped.
pub fn slug(text: &str) -> String {
    let mut s = String::new();
    for c in text.trim().chars() {
        if c.is_alphanumeric() || c == '_' || c == '-' {
            s.extend(c.to_lowercase());
        } else if c == ' ' {
            s.push('-');
        }
    }
    if s.is_empty() {
        "section".into()
    } else {
        s
    }
}

/// Bare URLs in text (https://…, http://…, www.…) as links; trailing punctuation stays outside.
fn autolink(text: &str) -> Option<Vec<(bool, String)>> {
    let mut parts = vec![];
    let mut rest = text;
    let mut found = false;
    loop {
        let cands = ["https://", "http://", "www."];
        let pos = cands.iter().filter_map(|c| rest.find(c)).filter(|&i| i == 0 || !rest[..i].ends_with(|c: char| c.is_alphanumeric() || c == '@' || c == '/')).min();
        let Some(i) = pos else { break };
        let tail = &rest[i..];
        let mut end = tail.find(|c: char| c.is_whitespace() || c == '<').unwrap_or(tail.len());
        // Trim trailing punctuation, keeping a ) that closes a ( inside the URL.
        loop {
            let u = &tail[..end];
            let last = u.chars().last();
            match last {
                Some('.') | Some(',') | Some(';') | Some(':') | Some('!') | Some('?') | Some('\'') | Some('"') | Some('*') | Some('_') | Some('~') => end -= 1,
                Some(')') if u.matches('(').count() < u.matches(')').count() => end -= 1,
                _ => break,
            }
        }
        let url = &tail[..end];
        if url.len() <= "https://".len() || !url.contains('.') {
            parts.push((false, rest[..i + 1].to_string()));
            rest = &rest[i + 1..];
            continue;
        }
        parts.push((false, rest[..i].to_string()));
        parts.push((true, url.to_string()));
        found = true;
        rest = &tail[end..];
    }
    if !found {
        return None;
    }
    parts.push((false, rest.to_string()));
    Some(parts)
}

pub struct Rendered {
    pub html: String,
    pub words: usize,
    pub chars: usize,
    pub headings: Vec<(u8, String, String)>,
    pub links: usize,
    pub images: usize,
    pub escaped: usize,
    pub tasks: (usize, usize),
}

fn level_num(l: HeadingLevel) -> u8 {
    match l {
        HeadingLevel::H1 => 1,
        HeadingLevel::H2 => 2,
        HeadingLevel::H3 => 3,
        HeadingLevel::H4 => 4,
        HeadingLevel::H5 => 5,
        HeadingLevel::H6 => 6,
    }
}

/// `preview`: pictures from other sites become a labelled placeholder (the page cannot load them).
pub fn render(md: &str, preview: bool) -> Rendered {
    let opts = Options::ENABLE_TABLES | Options::ENABLE_FOOTNOTES | Options::ENABLE_STRIKETHROUGH | Options::ENABLE_TASKLISTS | Options::ENABLE_GFM;
    // The parser splits text at characters that might start emphasis; join it back up so bare
    // URLs such as https://example.com/a_(b) are seen whole.
    let mut events: Vec<Event> = vec![];
    for e in Parser::new_ext(md, opts) {
        if let (Event::Text(t), Some(Event::Text(prev))) = (&e, events.last_mut()) {
            let joined = format!("{}{}", prev, t);
            *prev = CowStr::from(joined);
            continue;
        }
        events.push(e);
    }
    let mut out: Vec<Event> = Vec::with_capacity(events.len());
    let mut r = Rendered { html: String::new(), words: 0, chars: 0, headings: vec![], links: 0, images: 0, escaped: 0, tasks: (0, 0) };
    let mut used: HashMap<String, usize> = HashMap::new();
    let mut in_link = 0;
    let mut in_code = 0;
    let mut i = 0;
    let count = |t: &str, r: &mut Rendered| {
        r.words += t.split_whitespace().filter(|w| w.chars().any(|c| c.is_alphanumeric())).count();
        r.chars += t.chars().count();
    };
    while i < events.len() {
        let ev = events[i].clone();
        match ev {
            Event::Start(Tag::Heading { level, classes, attrs, .. }) => {
                // Text of the heading, for its anchor.
                let mut text = String::new();
                let mut j = i + 1;
                while j < events.len() {
                    match &events[j] {
                        Event::End(TagEnd::Heading(_)) => break,
                        Event::Text(t) | Event::Code(t) => text.push_str(t),
                        _ => {}
                    }
                    j += 1;
                }
                let base = slug(&text);
                let n = used.entry(base.clone()).or_insert(0);
                let id = if *n == 0 { base.clone() } else { format!("{}-{}", base, n) };
                *n += 1;
                r.headings.push((level_num(level), text.trim().to_string(), id.clone()));
                out.push(Event::Start(Tag::Heading { level, id: Some(CowStr::from(id)), classes, attrs }));
            }
            Event::Start(Tag::CodeBlock(k)) => {
                in_code += 1;
                out.push(Event::Start(Tag::CodeBlock(k)));
            }
            Event::End(TagEnd::CodeBlock) => {
                in_code -= 1;
                out.push(Event::End(TagEnd::CodeBlock));
            }
            Event::Start(Tag::Link { link_type, dest_url, title, .. }) => {
                in_link += 1;
                r.links += 1;
                let href = if link_type == LinkType::Email { format!("mailto:{}", dest_url) } else { safe_href(&dest_url) };
                let mut a = format!("<a href=\"{}\" rel=\"noopener noreferrer\"", esc(&href));
                if !title.is_empty() {
                    a.push_str(&format!(" title=\"{}\"", esc(&title)));
                }
                a.push('>');
                out.push(Event::InlineHtml(CowStr::from(a)));
            }
            Event::End(TagEnd::Link) => {
                in_link -= 1;
                out.push(Event::InlineHtml(CowStr::from("</a>")));
            }
            Event::Start(Tag::Image { dest_url, title, .. }) => {
                r.images += 1;
                let mut alt = String::new();
                let mut j = i + 1;
                let mut depth = 0;
                while j < events.len() {
                    match &events[j] {
                        Event::Start(Tag::Image { .. }) => depth += 1,
                        Event::End(TagEnd::Image) => {
                            if depth == 0 {
                                break;
                            }
                            depth -= 1;
                        }
                        Event::Text(t) | Event::Code(t) => alt.push_str(t),
                        _ => {}
                    }
                    j += 1;
                }
                let url = dest_url.to_string();
                let data_ok = safe_data_image(&url);
                let html = if data_ok || (!preview && safe_href(&url) != "#" && !url.to_ascii_lowercase().starts_with("mailto:") && !url.to_ascii_lowercase().starts_with("tel:")) {
                    let mut s = format!("<img src=\"{}\" alt=\"{}\"", esc(&url), esc(&alt));
                    if !title.is_empty() {
                        s.push_str(&format!(" title=\"{}\"", esc(&title)));
                    }
                    s.push_str(" loading=\"lazy\">");
                    s
                } else {
                    format!("<span class=\"md-img\" title=\"{}\">Picture: {}</span>", esc(if safe_href(&url) == "#" { "" } else { &url }), esc(if alt.trim().is_empty() { "no description" } else { alt.trim() }))
                };
                out.push(Event::InlineHtml(CowStr::from(html)));
                i = j + 1;
                continue;
            }
            Event::Html(h) | Event::InlineHtml(h) => {
                let s = sanitize_fragment(&h, &mut r.escaped);
                out.push(Event::InlineHtml(CowStr::from(s)));
            }
            Event::Text(t) => {
                count(&t, &mut r);
                if in_link == 0 && in_code == 0 {
                    if let Some(parts) = autolink(&t) {
                        for (is_url, p) in parts {
                            if is_url {
                                r.links += 1;
                                let href = if p.starts_with("www.") { format!("https://{}", p) } else { p.clone() };
                                out.push(Event::InlineHtml(CowStr::from(format!("<a href=\"{}\" rel=\"noopener noreferrer\">{}</a>", esc(&safe_href(&href)), esc(&p)))));
                            } else if !p.is_empty() {
                                out.push(Event::Text(CowStr::from(p)));
                            }
                        }
                        i += 1;
                        continue;
                    }
                }
                out.push(Event::Text(t));
            }
            Event::Code(t) => {
                count(&t, &mut r);
                out.push(Event::Code(t));
            }
            Event::TaskListMarker(done) => {
                r.tasks.1 += 1;
                if done {
                    r.tasks.0 += 1;
                }
                out.push(Event::TaskListMarker(done));
            }
            e => out.push(e),
        }
        i += 1;
    }
    // Text inside HTML blocks is wrapped by the parser in Start/End(HtmlBlock); our sanitised
    // fragments are pushed as inline HTML, which html::push_html writes as is.
    html::push_html(&mut r.html, out.into_iter());
    if preview {
        // The tool frame allows no inline styles; table alignment becomes a class there.
        for (a, c) in [("left", "al-l"), ("center", "al-c"), ("right", "al-r")] {
            r.html = r.html.replace(&format!(" style=\"text-align: {}\"", a), &format!(" class=\"{}\"", c));
        }
    }
    r
}

const PAGE_CSS: &str = "body{max-width:46rem;margin:2rem auto;padding:0 1rem;font:16px/1.6 system-ui,-apple-system,'Segoe UI',sans-serif;color:#1b1f24}h1,h2,h3{line-height:1.25}a{color:#0b57d0}code,pre{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.92em}code{background:#f3f4f6;padding:.1em .3em;border-radius:4px}pre{background:#f3f4f6;padding:.8rem 1rem;overflow:auto;border-radius:8px}pre code{background:none;padding:0}blockquote{margin:0;padding-left:1rem;border-left:4px solid #d0d7de;color:#57606a}table{border-collapse:collapse}th,td{border:1px solid #d0d7de;padding:.35rem .6rem}img{max-width:100%}hr{border:0;border-top:1px solid #d0d7de}li input[type=checkbox]{margin-right:.4em}.footnote-definition{font-size:.9em}";

/// A complete HTML page around the converted Markdown, for saving.
pub fn standalone(body: &str, title: &str) -> String {
    format!(
        "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>{}</title>\n<style>{}</style>\n</head>\n<body>\n{}</body>\n</html>\n",
        esc(if title.trim().is_empty() { "Document" } else { title.trim() }),
        PAGE_CSS,
        body
    )
}

pub fn render_json(md: &str, preview: bool) -> Value {
    let r = render(md, preview);
    let title = r.headings.iter().find(|h| h.0 == 1).or(r.headings.first()).map(|h| h.1.clone()).unwrap_or_default();
    json!({
        "ok": true,
        "html": r.html,
        "words": r.words,
        "chars": r.chars,
        "minutes": ((r.words as f64) / 230.0).ceil() as u64,
        "headings": r.headings.iter().map(|h| json!({"level": h.0, "text": h.1, "id": h.2})).collect::<Vec<_>>(),
        "links": r.links,
        "images": r.images,
        "escaped": r.escaped,
        "tasks": [r.tasks.0, r.tasks.1],
        "title": title,
    })
}

/// Markdown to HTML. `preview` true for showing on this page (pictures from elsewhere become a
/// placeholder), false for the HTML people copy or save.
#[wasm_bindgen]
pub fn convert(md: &str, preview: bool) -> String {
    render_json(md, preview).to_string()
}

/// A complete .html page for saving.
#[wasm_bindgen]
pub fn page(md: &str) -> String {
    let r = render(md, false);
    let title = r.headings.iter().find(|h| h.0 == 1).or(r.headings.first()).map(|h| h.1.clone()).unwrap_or_default();
    standalone(&r.html, &title)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn h(md: &str) -> String {
        render(md, false).html
    }

    #[test]
    fn gfm_features() {
        let t = h("| a | b |\n|---|:-:|\n| 1 | 2 |\n");
        assert!(t.contains("<table>") && t.contains("<th>a</th>") && t.contains("<td style=\"text-align: center\">2</td>"), "{}", t);
        let t = h("- [x] done\n- [ ] todo\n");
        assert!(t.contains("checked=\"\"") && t.matches("type=\"checkbox\"").count() == 2, "{}", t);
        assert!(h("~~gone~~").contains("<del>gone</del>"));
        let t = h("Text[^1].\n\n[^1]: Note.\n");
        assert!(t.contains("footnote-reference") && t.contains("footnote-definition"), "{}", t);
        let t = h("> [!NOTE]\n> Read this.\n");
        assert!(t.contains("markdown-alert-note"), "{}", t);
    }

    #[test]
    fn preview_has_no_inline_styles() {
        let p = render("| a | b |\n|:--|--:|\n| 1 | 2 |\n", true).html;
        assert!(!p.contains("style=") && p.contains("class=\"al-l\"") && p.contains("class=\"al-r\""), "{}", p);
    }

    #[test]
    fn headings_get_unique_ids() {
        let r = render("# Hello, World!\n## Hello, World!\n### `code` here\n", false);
        assert!(r.html.contains("<h1 id=\"hello-world\">"), "{}", r.html);
        assert!(r.html.contains("<h2 id=\"hello-world-1\">"));
        assert!(r.html.contains("<h3 id=\"code-here\">"));
        assert_eq!(r.headings.len(), 3);
    }

    #[test]
    fn raw_html_is_shown_as_text() {
        let t = h("<script>alert(1)</script>\n\nHi <img src=x onerror=alert(1)> <b>bold</b> <br>\n\n<div onclick=\"x\">a</div>\n");
        assert!(!t.contains("<script") && !t.contains("<img") && !t.contains("<div"), "{}", t);
        assert!(t.contains("&lt;script&gt;alert(1)&lt;/script&gt;"), "{}", t);
        assert!(t.contains("<b>bold</b>") && t.contains("<br>"), "{}", t);
        let t = h("<b onclick=\"x\">a</b> <details><summary>More</summary>Hidden</details>");
        assert!(t.contains("&lt;b onclick=&quot;x&quot;&gt;") && t.contains("<details><summary>More</summary>"), "{}", t);
        assert_eq!(render("<iframe src=x></iframe> <svg onload=x>", false).escaped, 3);
    }

    #[test]
    fn link_and_image_addresses_are_checked() {
        let t = h("[a](javascript:alert(1)) [b](JaVaScRiPt:x) [c](https://example.com \"T\") [d](/docs) [e](#top) [f](data:text/html,x) [g](mailto:a@example.com)");
        assert_eq!(t.matches("href=\"#\"").count(), 3, "{}", t); // javascript: twice and data:
        assert!(t.contains("href=\"https://example.com\" rel=\"noopener noreferrer\" title=\"T\""));
        assert!(t.contains("href=\"/docs\"") && t.contains("href=\"#top\"") && t.contains("href=\"mailto:a@example.com\""));
        let p = render("![cat](https://example.com/c.png) ![dot](data:image/png;base64,AAAA) ![x](javascript:alert(1))", true).html;
        assert!(p.contains("Picture: cat") && p.contains("<img src=\"data:image/png;base64,AAAA\"") && !p.contains("javascript"), "{}", p);
        let e = h("![cat](https://example.com/c.png \"Cat\")");
        assert!(e.contains("<img src=\"https://example.com/c.png\" alt=\"cat\" title=\"Cat\" loading=\"lazy\">"), "{}", e);
    }

    #[test]
    fn bare_urls_become_links() {
        let t = h("See https://example.com/a_(b). And www.example.org, not code `https://x.y`.");
        assert!(t.contains("<a href=\"https://example.com/a_(b)\" rel=\"noopener noreferrer\">https://example.com/a_(b)</a>."), "{}", t);
        assert!(t.contains("<a href=\"https://www.example.org\" rel=\"noopener noreferrer\">www.example.org</a>,"), "{}", t);
        assert!(t.contains("<code>https://x.y</code>"));
        assert!(!h("[https://a.com](https://b.com)").contains("a.com</a></a>"));
    }

    #[test]
    fn counts_and_page() {
        let v = render_json("# Title\n\nOne two three.\n\n- [x] a\n- [ ] b\n", false);
        assert_eq!(v["words"], 6);
        assert_eq!(v["tasks"], json!([1, 2]));
        assert_eq!(v["title"], "Title");
        let p = page("# A <b> & \"c\"\n\nText");
        assert!(p.starts_with("<!doctype html>") && p.contains("<title>A  &amp; &quot;c&quot;</title>") || p.contains("<title>A &amp; &quot;c&quot;</title>"), "{}", p);
    }
}
