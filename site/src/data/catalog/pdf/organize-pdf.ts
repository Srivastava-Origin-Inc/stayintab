import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'organize-pdf', crate: 'sit-pdf', glyph: 'PDF↻', hub: 'pdf', name: 'Organize PDF pages', h1: 'Rotate, reorder and delete PDF pages',
  title: 'Organize PDF: Rotate, Reorder and Delete Pages Free, No Upload',
  description: 'See every page of a PDF as a thumbnail, then rotate sideways pages, drag pages into order and delete the ones you do not need. Runs in your browser.',
  blurb: 'Rotate, reorder and delete pages visually.', frameHeight: 900, modules: ['/sandbox/pdfjs-boot.mjs'],
  intro: 'Fix a PDF page by page while seeing it: every page appears as a thumbnail, so you can rotate scans that came out sideways or upside down, drag pages into the right order, and delete blank pages, duplicates or pages that should not be sent. Rotate or reverse everything at once for a scan fed through upside down. Pages are copied rather than re-rendered, so text stays selectable and image quality does not change. The PDF never leaves your browser.',
  steps: [
    'Open the PDF. A six-page sample is loaded so you can try it first.',
    'Click ↺ or ↻ on a page to rotate it, or Rotate all.',
    'Drag a page to a new place, or use ← and →.',
    'Click ✕ to delete a page; Undo brings it back.',
    'Click Download PDF.',
  ],
  faq: [
    ['Does rotating a page lower the quality?', 'No. The page itself is not changed; the PDF records that it should be shown turned, which every PDF reader follows.'],
    ['Is my PDF uploaded?', 'No. Thumbnails are drawn by pdf.js in this tab and the new PDF is assembled by WebAssembly that cannot reach the network.'],
    ['Can I duplicate a page?', 'Not here yet. Use Split PDF to extract it, then Merge PDF to add it again.'],
    ['How many pages can it handle?', 'Up to 500 pages at a time. Thumbnails appear one by one, so long documents fill in over a few seconds.'],
  ],
  related: ['sign-pdf', 'split-pdf', 'merge-pdf', 'add-page-numbers', 'pdf-workspace', 'resize-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How the changes are saved',
    p: [
      'Rotation is stored as a property of each page, the way PDF readers expect, so it shows correctly everywhere and nothing is redrawn. Reordering and deleting build a new PDF from the pages you keep, in the order you set. Fonts, images and links on those pages are carried over unchanged, and anything used only by deleted pages is left out of the file, so deleting pages also makes the PDF smaller.',
    ],
  },
  {
    h: 'Tips for scanned documents',
    list: [
      'A stack fed into a scanner upside down: Rotate all right twice, then check.',
      'Duplex scans with blank backs: delete every blank page, then download.',
      'Pages scanned back to front: Reverse order puts the last page first.',
      'A single landscape page in a portrait document: rotate just that page.',
    ],
    p: [],
  },
  {
    h: 'Privacy',
    p: ['The thumbnails are drawn by pdf.js in this tab and the new PDF is assembled by WebAssembly in a frame that cannot reach the network. Nothing is uploaded, so it is safe for bank statements, contracts and records.'],
  },
];
