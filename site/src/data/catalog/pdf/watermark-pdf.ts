import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'watermark-pdf', crate: 'sit-pdf', glyph: 'WMK', hub: 'pdf', name: 'Watermark PDF', h1: 'Add a watermark to a PDF',
  title: 'Watermark PDF: Add CONFIDENTIAL, DRAFT or Any Text, No Upload',
  description: 'Stamp text such as CONFIDENTIAL, DRAFT or COPY across PDF pages, once or tiled, at any angle, colour and transparency. Live preview, no upload.',
  blurb: 'CONFIDENTIAL, DRAFT or your own text.', frameHeight: 980, modules: ['/sandbox/pdfjs-boot.mjs'],
  intro: 'Mark a PDF as CONFIDENTIAL, DRAFT, COPY or SAMPLE, or with your own text, such as “Copy for Example Bank, 12 March”. Watermarks show at a glance that a document is not final or should not be passed on, and a recipient-specific watermark makes a leaked copy traceable. Choose one large diagonal mark or a repeated pattern, and set the angle, colour, transparency and size. Put it on top of the page, or behind the content so text stays perfectly crisp. A preview shows the first page before you download, and the PDF never leaves your device.',
  steps: ['Open the PDF. A sample is loaded to try.', 'Type the watermark text or pick a preset such as DRAFT.', 'Choose once across the page or tiled, then adjust angle, opacity, size and colour.', 'Check the preview and download.'],
  faq: [
    ['Can a watermark be removed?', 'Someone with a PDF editor and enough effort can remove or cover it, as with any watermark. It deters casual sharing and marks the document clearly; for confidentiality, also protect the PDF with a password.'],
    ['Which characters can I use?', 'Latin letters including accents, digits, € and common symbols, which the standard PDF fonts contain. Other scripts, such as Chinese or Arabic, would need an embedded font and show as “?”; the tool warns you.'],
    ['Is my PDF uploaded?', 'No. The watermark is added in this tab.'],
  ],
  related: ['protect-pdf', 'add-page-numbers', 'sign-pdf', 'watermark-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Choosing the look', p: ['A single diagonal mark at 45 degrees with 15 to 25% opacity is the classic CONFIDENTIAL or DRAFT stamp: obvious, yet the page stays readable. Tiled repeats smaller text across the page, which is harder to crop out of a screenshot and suits copies sent to one person. Grey or red are the usual colours; a light colour behind the content looks the most professional.'] },
  { h: 'On top or behind', p: ['On top places the watermark over everything, so it also crosses photos and filled boxes; with low opacity text remains legible. Behind places it under the page content, so text is perfectly crisp, but on scanned pages, which are one big picture, a mark behind the content is hidden. Use on top for scans.'] },
  { h: 'Tips for traceable copies', p: ['To know who leaked a document, watermark each copy with the recipient and date, such as “Prepared for A. Example, 3 March”, and keep a list. Combine with Protect PDF if the content must stay confidential: a watermark labels a document, a password stops people reading it.'], list: ['Pages box: watermark only some pages, such as 2-last to keep the cover clean.', 'Presets: CONFIDENTIAL, DRAFT, COPY, SAMPLE, DO NOT COPY and PAID.', 'The text is real text in the PDF, so the file grows by only a few kilobytes.'] },
];
