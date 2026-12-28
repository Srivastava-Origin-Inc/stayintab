import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'compress-pdf-to-500kb', crate: 'sit-pdf', ui: 'compress-pdf', variantOf: 'compress-pdf', modules: ['/sandbox/pdfjs-boot.mjs'], worker: true, preset: { target: 500 },
  glyph: '500K', hub: 'pdf', name: 'Compress PDF to 500 KB', h1: 'Compress a PDF to under 500 KB',
  title: 'Compress PDF to 500 KB: Smaller PDFs for Strict Upload Limits',
  description: 'Get a PDF under 500 KB for strict upload forms, at the best quality that fits. Shows the final size and setting. Private: runs in your browser.',
  blurb: 'Under 500 KB for strict portals.', frameHeight: 1293,
  intro: 'Some forms set a 500 KB limit per document, which is tight for scanned pages: a single page scanned in colour at 300 dpi can be larger than that. This tool searches its compression settings for the gentlest one that fits under 500 KB, scaling and recompressing the scans and photos inside the PDF only as much as needed. The result reports the final size and the picture size and quality used, and the document never leaves your device.',
  steps: ['Open the PDF.', 'The 500 KB target is already set; the best fitting setting is found automatically.', 'If it reports that 500 KB is not reachable, consider splitting the PDF or removing pages.', 'Download the compressed PDF.'],
  faq: [
    ['How many scanned pages fit in 500 KB?', 'Roughly three to eight pages of typical scans at readable quality, depending on how detailed and colourful they are. Greyscale scans fit more.'],
    ['Can I keep it readable?', 'The tool always uses the gentlest setting that fits. If text in scans becomes hard to read, scan in greyscale at 150 to 200 dpi, which compresses much better.'],
    ['Is my PDF uploaded?', 'No.'],
  ],
  related: ['compress-pdf-to-200kb', 'compress-pdf-to-1mb', 'compress-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How the target is reached', p: ['Starting from the gentlest setting that could work, the tool recompresses the scanned pages and photos inside the PDF at decreasing sizes and qualities until the whole file is under 500 KB, searching so that it needs only a few attempts. Everything else in the PDF, including text, is left unchanged. The note under the result explains what was done.'] },
  { h: 'Scanning documents to fit small limits', p: ['If you control the scan, 150 to 200 dpi in greyscale gives clean, readable pages at a fraction of the size of a 300 dpi colour scan. Phone scanner apps often produce very large PDFs; running them through this tool typically shrinks them five to ten times.'], list: ['One page per document is often what portals expect; use Split PDF if needed.', 'Check the downloaded file by zooming in before you upload it.', 'Your PDF is never uploaded.'] },
];
