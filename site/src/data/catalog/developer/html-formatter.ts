import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'html-formatter', crate: 'sit-minify', ui: 'code-formatter', preset: { lang: 'html', mode: 'format' },
  glyph: 'HTML', hub: 'developer', name: 'HTML formatter', h1: 'HTML formatter and beautifier',
  title: 'HTML Formatter and Beautifier, with Minify',
  description: 'Indent messy HTML so it is easy to read, or minify it for production. Inline CSS and JavaScript included, <pre> kept exact. Runs in your browser.',
  blurb: 'Tidy, indented HTML, or minified.', frameHeight: 760,
  intro: 'Paste HTML from a template, an email builder, a CMS export or a page source and get it laid out with one block element per line and children indented beneath their parent. Text and inline elements such as links and bold stay together on their line, so nothing changes on the rendered page, and the content of <pre> and <textarea> is left exactly as written. Inline <style> and <script> blocks are formatted as CSS and JavaScript too. Press Minify for the opposite: whitespace that browsers do not show is removed. Every result is compared with your HTML before it is shown, and the tool runs inside your browser, so markup with customer data or unreleased content never leaves the page.',
  steps: ['Paste your HTML, or open an .html file. A made-up page is loaded to show the result.', 'Choose 2 spaces, 4 spaces or tabs for the indent.', 'Leave “Also <script> and <style>” ticked to format the code inside those tags.', 'Copy the result or save it as a file; press Minify for a compact version.'],
  faq: [
    ['Can formatting change how my page looks?', 'No. Line breaks and indentation are only added next to block-level elements such as <div>, <p> and <li>, where browsers ignore whitespace. Between inline elements and text, whitespace is kept as a single space, as browsers show it. <pre> and <textarea> keep their text exactly. If CSS changes an element to display: inline-block, whitespace beside it can matter; check such layouts after formatting.'],
    ['Does it fix broken HTML?', 'No. It keeps your tags as written, including unclosed ones, and does not add missing end tags. Elements that HTML closes on its own, such as a <li> followed by another <li>, are indented as the browser reads them.'],
    ['What happens to comments?', 'Formatting keeps every comment. Minify removes comments, except conditional comments for old Internet Explorer and comments that start with <!--!, unless you untick Remove comments.'],
    ['Is my HTML uploaded?', 'No. It is formatted in this tab by code that has no network access.'],
  ],
  related: ['css-minifier', 'javascript-formatter', 'markdown-editor', 'css-formatter', 'markdown-to-html'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Where whitespace matters in HTML', p: ['Browsers collapse runs of spaces, tabs and line breaks in text into one space, and ignore whitespace at the start and end of block-level elements and between them. That is why HTML can be indented freely around <div>, <p>, <ul>, <li>, <table> and similar elements, but not inside a sentence: between two links or two <span> elements, a space shows on the page. The formatter therefore starts new lines only next to block-level tags and inside <head>, and keeps text and inline elements on one line.'], list: ['<pre>, <textarea> and similar elements keep every space and line break.', 'Short blocks such as <li>Item</li> or <p>Hello <b>there</b></p> stay on one line.', 'Attributes are kept as written, with one space between them.'] },
  { h: 'Inline CSS and JavaScript', p: ['With “Also <script> and <style>” ticked, the code inside <style> is formatted by the CSS formatter and the code inside <script> by the JavaScript formatter, indented to match the page. Scripts of other types, such as JSON-LD data or HTML templates, are left exactly as they are. If inline code cannot be read, for example because a string is not closed, it is kept unchanged and the rest of the page is still formatted.'] },
  { h: 'Checked before it is shown', p: ['After formatting, the tool reads both versions and compares them: the same tags and attributes in the same order, the same text once whitespace is read the way browsers read it, and identical <pre> and <textarea> content. If anything differs, it shows a message instead of a result, so you never copy markup that renders differently from the original.'] },
];
