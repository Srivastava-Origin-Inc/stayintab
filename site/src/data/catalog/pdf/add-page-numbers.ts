import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'add-page-numbers', crate: 'sit-pdf', glyph: 'PDF#', hub: 'pdf', name: 'Add page numbers', h1: 'Add page numbers to a PDF',
  title: 'Add Page Numbers to PDF: Free, Any Position and Format, No Upload',
  description: 'Number the pages of a PDF: 1, Page 1, Page 1 of 9 and more, in any corner, starting at any number, skipping the cover. Live preview, no upload.',
  blurb: 'Page 1 of 9, any corner, skip the cover.', frameHeight: 980, modules: ['/sandbox/pdfjs-boot.mjs'],
  intro: 'Add page numbers to a PDF before you send it, print it or submit it: a report, a thesis, a contract bundle, a set of scanned pages. Choose where they go (any corner or the middle of the top or bottom), the style (1, Page 1, Page 1 of 9, 1 / 9 or - 1 -), the size, the colour and the number to start from. Leave the cover unnumbered, or number only certain pages. A preview shows the result before you download. The pages themselves are not changed: the numbers are added on top, so text stays selectable and images keep their quality. Rotated pages get numbers that read upright.',
  steps: ['Open the PDF. A four-page sample is loaded so you can try it first.', 'Pick a position with the arrows, and a format such as Page 1 of 9.', 'Set the first number, size and distance from the edge. Tick “Leave the first page unnumbered” for a cover.', 'Check the preview, then download.'],
  faq: [
    ['Can the numbering start at a number other than 1?', 'Yes. Type it in Start at; for example 5 if this PDF continues a document whose first four pages are elsewhere.'],
    ['Can I skip the cover page?', 'Yes. Tick “Leave the first page unnumbered”; the second page is then numbered 1, or the number you start from. To number only some pages, type them, such as 3-last.'],
    ['Is my PDF uploaded?', 'No. The numbers are added by WebAssembly in this tab, and the preview is drawn by pdf.js in the same tab.'],
  ],
  related: ['watermark-pdf', 'merge-pdf', 'organize-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Formats and where to put them', p: ['Bottom centre with a plain number is the most common choice for reports and books. Page 1 of 9 suits contracts, statements and anything that will be printed and handled loose, since a missing page is obvious. Bottom right is usual for business documents and court bundles, and top right suits academic papers that also carry a running head. The {n} and {total} parts of the format are replaced on each page, so “Page {n} of {total}” becomes Page 3 of 12.'] },
  { h: 'Covers, front matter and continuing numbers', p: ['Tick “Leave the first page unnumbered” for a cover; numbering then begins on page two, with the number you set in Start at. For a document with a contents page and preface, type the pages to number, such as 4-last, and set Start at to 1. If this file continues a bundle, set Start at to the next number so the pages run on.'], list: ['Pages box: 1-3, 7, 10-last, or leave empty for all pages.', 'Start at: the number printed on the first numbered page.', 'Margin: the distance from the page edge in millimetres; 10 to 15 mm keeps numbers clear of printer margins.'] },
  { h: 'What happens to the PDF', p: ['The numbers are written as real text in Helvetica, a font every PDF reader has, so the file grows by only a few kilobytes and the numbers can be searched and selected. Existing text, images, links and form fields are left exactly as they were. Pages turned with a Rotate setting get numbers that read upright as the page is displayed. Pages of different sizes each get their numbers in the right place for their own size.'] },
];
