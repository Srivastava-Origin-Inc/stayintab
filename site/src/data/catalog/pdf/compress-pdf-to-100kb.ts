import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'compress-pdf-to-100kb', crate: 'sit-pdf', ui: 'compress-pdf', variantOf: 'compress-pdf', modules: ['/sandbox/pdfjs-boot.mjs'], worker: true, preset: { target: 100 },
  glyph: '100K', hub: 'pdf', name: 'Compress PDF to 100 KB', h1: 'Compress a PDF to under 100 KB',
  title: 'Compress PDF to 100 KB: For Exam and Job Portal Uploads, Free',
  description: 'Make a PDF smaller than 100 KB for application portals that allow no more, at the best quality that fits. Says plainly if it cannot. No upload.',
  blurb: 'Under 100 KB for portal uploads.', frameHeight: 1293,
  intro: 'Exam, recruitment, scholarship and government portals often cap each document at 100 KB: an ID proof, a certificate, a signed declaration, a mark sheet. A digital PDF made from a word processor is usually far below that already; a scan is not, because each page is a photo. This tool tries its compression settings from gentlest to strongest and keeps the first one that comes in under 100 KB, so the document stays as readable as the limit allows. If 100 KB cannot be reached, it says so and shows how close it got. The document is compressed in your browser and never uploaded.',
  steps: ['Open the PDF of your document, or drop it on the box.', 'The 100 KB target is already set; the best setting that fits is found for you.', 'Zoom into the result to check every word is readable.', 'Download it, or follow the tips below if 100 KB was out of reach.'],
  faq: [
    ['How many pages fit in 100 KB?', 'For scans, usually one page, sometimes two if they are mostly white and in greyscale. A text PDF made on a computer can hold dozens of pages in 100 KB, because its text is stored as letters, not as a picture.'],
    ['It says 100 KB cannot be reached. What now?', 'Scan again in greyscale at 150 dpi, crop to the edges of the paper, and remove blank pages. A photo of a document taken at an angle in dim light compresses much worse than a flat, bright scan.'],
    ['Will the portal accept the compressed file?', 'It is an ordinary PDF that opens in every reader. Check the portal’s other rules too: some also ask for a page size or a file name.'],
    ['Is my document uploaded?', 'No. It is compressed in this tab.'],
  ],
  related: ['compress-pdf-to-200kb', 'compress-pdf-to-50kb', 'compress-image-to-100kb'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Why scans are hard to fit in 100 KB', p: ['A scanned page is a photograph of paper. At 300 dpi in colour, one A4 page is millions of pixels, and even well compressed it can weigh a megabyte. To reach 100 KB the picture must be made smaller and compressed harder, which is why the tool looks for the gentlest setting that fits rather than always using the strongest one.'] },
  { h: 'Getting a clear document under 100 KB', p: ['Prepare the scan before compressing it: it makes more difference than any setting.'], list: ['Scan in greyscale, not colour, at 150 to 200 dpi.', 'Crop to the edges of the paper so no table or floor is in the picture.', 'Use good, even light so the paper comes out white, not grey.', 'Delete pages the portal did not ask for, with Delete PDF pages.', 'If the portal accepts JPG, Compress image to 100 KB may give a sharper result for a single page.'] },
];
