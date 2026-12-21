use super::*;

fn jm(s: &str) -> String {
    js::minify(s).unwrap_or_else(|e| panic!("minify failed: {}\n{}", e, s))
}
fn jf(s: &str) -> String {
    js::format(s, "  ", 0).unwrap_or_else(|e| panic!("format failed: {}\n{}", e, s))
}
fn cm(s: &str) -> String {
    css::minify(s).unwrap_or_else(|e| panic!("css minify failed: {}\n{}", e, s))
}
fn cf(s: &str) -> String {
    css::format(s, "  ", 0).unwrap_or_else(|e| panic!("css format failed: {}\n{}", e, s))
}
const HO: html::Opts = html::Opts { remove_comments: true, inline_code: true };
fn hm(s: &str) -> String {
    html::minify(s, &HO).unwrap_or_else(|e| panic!("html minify failed: {}\n{}", e, s))
}
fn hf(s: &str) -> String {
    html::format(s, "  ", &HO).unwrap_or_else(|e| panic!("html format failed: {}\n{}", e, s))
}

const JS_SAMPLES: [&str; 12] = [
    "const a = 1\nlet b = 2\nfunction f(x) {\n  return x * 2 // double\n}\n",
    "a = b / c / d; e = /re\\/x[/]/g.test(s); f = x\n/2/g",
    "let s = `a ${ {k: '}'}.k } b ${`nested ${1 + 2}`}`; const t = tag`x${y}`",
    "if (a) { b() } else if (c) { d() } else { e() }\nfor (let i = 0; i < n; i++) { sum += i }",
    "x = a ? .5 : 0; y = o?.p?.[q]?.(r); z = a ?? b; w = 1 .toString(); v = 1.5.toFixed(2)",
    "class A { #p = 1; static #q; has(o) { return #p in o } get x() { return this.#p } }",
    "switch (k) {\n  case 1:\n    one(); break\n  default:\n    other()\n}",
    "async function g() { for await (const x of xs) { await x } }\nconst h = async (a, b) => { return a + b }",
    "a = b\n(c)\nd = e\n[f]\ng = h\n`t`\nreturn\nx",
    "/*! Licence: keep me */\n/* drop me */ var q = 'str // not a comment' + \"/* nor this */\"",
    "do { i-- } while (i > 0)\nlabel: for (;;) { break label }\ntry { t() } catch { c() } finally { f() }",
    "a = b + +c - -d + ++e - --f; g = h++ + i--; j = !k; l = typeof m === 'n'; o = p instanceof Q",
];

#[test]
fn js_minify_keeps_tokens_and_needed_line_breaks() {
    assert_eq!(jm("const a = 1\nlet b = 2"), "const a=1\nlet b=2");
    assert_eq!(jm("return\nx"), "return\nx");
    assert_eq!(jm("a\n++b"), "a\n++b");
    assert_eq!(jm("a = b\n(c)"), "a=b\n(c)");
    assert_eq!(jm("foo\n.bar()\n.baz()"), "foo.bar().baz()");
    assert_eq!(jm("a + +b; c - -d; e + ++f"), "a+ +b;c- -d;e+ ++f");
    assert_eq!(jm("x = 1 .toString()"), "x=1 .toString()");
    assert_eq!(jm("x = a / b / c"), "x=a/b/c");
    assert_eq!(jm("x = /[/]\\//g.test(y)"), "x=/[/]\\//g.test(y)");
    assert_eq!(jm("x = a ? .5 : 0"), "x=a?.5:0");
    assert_eq!(jm("let s = 'a  //  b'; // gone"), "let s='a  //  b';");
    assert_eq!(jm("/*! keep */\n/* gone */ var x = 1"), "/*! keep */\nvar x=1");
    assert_eq!(jm("a < !--b"), "a< !--b");
    assert_eq!(jm("a-- > b"), "a-- >b");
    assert_eq!(jm("a/* c */b"), "a b");
    assert_eq!(jm("#!/usr/bin/env node\nlet x = 1"), "#!/usr/bin/env node\nlet x=1");
    assert_eq!(jm("x = `a\n  ${ y  +  1 }  b`"), "x=`a\n  ${ y  +  1 }  b`");
}

#[test]
fn js_regex_and_division_are_told_apart() {
    let t = js::lex("a = b / c; d = /x/g; e = (f) / 2; g = [1] / 3; h = }/re/").unwrap();
    let kinds: Vec<_> = t.iter().map(|x| x.k).collect();
    assert_eq!(kinds.iter().filter(|k| **k == js::K::Regex).count(), 2);
    let t = js::lex("return /a/.test(x); typeof /b/").unwrap();
    assert_eq!(t.iter().filter(|x| x.k == js::K::Regex).count(), 2);
}

#[test]
fn js_errors_are_reported() {
    assert!(js::minify("let s = 'open").unwrap_err().contains("not closed"));
    assert!(js::minify("/* open").unwrap_err().contains("not closed"));
    assert!(js::minify("x = `open ${ y").is_err());
}

#[test]
fn js_format_is_readable() {
    let f = jf("if(a){b();c()}else{d()}");
    assert_eq!(f, "if (a) {\n  b();\n  c()\n} else {\n  d()\n}\n");
    let f = jf("for(let i=0;i<n;i++){s+=i}");
    assert_eq!(f, "for (let i = 0; i < n; i++) {\n  s += i\n}\n");
    let f = jf("const o={a:1,b:[1,2]};const {x,y}=o");
    assert!(f.contains("const { x, y } = o"), "{}", f);
    let f = jf("switch(k){case 1:a();break;default:b()}");
    assert_eq!(f, "switch (k) {\n  case 1:\n    a();\n    break;\n  default:\n    b()\n}\n");
    let f = jf("class A{a(){}get x(){return 1}static y=2}");
    assert_eq!(f, "class A {\n  a() {}\n  get x() {\n    return 1\n  }\n  static y = 2\n}\n");
    assert_eq!(jf("g=h++ +i--;k=async(a)=>a"), "g = h++ + i--;\nk = async (a) => a\n");
    assert_eq!(jf("let b = a\n++b\nc = -d - e"), "let b = a\n++b\nc = -d - e\n");
    let f = jf("x = a ? b : c; y = -z; w = !v");
    assert_eq!(f, "x = a ? b : c;\ny = -z;\nw = !v\n");
}

#[test]
fn js_round_trips() {
    for s in JS_SAMPLES {
        let m = jm(s);
        let f = jf(s);
        // Equivalent: the same tokens, and line breaks differ only where that cannot matter.
        let mf = jm(&f);
        js::check(&m, &mf, false).unwrap_or_else(|e| panic!("minify(format(x)) not equivalent to minify(x) for {:?}: {}\n{}\n{}", s, e, m, mf));
        js::check(&f, &jf(&m), false).unwrap_or_else(|e| panic!("format(minify(x)) not equivalent to format(x) for {:?}: {}", s, e));
        assert_eq!(jm(&m), m, "minify is not idempotent for {:?}", s);
        assert_eq!(jf(&f), f, "format is not idempotent for {:?}", s);
    }
}

const CSS_SAMPLES: [&str; 8] = [
    "a :hover, b > c , d+e ~ f { color : red ; margin : 0 auto }",
    "@media screen and (min-width : 600px) { .x { width : calc( 100% - 2em ) } }",
    ".i { background : url( data:image/png;base64,AA== ) no-repeat , url( \"a b.png\" ) }",
    "/*! licence */ /* drop */ p { font : 12px / 1.5 serif ; color : red !important }",
    ":root { --gap :  1px  2px ; --empty: ; } .g { gap : var( --gap ) }",
    ".card { color: red; .title & { color: blue } &:hover { color: green } }",
    "input[ type = \"text\" ], a[href ^= 'http'] { border : 1px solid }",
    "@import url(x.css) screen;\n@font-face { font-family: \"A B\"; src: url(a.woff2) format('woff2') }",
];

#[test]
fn css_minify_is_safe() {
    assert_eq!(cm("a :hover , b > c{ color : red ; }"), "a :hover,b>c{color:red}");
    assert_eq!(cm(".x{width:calc( 1px + 2px )}"), ".x{width:calc(1px + 2px)}");
    assert_eq!(cm("p { font : 12px / 1.5 serif ; color : red !important ; }"), "p{font:12px/1.5 serif;color:red!important}");
    assert_eq!(cm("/*! keep */ /* drop */ a{b:c}"), "/*! keep */ a{b:c}");
    assert_eq!(cm("@media screen and (min-width : 600px) { a { b : c } }"), "@media screen and (min-width:600px){a{b:c}}");
    assert_eq!(cm(".i{background:url( a b.png )}"), ".i{background:url( a b.png )}");
    assert_eq!(cm("a/* x */b{c:d}"), "a/**/b{c:d}");
    assert_eq!(cm("a b{c:d}"), "a b{c:d}");
    assert_eq!(cm("a *{c:d}"), "a *{c:d}");
    assert_eq!(cm("a [x]{c:d}"), "a [x]{c:d}");
    assert_eq!(cm("p{content:\"a ; } b\"}"), "p{content:\"a ; } b\"}");
    assert!(css::minify("a { content: \"open }").is_err());
}

#[test]
fn css_format_is_readable() {
    assert_eq!(cf("a,b>c{color:red;margin:0}"), "a,\nb > c {\n  color: red;\n  margin: 0;\n}\n");
    assert_eq!(cf("@media (min-width:1px){a{b:c}}"), "@media (min-width: 1px) {\n  a {\n    b: c;\n  }\n}\n");
}

#[test]
fn css_round_trips() {
    for s in CSS_SAMPLES {
        let m = cm(s);
        let f = cf(s);
        assert_eq!(cm(&f), m, "css minify(format(x)) != minify(x) for {:?}\nformatted:\n{}", s, f);
        assert_eq!(cm(&m), m, "css minify not idempotent for {:?}", s);
        assert_eq!(cm(&cf(&m)), m);
    }
}

const HTML_SAMPLES: [&str; 5] = [
    "<!doctype html>\n<html>\n<head>\n  <title> A  page </title>\n  <meta charset=utf-8>\n  <style> a { color : red } </style>\n</head>\n<body>\n  <h1>Hello   <em>world</em> !</h1>\n  <p>One\n  two <a  href = \"x y\"  class=k>link</a>.</p>\n  <pre>  keep\n    this  </pre>\n  <!-- note -->\n  <ul>\n    <li>a\n    <li>b\n  </ul>\n  <script>\n    let x = 1\n    let y = 2\n  </script>\n</body>\n</html>\n",
    "<div><span>a</span> <span>b</span></div><p>x<br>y</p>",
    "<textarea>  raw  <b>not a tag</b> </textarea><p>a < b and c > d</p>",
    "<table><tr><td> 1 </td><td> 2 </td></tr></table>",
    "<!--[if IE]><p>old</p><![endif]--><svg><![CDATA[ x ]]><circle r=\"1\"/></svg>",
];

#[test]
fn html_minify_keeps_what_shows() {
    assert_eq!(hm("<p>  Hello   <b>world</b> !</p>\n<div>\n  x\n</div>"), "<p>Hello <b>world</b> !</p><div>x</div>");
    assert_eq!(hm("<pre>  a\n   b </pre>"), "<pre>  a\n   b </pre>");
    assert_eq!(hm("<a  href = \"x\"   class=y >t</a>"), "<a href=\"x\" class=y>t</a>");
    assert_eq!(hm("<span>a</span> <span>b</span>"), "<span>a</span> <span>b</span>");
    assert_eq!(hm("<p>a<!-- c -->b</p>"), "<p>ab</p>");
    assert_eq!(hm("<!--[if IE]>x<![endif]-->"), "<!--[if IE]>x<![endif]-->");
    assert_eq!(hm("<script>\n let a = 1\n let b = 2\n</script>"), "<script>let a=1\nlet b=2</script>");
    assert_eq!(hm("<style> a { color : red } </style>"), "<style>a{color:red}</style>");
    assert_eq!(hm("<p>a < b</p>"), "<p>a < b</p>");
    assert_eq!(hm("<p>a&nbsp; b</p>"), "<p>a&nbsp; b</p>");
    assert_eq!(hm("<p>a\u{00A0} b</p>"), "<p>a\u{00A0} b</p>");
    assert_eq!(hm("<script type=\"application/ld+json\"> {\"a\" : 1} </script>"), "<script type=\"application/ld+json\"> {\"a\" : 1} </script>");
}

#[test]
fn html_format_indents_blocks_only() {
    let f = hf("<div><p>Hi <b>there</b></p><ul><li>a</li><li>b</li></ul></div>");
    assert_eq!(f, "<div>\n  <p>Hi <b>there</b></p>\n  <ul>\n    <li>a</li>\n    <li>b</li>\n  </ul>\n</div>\n");
}

#[test]
fn html_round_trips() {
    for s in HTML_SAMPLES {
        let m = hm(s);
        let f = hf(s);
        assert_eq!(hm(&f), m, "html minify(format(x)) != minify(x) for {:?}\nformatted:\n{}", s, f);
        assert_eq!(hm(&m), m, "html minify not idempotent for {:?}", s);
        assert_eq!(hm(&hf(&m)), m);
    }
}

#[test]
fn wasm_entry_points_report() {
    let v = minify_value("css", "a { b : c }", true, true);
    assert_eq!(v["ok"], true);
    assert_eq!(v["after"], 6);
    let v = format_value("js", "   ", 2, true);
    assert_eq!(v["ok"], false);
}

/// Run with SIT_CORPUS=<dir>: every .js/.mjs/.css/.html file under it is minified and formatted;
/// a self-check failure is a bug, a lexing error (unsupported syntax) is only counted.
#[test]
#[ignore]
fn corpus() {
    let dir = std::env::var("SIT_CORPUS").unwrap();
    let mut files = vec![];
    let mut stack = vec![std::path::PathBuf::from(dir)];
    while let Some(d) = stack.pop() {
        for e in std::fs::read_dir(&d).unwrap().flatten() {
            let p = e.path();
            if p.is_dir() {
                stack.push(p);
            } else if let Some(x) = p.extension().and_then(|x| x.to_str()) {
                let want = std::env::var("SIT_EXT").unwrap_or("js,mjs,cjs,css,html".into());
                if want.split(',').any(|w| w == x) && e.metadata().map(|m| m.len() < 3_000_000).unwrap_or(false) {
                    files.push(p);
                }
            }
        }
    }
    files.sort();
    let (mut ok, mut lexerr, mut bad) = (0, 0, vec![]);
    let (mut before, mut after) = (0usize, 0usize);
    for p in files.iter().take(40000) {
        let Ok(s) = std::fs::read_to_string(p) else { continue };
        let ext = p.extension().unwrap().to_str().unwrap();
        let lang = match ext { "css" => "css", "html" => "html", _ => "js" };
        let m = minify_value(lang, &s, true, true);
        let f = format_value(lang, &s, 2, true);
        if let Ok(d) = std::env::var("SIT_DUMP") {
            if lang == "js" && m["ok"] == true && f["ok"] == true {
                let id = format!("{}/{}", d, p.display().to_string().replace('/', "_"));
                let ext = if s.contains("import ") || s.contains("export ") { p.extension().unwrap().to_str().unwrap() } else { "cjs" };
                let ext = if ext == "js" { "mjs" } else { ext };
                let _ = std::fs::write(format!("{}.orig.{}", id, ext), &s);
                let _ = std::fs::write(format!("{}.min.{}", id, ext), m["output"].as_str().unwrap());
                let _ = std::fs::write(format!("{}.fmt.{}", id, ext), f["output"].as_str().unwrap());
            }
        }
        for (what, v) in [("minify", &m), ("format", &f)] {
            if v["ok"] == true {
                ok += 1;
                if what == "minify" {
                    before += s.len();
                    after += v["after"].as_u64().unwrap() as usize;
                }
            } else {
                let e = v["error"].as_str().unwrap_or("");
                if e.contains("could not be checked") {
                    bad.push(format!("{} {}", what, p.display()));
                } else {
                    lexerr += 1;
                    if lexerr <= 40 && !e.starts_with("Paste") {
                        println!("  lex {} {}: {}", what, p.display(), e);
                    }
                }
            }
        }
    }
    println!("files {} ok {} lex-errors {} check-failures {} saved {:.1}%", files.len().min(40000), ok, lexerr, bad.len(), 100.0 - after as f64 * 100.0 / before.max(1) as f64);
    for b in bad.iter().take(25) {
        println!("  {}", b);
    }
}

/// Review findings: an unclosed <head> made every space in the body removable, and spaces next to
/// <?…?> template tags were dropped. Both rendered words run together.
#[test]
fn html_spaces_that_show_are_kept() {
    let page = "<html><head><title>x</title><body><p><b>Hello</b> <i>world</i></p>";
    assert!(hm(page).contains("<b>Hello</b> <i>world</i>"), "{}", hm(page));
    let no_body = "<title>x</title><p><b>Hello</b> <i>world</i></p>";
    assert!(hm(no_body).contains("<b>Hello</b> <i>world</i>"), "{}", hm(no_body));
    let text_first = "<head><title>x</title>Hello <b>world</b>";
    assert!(hm(text_first).contains("Hello <b>world</b>"), "{}", hm(text_first));
    let php = "<p>Hello <?= $name ?>, welcome</p>";
    assert_eq!(hm(php), "<p>Hello <?= $name ?>, welcome</p>");
    let f = hf(php);
    assert!(f.contains("Hello <?= $name ?>, welcome"), "{}", f);
    // Spaces in <head> are still removable, and the doctype is still a boundary.
    assert_eq!(hm("<!doctype html>\n<html>\n<head>\n<title>x</title>\n</head>"), "<!doctype html><html><head><title>x</title></head>");
}

/// Review finding: after `if (…)` a "/" starts a regular expression; read as division, the space
/// inside it was removed (a syntax error, or a different pattern).
#[test]
fn js_regex_after_a_condition() {
    let jm = |s: &str| js::minify(s).unwrap_or_else(|e| panic!("js minify failed: {}\n{}", e, s));
    // The pattern stays exactly as written (a space before it is left, which is harmless).
    assert!(jm("if (ok) / +/.test(s) && go()").replace(") /", ")/") == "if(ok)/ +/.test(s)&&go()", "{}", jm("if (ok) / +/.test(s) && go()"));
    assert!(jm("while (m) /a = b/.exec(t)").contains("/a = b/.exec(t)"), "{}", jm("while (m) /a = b/.exec(t)"));
    // A ")" that does not end a condition is still followed by a division.
    assert_eq!(jm("x = (a + b) / 2 / c"), "x=(a+b)/2/c");
    assert_eq!(jm("if (f(a) / 2) y()"), "if(f(a)/2)y()");
}
