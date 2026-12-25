import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'markdown-editor', crate: 'sit-markdown', glyph: 'MD', hub: 'developer', name: 'Markdown editor', h1: 'Markdown editor with live preview',
  title: 'Markdown Editor with Live Preview, Free',
  description: 'Write Markdown with a live preview: tables, task lists, footnotes and alerts, as on GitHub. Copy the HTML or save .md and .html files. Nothing is uploaded.',
  blurb: 'Write Markdown, see it as you type.', print: true, inlineStyles: true, modules: ['/sandbox/mermaid-boot.js'], frameHeight: 1040,
  intro: 'Write a README, release notes, documentation or a note in Markdown and see the formatted result beside it as you type. The editor follows GitHub-flavoured Markdown: tables with aligned columns, task lists with ticks, ~~strikethrough~~, footnotes, alert boxes such as > [!TIP], and plain web addresses that turn into links. A toolbar adds bold, italic, headings, links, lists, quotes, code and tables, and the word count and reading time update as you write. Copy the HTML for a CMS or email, save the Markdown as an .md file, or save a complete .html page with simple styling. Raw HTML in the text is shown as text rather than run, and everything stays in your browser.',
  steps: ['Type or paste Markdown on the left, or open an .md file. A sample plan is loaded.', 'Watch the preview on the right; switch to HTML to see the code.', 'Use the toolbar, or Ctrl+B and Ctrl+I, for formatting.', 'Copy the HTML, save an .md file, or save a complete .html page.'],
  faq: [
    ['Is it the same Markdown as GitHub?', 'It follows the CommonMark standard with GitHub’s extensions: tables, task lists, strikethrough, footnotes, alerts and bare links. Headings get the same anchor names as on GitHub, so links such as #installation work. GitHub-only features such as @mentions, issue links and emoji shortcodes are not converted.'],
    ['Why is my HTML shown as text?', 'So that nothing pasted into the editor can run in your browser. Simple tags written without attributes, such as <br>, <kbd>, <sub>, <sup>, <details> and <summary>, are kept; anything else is shown as text in the preview and the HTML.'],
    ['Where do pictures come from?', 'Pictures from other websites are shown as a labelled placeholder in the preview, because this page cannot load anything from elsewhere. They appear normally in the HTML you copy or the .html file you save.'],
    ['Is my text saved or uploaded?', 'No. It stays in this tab and is gone when you close it, so save an .md file to keep your work.'],
  ],
  related: ['word-counter', 'html-formatter', 'text-compare', 'markdown-to-html', 'lorem-ipsum-generator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Markdown at a glance', list: ['# Heading, ## Smaller heading', '**bold**, *italic*, ~~strikethrough~~, `code`', '[link text](https://example.com) and ![picture description](picture.png)', '- item or 1. item for lists; - [ ] and - [x] for tasks', '> quote, and > [!NOTE] or > [!TIP] for an alert box', '``` on its own line before and after a block of code', 'A footnote[^1], with [^1]: the note, anywhere below'], p: ['Tables are written with | between columns and a line of dashes under the header; a colon in that line, as in |:--:|, sets the alignment.'] },
  { h: 'Saving and using your writing', p: ['Save .md keeps the Markdown itself, which you can open here again, commit to a repository as a README or paste into any app that reads Markdown. Copy HTML gives the converted code for a CMS, a newsletter tool or a web page. Save .html creates a complete page with simple styling that opens in any browser and prints cleanly. The file name comes from your first heading.'] },
  { h: 'Private by design', p: ['Notes, drafts and internal documents often contain things you would not paste into a website that stores them. This editor runs in a sandboxed part of the page that cannot connect to the network, so your text is converted in your browser and never sent anywhere. It is also not saved: closing the tab discards it, so save an .md file when you want to keep it.'] },
];
