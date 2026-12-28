import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'compress-pdf-to-200kb', crate: 'sit-pdf', ui: 'compress-pdf', variantOf: 'compress-pdf', modules: ['/sandbox/pdfjs-boot.mjs'], worker: true, preset: { target: 200 },
  glyph: '200K', hub: 'pdf', name: 'Compress PDF to 200 KB', h1: 'Compress a PDF to under 200 KB',
  title: 'Compress PDF to 200 KB: Very Small PDFs for Forms, No Upload',
  description: 'Make a PDF smaller than 200 KB for strict application portals, at the best quality that fits, or see the smallest possible size. No upload.',
  blurb: 'Under 200 KB for the strictest forms.', frameHeight: 1293,
  intro: 'Exam, admission and recruitment portals sometimes limit each document to 200 KB: a certificate, a mark sheet, a caste or income certificate, a proof of address. That is achievable for one or two scanned pages if the scans are compressed carefully. This tool finds the gentlest of its settings that fits under 200 KB, so the document stays as readable as the limit allows, and tells you plainly if the limit cannot be met. Your certificates are processed in your browser and never uploaded.',
  steps: ['Open the PDF of your document.', 'The 200 KB target is already set; the best fitting setting is found automatically.', 'Zoom into the downloaded file to check it is still readable.', 'If not, crop margins or scan in greyscale and try again.'],
  faq: [
    ['Why is my one-page scan still over 200 KB?', 'Very large or very detailed colour scans may need more. Rescan in greyscale at 150 to 200 dpi, or crop to the document’s edges, then try again.'],
    ['Can I compress a photo of a document instead?', 'Yes: use Images to PDF to make the PDF, then compress it here, or use Compress image to 100 KB if the form accepts JPG.'],
    ['Is my document uploaded?', 'No.'],
  ],
  related: ['compress-pdf-to-500kb', 'compress-pdf-to-100kb', 'images-to-pdf', 'compress-image-to-100kb'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How the target is reached', p: ['The tool tries its strongest setting first to see whether 200 KB is reachable, then searches for the gentlest setting that still fits, recompressing pictures inside the PDF as little as possible. If the limit cannot be met, it tells you, and you can download the smallest version it produced to see how close it came.'] },
  { h: 'Making a small, readable certificate', p: ['Crop the scan to the paper edges, scan or photograph in good light so the background is white rather than grey, and prefer greyscale. A one-page certificate prepared this way fits comfortably under 200 KB while staying sharp enough to read every word. Photos of documents taken at an angle compress worse than flat scans.'], list: ['Text in digital PDFs is untouched and always stays sharp.', 'For JPG uploads, use Compress image to 100 KB instead.', 'Your certificates stay in your browser.'] },
];
