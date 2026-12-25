import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'sql-formatter', crate: 'sit-sql', glyph: 'SQL', hub: 'developer', name: 'SQL formatter', h1: 'SQL formatter and minifier',
  title: 'SQL Formatter and Beautifier: PostgreSQL, MySQL, SQL Server',
  description: 'Format or minify SQL in your browser for PostgreSQL, MySQL and SQL Server. Strings and comments are kept exactly. Nothing is uploaded.',
  blurb: 'Readable SQL, with strings and comments kept exact.', frameHeight: 620,
  intro: 'Paste a query, a migration or a whole script and get it laid out with one clause per line, indented joins and lists, and keywords in the case you prefer. Choose PostgreSQL, MySQL, SQL Server or standard SQL so quoting rules are read correctly, or minify to a single line. Queries often carry real table names, customer data in WHERE clauses or credentials in connection snippets, so this formatter runs inside your browser and cannot send anything anywhere. Every result is checked against your SQL before it is shown: only spacing, and keyword case if you ask, may change.',
  steps: ['Paste your SQL, or open a .sql file.', 'Choose the dialect, keyword case and indent.', 'Press Format for readable SQL, or Minify for one line.', 'Copy the result or save it as a .sql file.'],
  faq: [
    ['Can formatting change what my query does?', 'Not here. After formatting, the tool compares the result with your SQL: text in quotes, quoted names and comments must be identical, words must stay apart and only spacing (and keyword case, if chosen) may differ. If anything else would change, you get a message instead of a result.'],
    ['Does it check that my SQL is valid?', 'No. It lays out the text and does not run or validate it against a database. Syntax errors are usually easier to spot once the query is formatted, though.'],
    ['Why choose a dialect?', 'Databases quote differently: MySQL lets a backslash escape a quote inside a string, SQL Server writes names in [square brackets], and PostgreSQL has $$ function bodies and :: casts. The dialect tells the formatter how to read them.'],
    ['Is my SQL uploaded?', 'No. It is formatted in this tab, by code that is blocked from the network.'],
  ],
  related: ['json-formatter', 'xml-formatter', 'text-compare'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How the layout works', p: ['Each main clause, SELECT, FROM, WHERE, GROUP BY, ORDER BY and the rest, starts its own line, and what belongs to it is indented beneath. Columns in a long list go one per line, which makes added or removed columns easy to see in a code review. Choose “Short lists on one line” to keep short lists such as IN (1, 2, 3) together. Several statements are separated by a blank line.'], list: ['Keywords can be written in capitals, in lower case or left as typed; names and text in quotes are never changed.', 'Comments stay where they were, and -- comments still end their line.', 'Minify puts everything on one line and turns -- comments into /* */ comments so the query still works.'] },
  { h: 'Dialects and quoting', p: ['Standard SQL quotes text with single quotes and names with double quotes. MySQL and MariaDB also use `backticks` for names and allow a backslash to escape a quote in a string, as in \'it\\\'s\'. SQL Server writes names in [square brackets] and has @@ system variables such as @@ROWCOUNT. PostgreSQL adds $$ dollar-quoted function bodies, ::type casts and JSON operators such as ->>. Choosing the right dialect lets the tool read these correctly; text inside quotes and function bodies is always left exactly as written.'] },
  { h: 'When the tool refuses', p: ['Formatting SQL means recognising every string, name and comment correctly. If the check finds that a result would differ from your SQL in anything but spacing, it shows a message and no result rather than risk a changed query. That can happen with unusual syntax or a dialect setting that does not match the SQL; try another dialect, or format the parts separately.'] },
];
