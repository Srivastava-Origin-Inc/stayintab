import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'markdown-to-html', crate: 'sit-markdown', ui: 'markdown-editor', preset: { view: 'html' }, variantOf: 'markdown-editor',
  glyph: 'MD▸H', hub: 'developer', name: 'Markdown to HTML', h1: 'Markdown to HTML converter',
  title: 'Markdown to HTML Converter, GitHub Style',
  description: 'Convert Markdown to clean HTML: tables, task lists, footnotes and heading anchors, as on GitHub. Copy the HTML or save a styled page. Runs in your browser.',
  blurb: 'Clean HTML from Markdown, ready to paste.', print: true, inlineStyles: true, modules: ['/sandbox/mermaid-boot.js'], frameHeight: 1040,
  intro: 'Turn Markdown into HTML you can paste into a CMS, an email platform, a static site or a documentation tool. The converter follows GitHub-flavoured Markdown and produces plain, semantic HTML: headings with anchor ids, paragraphs, lists, tables with alignment, code blocks with a language class for syntax highlighters, task lists, footnotes and links that open safely with rel="noopener noreferrer". Raw HTML in the source is escaped rather than passed through, which makes the output safe to put on a page that shows other people’s writing. You can also save a complete .html file with simple readable styling. The conversion runs in your browser.',
  steps: ['Paste Markdown or open an .md file. A sample is loaded and converted.', 'Read the HTML in the HTML view, or switch to Preview to see it rendered.', 'Press Copy HTML to paste it elsewhere.', 'Or press Save .html for a complete web page.'],
  faq: [
    ['Does the HTML include styles?', 'Copied HTML has no styles, so it takes on the look of the page you paste it into. The saved .html file adds a short stylesheet for readable text, tables and code.'],
    ['How are code blocks marked?', 'A fenced block written with ```js becomes <pre><code class="language-js">, the convention syntax highlighters such as Prism and highlight.js look for.'],
    ['Is the HTML safe to publish?', 'Raw HTML in the Markdown is escaped, link addresses are limited to web, email, phone and page links, and javascript: links are removed. That makes the output safe for content written by others, though your site may still want its own sanitising.'],
    ['Is my text uploaded?', 'No. It is converted in this tab.'],
  ],
  related: ['markdown-editor', 'html-formatter', 'word-counter'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'What the HTML looks like', p: ['The converter writes plain, semantic HTML with no classes for styling, so it fits any site’s design: <h1> to <h6> with id anchors, <p>, <ul> and <ol>, <blockquote>, <table> with <thead> and <tbody>, <pre><code> for code blocks, <del> for strikethrough and checkboxes for task lists. Footnotes become a numbered reference linked to a note at the end. Alerts become a blockquote with a class such as markdown-alert-tip, which you can style.'] },
  { h: 'Heading anchors', p: ['Each heading gets an id made from its text: lower case, spaces turned into hyphens and punctuation removed, so “Getting started!” becomes getting-started. A repeated heading gets -1, -2 and so on. These are the same anchors GitHub makes, so links to sections written for GitHub keep working on your site.'] },
  { h: 'Pasting into a CMS or email tool', p: ['Most content systems have an HTML or source view: paste the copied HTML there rather than into the visual editor, which would show the tags as text. Email platforms often accept HTML blocks too; keep tables simple, because email apps support less CSS than browsers. Since the converter adds no styles of its own, your platform’s fonts and colours apply.'] },
];
