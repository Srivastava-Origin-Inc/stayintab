import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'pdf-to-jpg',
  crate: 'sit-image',
  glyph: 'PDF▸',
  hub: 'pdf',
  name: 'PDF to JPG',
  h1: 'Convert PDF to JPG images',
  title: 'PDF to JPG: Convert PDF Pages to Images Free, No Upload',
  description: 'Turn each page of a PDF into a JPG or PNG image at 72 to 300 dpi. Pick pages, download one by one or as a ZIP. Runs in your browser, no upload.',
  blurb: 'Each page as a JPG or PNG, up to 300 dpi.',
  frameHeight: 760,
  intro: 'Turn the pages of a PDF into images, one image per page, to post a page on social media, put a slide into a presentation, attach a page to a form that only accepts pictures, or preview a document on a device without a PDF reader. Choose JPG for small files or PNG for sharp text and diagrams, set the resolution from 72 dpi for screens to 300 dpi for print, and pick all pages or just some. Pages are drawn by pdf.js, the PDF engine built into Firefox, running inside this tab, so the PDF is never uploaded.',
  steps: [
    'Click Open a PDF. A two-page sample is loaded so you can try it first.',
    'Choose JPG or PNG and the resolution.',
    'Leave Pages empty for every page, or type pages such as 1-3, 5.',
    'Download each image, or all of them as a ZIP.',
  ],
  table: {
    caption: 'Resolution guide',
    head: ['Resolution', 'A Letter or A4 page becomes'],
    rows: [
      ['72 dpi', 'About 612 × 792 pixels: previews and thumbnails'],
      ['150 dpi', 'About 1275 × 1650 pixels: sharp on screens and in slides'],
      ['200 dpi', 'About 1700 × 2200 pixels: readable small print'],
      ['300 dpi', 'About 2550 × 3300 pixels: printing'],
    ],
  },
  faq: [
    ['Is my PDF uploaded?', 'No. Pages are rendered in this tab by pdf.js and saved as images by WebAssembly; the frame doing it is blocked from the network.'],
    ['JPG or PNG?', 'JPG makes much smaller files and suits pages with photos. PNG keeps text and line drawings perfectly sharp and is better for diagrams, slides and screenshots of text.'],
    ['Why do some fonts look different?', 'Most PDFs include their fonts and look exactly right. A PDF that relies on fonts it does not include is drawn with the closest font on your device, as in any PDF viewer.'],
    ['Can I convert a password-protected PDF?', 'Not directly. Open it with its password in a PDF reader and save a copy without protection first.'],
  ],
  related: ['compress-pdf', 'split-pdf', 'images-to-pdf', 'extract-images-from-pdf', 'pdf-to-png'],
  modules: ['/sandbox/pdfjs-boot.mjs'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How the pages are drawn',
    p: [
      'Pages are rendered by pdf.js, Mozilla’s PDF engine that Firefox uses to show PDFs, running inside this tab. Each page is drawn onto a canvas at the resolution you choose, on a white background, and saved as JPG or PNG by our own WebAssembly encoder. Fonts embedded in the PDF are used, so pages look as they do in a PDF reader. Images inside the PDF, including JPEG 2000 and JBIG2 scans, are decoded too.',
      'The resolution sets the pixel size: a page is 8.5 by 11 inches for Letter, so 150 dpi gives 1275 by 1650 pixels. Very large pages are scaled down to stay within what browsers can draw, about 30 megapixels per page.',
    ],
  },
  {
    h: 'Choosing pages',
    p: ['Leave the Pages box empty to convert every page. For long documents the first 20 pages are pre-selected so the tab stays quick; type a range to change that. Examples: 1-3, 5 or 8-last or last.'],
  },
  {
    h: 'Privacy',
    p: [
      'Online PDF-to-image converters upload the whole document. Here the PDF is opened by pdf.js inside a frame that is blocked from the network, the images are created in memory, and they are saved straight to your device. pdf.js is used under the Apache License 2.0; its licence files are served alongside it.',
    ],
  },
];
