import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'split-pdf',
  crate: 'sit-pdf',
  glyph: 'PDF/',
  hub: 'pdf',
  name: 'Split PDF',
  h1: 'Split PDF and extract pages',
  title: 'Split PDF or Extract Pages Free, No Upload',
  description: 'Pick pages from one or several PDFs into a new PDF, or split them into separate files by clicking pages, ranges or every N pages. No upload.',
  blurb: 'Pick pages from one or more PDFs, or split them.',
  frameHeight: 560, modules: ['/sandbox/pdfjs-boot.mjs'],
  intro: 'Take pages out of one or several PDFs, or cut them into smaller PDFs. Open the files, then click the pages you want, or type them, such as 1-3, 7 or 10-last; with several files each range starts with the file’s letter, as in A1-3, B2. Pick pages into one new PDF, in the order you click them, which also lets you reorder, repeat or combine pages from different files. To split, each comma-separated range becomes its own file, or choose every 1, 2 or 10 pages to break a long scan into equal parts; the files arrive together in one ZIP. The original file is not changed and never leaves your device, so you can safely pull one page out of a statement, a lease or a scanned ID set.',
  steps: [
    'Open one or more PDFs. Two sample files are loaded so you can try it first.',
    'Choose Pick pages into one PDF, or Split into separate PDFs.',
    'Click the pages you want (in split mode, into Part 1, Part 2 and so on), or type them, for example A1-2, B1 or 8-last. The preview shows exactly what you will get.',
    'To split into equal parts instead, tick Split every and enter the number of pages.',
    'Click Download.',
  ],
  table: {
    caption: 'Page range examples',
    head: ['Type', 'You get'],
    rows: [
      ['3', 'Page 3'],
      ['1-3, 5', 'Pages 1, 2, 3 and 5'],
      ['8-  or  8-last', 'Page 8 to the end'],
      ['-2', 'Pages 1 and 2'],
      ['last', 'The last page'],
      ['5-1', 'Pages 5 to 1, reversed'],
    ],
  },
  faq: [
    ['Is the PDF uploaded?', 'No. It is read and cut by WebAssembly inside the page, which is blocked from making network requests.'],
    ['Why is a ZIP downloaded when I split?', 'Browsers ask about, or block, many downloads at once, so the separate PDFs come in one ZIP file. Open it to find files named after the page ranges, such as statement-p1-2.pdf.'],
    ['Does splitting reduce quality?', 'No. Pages are copied, not re-rendered, so text stays selectable and images keep their original resolution.'],
    ['Can I remove pages instead?', 'Yes: extract the pages you want to keep. For example, to drop page 2 of 10, type 1, 3-10.'],
  ],
  related: ['merge-pdf', 'images-to-pdf', 'delete-pdf-pages', 'unlock-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Extract or split',
    p: [
      'Extract makes one new PDF from the pages you list, in the order you list them. Use it to pull a single page out of a long statement, to drop pages you do not need, or to reorder pages: 3, 1, 2 puts page 3 first. Pages can be repeated, too.',
      'Split makes several PDFs. Each comma-separated part becomes its own file, so 1-2, 3-5, 6- gives three files. To cut a long scan into equal pieces, tick Split every and choose the number of pages per file; every 1 gives one file per page. The files are named after the source and their pages, such as scan-p3-5.pdf, and arrive together in one ZIP.',
    ],
  },
  {
    h: 'Writing page ranges',
    p: ['Pages are numbered from 1 as your PDF reader shows them, not by any printed page numbers. Spaces are ignored.'],
    list: [
      'A single page: 4',
      'A range: 2-6',
      'From a page to the end: 8- or 8-last or 8-end',
      'From the start to a page: -3',
      'The final page: last',
      'Reversed: 6-2',
    ],
  },
  {
    h: 'What is kept',
    p: [
      'Pages are copied, not re-rendered: text stays selectable and searchable, scanned images keep their resolution, and page size and rotation are preserved. Resources the chosen pages do not use are left out, so a short extract from a large file comes out small. Document-wide items such as the bookmark outline are not carried into the new files.',
      'Password-protected PDFs cannot be split until a copy without the password is saved from a PDF reader.',
    ],
  },
  {
    h: 'Privacy',
    p: [
      'Splitting usually means a sensitive document: one page of a lease for a landlord, one statement month for an application, one form out of an onboarding pack. The file is read and cut by WebAssembly in this tab, in a sandbox that cannot make network requests, so it never leaves your device.',
    ],
  },
];
