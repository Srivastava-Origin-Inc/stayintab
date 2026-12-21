//! SQL format and minify.
//!
//! Formatting is done by sqlformat, which re-lays out whitespace. A formatter must not change
//! the query, so every result is checked against the input before it is returned: outside
//! strings, quoted names and comments only whitespace (and, if asked, keyword case) may differ;
//! string literals, quoted identifiers and comment text must be identical; and every `--` comment
//! must still end its line, or the code after it would become part of the comment. If the check
//! fails, nothing is returned but an explanation.
//!
//! Every exported function returns a JSON string: `{"ok":true,"output":"...","statements":2}` or
//! `{"ok":false,"error":"..."}`.

use serde_json::{json, Value};
use sqlformat::{Dialect, FormatOptions, Indent, QueryParams};
use wasm_bindgen::prelude::*;

/// Longest input accepted (characters): far past real queries and migrations.
const MAX_LEN: usize = 2_000_000;

// ---------------------------------------------------------------- scanning

/// What a stretch of SQL text is.
#[derive(Debug, Clone, Copy, PartialEq)]
enum Kind {
    /// Code: keywords, names, numbers, operators and the whitespace between them.
    Code,
    /// A string literal, quoted identifier or block comment.
    Quoted,
    /// A PostgreSQL dollar-quoted body, $tag$ ... $tag$.
    Dollar,
    /// A `--` or `#` comment, to the end of its line (the line break not included).
    Line,
}

/// The quoting rules of a dialect, for the checks.
#[derive(Clone, Copy)]
struct Rules {
    /// `[...]` is a quoted name (SQL Server).
    brackets: bool,
    /// A backslash escapes the next character inside quotes (MySQL). Standard SQL, PostgreSQL
    /// and SQL Server only double the quote, except in PostgreSQL E'...' strings, which are
    /// recognised in every dialect but MySQL (where all strings work that way).
    backslash: bool,
    /// `#` starts a comment (MySQL only: elsewhere it is a temp table, #Orders, or an operator,
    /// PostgreSQL's #>>).
    hash_comments: bool,
}

const STANDARD: Rules = Rules { brackets: false, backslash: false, hash_comments: false };

fn rules(dialect: &str) -> Rules {
    Rules { brackets: dialect == "sqlserver", backslash: dialect == "mysql", hash_comments: dialect == "mysql" }
}

/// Splits SQL into stretches, by character index.
fn spans(b: &[char], r: Rules) -> Vec<(Kind, usize, usize)> {
    let mut out: Vec<(Kind, usize, usize)> = Vec::new();
    let mut code_from = 0;
    let mut i = 0;
    let close = |out: &mut Vec<(Kind, usize, usize)>, from: usize, to: usize, kind: Kind, code_from: &mut usize| {
        if from > *code_from {
            out.push((Kind::Code, *code_from, from));
        }
        out.push((kind, from, to));
        *code_from = to;
    };
    while i < b.len() {
        let c = b[i];
        let start = i;
        if c == '\'' || c == '"' || c == '`' {
            // E'...' (PostgreSQL escape string): the E is a whole word of its own before the quote.
            let e_string = c == '\''
                && i > 0
                && (b[i - 1] == 'E' || b[i - 1] == 'e')
                && (i < 2 || !(b[i - 2].is_alphanumeric() || b[i - 2] == '_'));
            let escapes = (r.backslash && c != '`') || e_string;
            i += 1;
            while i < b.len() {
                if escapes && b[i] == '\\' && i + 1 < b.len() {
                    i += 2;
                    continue;
                }
                if b[i] == c {
                    if i + 1 < b.len() && b[i + 1] == c {
                        i += 2;
                        continue;
                    }
                    i += 1;
                    break;
                }
                i += 1;
            }
            close(&mut out, start, i, Kind::Quoted, &mut code_from);
        } else if r.brackets && c == '[' {
            while i < b.len() && b[i] != ']' {
                i += 1;
            }
            i = (i + 1).min(b.len());
            close(&mut out, start, i, Kind::Quoted, &mut code_from);
        } else if (c == '-' && b.get(i + 1) == Some(&'-')) || (r.hash_comments && c == '#') {
            while i < b.len() && b[i] != '\n' && b[i] != '\r' {
                i += 1;
            }
            close(&mut out, start, i, Kind::Line, &mut code_from);
        } else if c == '/' && b.get(i + 1) == Some(&'*') {
            i += 2;
            while i + 1 < b.len() && !(b[i] == '*' && b[i + 1] == '/') {
                i += 1;
            }
            i = (i + 2).min(b.len());
            close(&mut out, start, i, Kind::Quoted, &mut code_from);
        } else if c == '$' && dollar_end(b, i).is_some() {
            i = dollar_end(b, i).unwrap();
            close(&mut out, start, i, Kind::Dollar, &mut code_from);
        } else {
            i += 1;
        }
    }
    if b.len() > code_from {
        out.push((Kind::Code, code_from, b.len()));
    }
    out
}

/// If a dollar-quoted body starts at `i` ($$ or $tag$, not a $1 parameter), where it ends.
fn dollar_end(b: &[char], i: usize) -> Option<usize> {
    let mut j = i + 1;
    while j < b.len() && (b[j].is_alphanumeric() || b[j] == '_') {
        j += 1;
    }
    if j >= b.len() || b[j] != '$' || (j > i + 1 && b[i + 1].is_ascii_digit()) {
        return None;
    }
    let tag = &b[i..=j];
    let mut k = j + 1;
    while k + tag.len() <= b.len() {
        if &b[k..k + tag.len()] == tag {
            return Some(k + tag.len());
        }
        k += 1;
    }
    None
}

/// One piece of SQL text for the checks.
#[derive(Debug, PartialEq)]
enum Piece {
    /// Code with whitespace removed (lower-cased when keyword case may change).
    Code(String),
    /// Quoted text or a comment, exactly as written (line comments without trailing spaces).
    Exact(String),
}

#[derive(PartialEq, Clone, Copy)]
enum Class {
    Word,
    Op,
    Other,
}

fn class(c: char) -> Class {
    if c.is_alphanumeric() || c == '_' || c == '$' || c == '@' {
        Class::Word
    } else if "+-*/<>=!%^&|~:?".contains(c) {
        Class::Op
    } else {
        Class::Other
    }
}

/// Code with only the whitespace that matters: one space between two words (`select a`, not
/// `selecta`) or two operator symbols (`< =` is not `<=`); none elsewhere, where layout is free.
fn squeeze(code: &str) -> String {
    let mut out = String::new();
    let mut gap = false;
    for c in code.chars() {
        if c.is_whitespace() {
            gap = true;
            continue;
        }
        if gap {
            if let Some(last) = out.chars().last() {
                if class(last) == class(c) && class(c) != Class::Other {
                    out.push(' ');
                }
            }
            gap = false;
        }
        out.push(c);
    }
    out
}

/// The text as the checks compare it. A line comment's text runs to the line break, so code
/// pulled up onto a comment's line changes that text and is caught.
fn pieces(sql: &str, fold_case: bool, r: Rules) -> Vec<Piece> {
    let b: Vec<char> = sql.chars().collect();
    let mut out: Vec<Piece> = Vec::new();
    for (kind, from, to) in spans(&b, r) {
        let text: String = b[from..to].iter().collect();
        match kind {
            Kind::Code => {
                let t = squeeze(&text);
                let t = if fold_case { t.to_lowercase() } else { t };
                if t.is_empty() {
                    continue;
                }
                // Code either side of a comment that was moved still has to match in order.
                match out.last_mut() {
                    Some(Piece::Code(prev)) => prev.push_str(&t),
                    _ => out.push(Piece::Code(t)),
                }
            }
            Kind::Line => out.push(Piece::Exact(text.trim_end().to_string())),
            Kind::Quoted | Kind::Dollar => out.push(Piece::Exact(text)),
        }
    }
    out
}

/// Checks that `out` is `input` with only whitespace (and keyword case, if `case_changed`) changed.
fn same_query(input: &str, out: &str, case_changed: bool, r: Rules) -> bool {
    pieces(input, case_changed, r) == pieces(out, case_changed, r)
}

/// The same, ignoring comments (minify turns line comments into block comments).
fn same_code(input: &str, out: &str, r: Rules) -> bool {
    let code = |s: &str| -> Vec<Piece> {
        let mut v: Vec<Piece> = Vec::new();
        for p in pieces(s, false, r) {
            match p {
                Piece::Exact(t) if t.starts_with("/*") || t.starts_with("--") || t.starts_with('#') => {}
                Piece::Code(c) => match v.last_mut() {
                    // A removed comment separated the two sides: join as if by a space.
                    Some(Piece::Code(prev)) => *prev = squeeze(&format!("{prev} {c}")),
                    _ => v.push(Piece::Code(c)),
                },
                other => v.push(other),
            }
        }
        v
    };
    code(input) == code(out)
}

fn count_statements(sql: &str) -> usize {
    let p = pieces(sql, false, STANDARD);
    let mut n = 0;
    let mut open = false;
    for piece in &p {
        if let Piece::Code(c) = piece {
            for ch in c.chars() {
                if ch == ';' {
                    if open {
                        n += 1;
                    }
                    open = false;
                } else {
                    open = true;
                }
            }
        } else if matches!(piece, Piece::Exact(_)) {
            open = true;
        }
    }
    n + usize::from(open)
}

// ---------------------------------------------------------------- format and minify

/// `indent`: 2 or 4 spaces, 0 for a tab. `case`: 0 keep, 1 upper, 2 lower.
/// `dialect`: "postgresql", "sqlserver", otherwise generic. `compact`: short lists on one line.
pub fn format_json(input: &str, indent: u32, case: u32, dialect: &str, compact: bool) -> Value {
    if input.trim().is_empty() {
        return json!({ "ok": false, "error": "Paste a SQL query to format." });
    }
    if input.chars().count() > MAX_LEN {
        return json!({ "ok": false, "error": "That is over 2 million characters; split it into parts." });
    }
    let opts = FormatOptions {
        indent: if indent == 0 { Indent::Tabs } else { Indent::Spaces(indent.clamp(1, 8) as u8) },
        uppercase: match case {
            1 => Some(true),
            2 => Some(false),
            _ => None,
        },
        lines_between_queries: 2,
        max_inline_arguments: if compact { Some(60) } else { None },
        max_inline_block: 50,
        dialect: match dialect {
            "postgresql" => Dialect::PostgreSql,
            "sqlserver" => Dialect::SQLServer,
            _ => Dialect::Generic,
        },
        ..FormatOptions::default()
    };
    // What the formatter can mangle is set aside and put back unchanged afterwards: string
    // literals and PostgreSQL dollar-quoted bodies ($$ ... $$), as simple string literals, and SQL
    // Server system variables (@@rowcount, which it splits into "@@ rowcount"), as plain names.
    let (masked, bodies, names) = mask(input, rules(dialect));
    let mut out = sqlformat::format(&masked, &QueryParams::None, &opts);
    for (i, body) in bodies.iter().enumerate() {
        out = out.replacen(&placeholder(i), body, 1);
    }
    for (i, name) in names.iter().enumerate() {
        out = out.replacen(&name_placeholder(i), name, 1);
    }
    if !same_query(input, &out, case != 0, rules(dialect)) {
        return json!({ "ok": false, "error": "This SQL could not be formatted without changing it, so it was left as it is. It may use syntax this formatter does not know; try another dialect." });
    }
    json!({ "ok": true, "output": out, "statements": count_statements(input) })
}

fn placeholder(i: usize) -> String {
    format!("'\u{E000}sit{i}\u{E000}'")
}

/// A name the formatter leaves alone, standing in for an @@variable.
fn name_placeholder(i: usize) -> String {
    format!("zzsitname{i}zz")
}

/// Replaces dollar-quoted bodies and @@variables (in code only) with placeholders; returns the
/// text and what was replaced, in order. Nothing is replaced if the text already contains a
/// placeholder-like name, so a placeholder can never be confused with the person's own text.
fn mask(sql: &str, r: Rules) -> (String, Vec<String>, Vec<String>) {
    if sql.contains("zzsitname") || sql.contains('\u{E000}') {
        return (sql.to_string(), Vec::new(), Vec::new());
    }
    let b: Vec<char> = sql.chars().collect();
    let mut out = String::new();
    let (mut bodies, mut names) = (Vec::new(), Vec::new());
    for (kind, from, to) in spans(&b, r) {
        let text: String = b[from..to].iter().collect();
        match kind {
            // String literals too: the formatter rewrites some ('\\' became ' \\ ').
            Kind::Dollar => {
                out.push_str(&placeholder(bodies.len()));
                bodies.push(text);
            }
            Kind::Quoted if text.starts_with('\'') => {
                out.push_str(&placeholder(bodies.len()));
                bodies.push(text);
            }
            Kind::Code => {
                let c = &b[from..to];
                let mut i = 0;
                while i < c.len() {
                    let word = |ch: char| ch.is_alphanumeric() || ch == '_';
                    if c[i] == '@' && c.get(i + 1) == Some(&'@') && c.get(i + 2).is_some_and(|&ch| word(ch)) && (i == 0 || !word(c[i - 1])) {
                        let mut j = i + 2;
                        while j < c.len() && word(c[j]) {
                            j += 1;
                        }
                        out.push_str(&name_placeholder(names.len()));
                        names.push(c[i..j].iter().collect());
                        i = j;
                    } else {
                        out.push(c[i]);
                        i += 1;
                    }
                }
            }
            _ => out.push_str(&text),
        }
    }
    (out, bodies, names)
}

/// One line: whitespace in code becomes one space or none; strings, quoted names and $$ bodies
/// are copied exactly; line comments become block comments so the query keeps working on one line.
/// Uses the same scanner as the format check, so both read the SQL the same way.
pub fn minify_json(input: &str, dialect: &str) -> Value {
    if input.trim().is_empty() {
        return json!({ "ok": false, "error": "Paste a SQL query to minify." });
    }
    if input.chars().count() > MAX_LEN {
        return json!({ "ok": false, "error": "That is over 2 million characters; split it into parts." });
    }
    let r = rules(dialect);
    let b: Vec<char> = input.chars().collect();
    let tight = |c: char| "(),;=<>+/%|".contains(c);
    let mut out = String::new();
    let mut pending = false;
    let push = |out: &mut String, piece: &str, pending: &mut bool| {
        if *pending {
            if let (Some(l), Some(f)) = (out.chars().last(), piece.chars().next()) {
                let joinable = tight(l) || tight(f);
                if !joinable || l == '-' || f == '-' || piece.starts_with("/*") || out.ends_with("*/") {
                    out.push(' ');
                }
            }
            *pending = false;
        }
        out.push_str(piece);
    };
    for (kind, from, to) in spans(&b, r) {
        let text: String = b[from..to].iter().collect();
        match kind {
            Kind::Code => {
                let mut word = String::new();
                for c in text.chars() {
                    if c.is_whitespace() {
                        if !word.is_empty() {
                            push(&mut out, &std::mem::take(&mut word), &mut pending);
                        }
                        pending = !out.is_empty();
                    } else {
                        word.push(c);
                        // Punctuation stands alone, so spaces around it can go.
                        if tight(c) {
                            push(&mut out, &std::mem::take(&mut word), &mut pending);
                        }
                    }
                }
                if !word.is_empty() {
                    push(&mut out, &word, &mut pending);
                }
            }
            Kind::Line => {
                let body = text.trim_start_matches('-').trim_start_matches('#').trim();
                if body.contains("*/") {
                    // Cannot become a block comment: keep it, and its line break.
                    push(&mut out, text.trim_end(), &mut pending);
                    out.push('\n');
                } else if !body.is_empty() {
                    push(&mut out, &format!("/* {body} */"), &mut pending);
                }
            }
            Kind::Quoted | Kind::Dollar => push(&mut out, &text, &mut pending),
        }
    }
    let out = out.trim_end().to_string();
    if !same_code(input, &out, r) {
        return json!({ "ok": false, "error": "This SQL could not be minified without changing it, so it was left as it is." });
    }
    json!({ "ok": true, "output": out, "statements": count_statements(input) })
}

// ---------------------------------------------------------------- wasm

#[wasm_bindgen]
pub fn format(input: &str, indent: u32, case: u32, dialect: &str, compact: bool) -> String {
    format_json(input, indent, case, dialect, compact).to_string()
}

#[wasm_bindgen]
pub fn minify(input: &str, dialect: &str) -> String {
    minify_json(input, dialect).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fmt(s: &str) -> String {
        let r = format_json(s, 2, 1, "generic", false);
        assert_eq!(r["ok"], true, "{r}");
        r["output"].as_str().unwrap().to_string()
    }

    #[test]
    fn formats_a_query() {
        let out = fmt("select id, name from users u join orders o on o.user_id = u.id where o.total > 100 order by name");
        assert!(out.starts_with("SELECT\n  id,\n  name\nFROM\n  users u"), "{out}");
        assert!(out.contains("WHERE\n  o.total > 100"), "{out}");
    }

    #[test]
    fn keeps_strings_comments_and_names() {
        let sql = "select 'a  b', \"Mixed Case\" from t -- keep  this\nwhere x = 'it''s' /* block   comment */";
        let out = fmt(sql);
        assert!(out.contains("'a  b'"));
        assert!(out.contains("\"Mixed Case\""));
        assert!(out.contains("-- keep  this\n"));
        assert!(out.contains("'it''s'"));
        assert!(out.contains("/* block   comment */"));
    }

    #[test]
    fn keyword_case() {
        assert!(format_json("SELECT a FROM t", 2, 2, "generic", false)["output"].as_str().unwrap().starts_with("select"));
        assert!(format_json("Select a From t", 2, 0, "generic", false)["output"].as_str().unwrap().starts_with("Select"));
    }

    #[test]
    fn dialects() {
        let pg = format_json("select data->>'name', $1::int from t where tags @> array['a']", 2, 1, "postgresql", false);
        assert_eq!(pg["ok"], true, "{pg}");
        let ms = format_json("select [order id], @x from [dbo].[t]", 2, 1, "sqlserver", false);
        assert_eq!(ms["ok"], true, "{ms}");
        assert!(ms["output"].as_str().unwrap().contains("[order id]"));
        let fun = "create function f() returns int as $$ select  1 $$ language sql";
        let r = format_json(fun, 2, 1, "postgresql", false);
        assert_eq!(r["ok"], true, "{r}");
        assert!(r["output"].as_str().unwrap().contains("$$ select  1 $$"));
    }

    #[test]
    fn statements_are_counted() {
        assert_eq!(format_json("select 1; select 2;", 2, 0, "generic", false)["statements"], 2);
        assert_eq!(format_json("select ';' ; select 2", 2, 0, "generic", false)["statements"], 2);
    }

    #[test]
    fn the_check_catches_changes() {
        assert!(same_query("select a from t", "SELECT\n  a\nFROM\n  t", true, STANDARD));
        assert!(!same_query("select a from t", "SELECT a FROM t", false, STANDARD));
        assert!(!same_query("select 'a  b'", "select 'a b'", false, STANDARD));
        assert!(!same_query("select 1 -- note\n, 2", "select 1 -- note , 2", false, STANDARD));
        assert!(!same_query("select [a  b]", "select [a b]", false, rules("sqlserver")));
        // Words may not run together, operators may not merge; layout around punctuation is free.
        assert!(!same_query("select a from t", "selecta from t", false, STANDARD));
        assert!(!same_query("where a < = b", "where a <= b", false, STANDARD));
        assert!(same_query("select data->>'n', f( x )", "select data ->> 'n', f(x)", false, STANDARD));
    }

    #[test]
    fn minify_keeps_meaning() {
        let r = minify_json("select a,\n  b -- the b\nfrom t\nwhere x = 'a  b'  and y - -1 > 0;", "generic");
        assert_eq!(r["output"], "select a,b /* the b */ from t where x='a  b' and y - -1>0;");
        assert!(same_code("select a,\n  b -- the b\nfrom t", "select a,b /* the b */ from t", STANDARD));
        assert!(!same_code("select a b", "select ab", STANDARD));
        assert_eq!(minify_json("   ", "generic")["ok"], false);
    }

    /// Ordinary SQL of many kinds formats without the check refusing it.
    #[test]
    fn everyday_sql_is_not_refused() {
        let cases: &[(&str, &str)] = &[
            ("with recent as (select * from orders where created_at > now() - interval '7 days') select customer_id, count(*) as n from recent group by customer_id having count(*) > 2 order by n desc limit 10 offset 5", "postgresql"),
            ("select id, sum(amount) over (partition by account_id order by booked_on rows between unbounded preceding and current row) as running from ledger", "generic"),
            ("select case when score >= 90 then 'A' when score >= 80 then 'B' else 'C' end as grade, coalesce(nickname, name) from students", "generic"),
            ("insert into users (id, email, created_at) values (1, 'a@b.c', current_timestamp), (2, 'd@e.f', current_timestamp)", "generic"),
            ("update accounts set balance = balance - 100.50, updated_at = now() where id = 42 and balance >= 100.50 returning balance", "postgresql"),
            ("delete from sessions where expires_at < now() - interval '1 day'", "postgresql"),
            ("create table invoices (id bigint primary key, customer_id bigint not null references customers(id), total numeric(12,2) default 0, note text, created_at timestamptz default now())", "postgresql"),
            ("select `order`.`id`, `user name` from `order` join `users` on `users`.id = `order`.user_id where `order`.status in ('paid','shipped')", "generic"),
            ("select top 10 [Order ID], @@rowcount from dbo.[Orders] with (nolock) where [Status] = N'Paid'", "sqlserver"),
            ("select payload->'items'->0->>'sku' as sku, (payload#>>'{a,b}')::int, tags && array['x','y'] from events where payload ? 'items'", "postgresql"),
            ("select a.id from a left join b on b.a_id = a.id where b.id is null union all select c.id from c where exists (select 1 from d where d.c_id = c.id)", "generic"),
            ("-- monthly totals\nselect date_trunc('month', at) as m, /* gross */ sum(total) from sales -- all regions\ngroup by 1 order by 1;\n\nselect 1;", "postgresql"),
            ("select * from t where name like '%o''brien%' escape '\\' and x between 1 and 10 and y not in (1, 2, 3)", "generic"),
            ("SELECT DISTINCT ON (customer_id) customer_id, total FROM orders ORDER BY customer_id, created_at DESC", "postgresql"),
            ("merge into target t using source s on t.id = s.id when matched then update set t.v = s.v when not matched then insert (id, v) values (s.id, s.v);", "sqlserver"),
        ];
        for (sql, d) in cases {
            for case in [0, 1, 2] {
                for compact in [false, true] {
                    let r = format_json(sql, 2, case, d, compact);
                    assert_eq!(r["ok"], true, "refused ({d}, case {case}, compact {compact}): {sql}\n{r}");
                }
            }
            let m = minify_json(sql, d);
            assert_eq!(m["ok"], true, "minify refused: {sql}");
        }
    }

    /// MySQL strings with backslash escapes: a change inside them is caught.
    #[test]
    fn mysql_backslashes() {
        let r = rules("mysql");
        assert!(!same_query("select 'it\\'s  ok'", "select 'it\\'s ok'", false, r));
        assert_eq!(format_json("select 'it\\'s  ok' from t", 2, 1, "mysql", false)["output"], "SELECT\n  'it\\'s  ok'\nFROM\n  t");
    }

    /// Review findings: # is not a comment outside MySQL; E'...' strings are protected.
    #[test]
    fn hash_and_escape_strings() {
        let m = minify_json("SELECT * FROM #Orders\nWHERE id = 1", "sqlserver");
        assert_eq!(m["output"], "SELECT * FROM #Orders WHERE id=1");
        let pg = minify_json("select data #>> '{a}' from t", "postgresql");
        assert_eq!(pg["output"], "select data #>>'{a}' from t");
        let my = minify_json("select 1 # note\nfrom t", "mysql");
        assert_eq!(my["output"], "select 1 /* note */ from t");
        let e = minify_json(r"select E'it\'s   here' from t", "postgresql");
        assert_eq!(e["output"], r"select E'it\'s   here' from t");
        let f = format_json(r"select E'it\'s   here' from t", 2, 1, "postgresql", false);
        assert!(f["output"].as_str().unwrap_or("").contains(r"E'it\'s   here'"), "{f}");
        let t = format_json("SELECT * FROM #Orders WHERE id = 1", 2, 1, "sqlserver", false);
        assert_eq!(t["ok"], true, "{t}");
    }

    #[test]
    fn empty_and_huge() {
        assert_eq!(format_json("  ", 2, 0, "generic", false)["ok"], false);
    }
}
