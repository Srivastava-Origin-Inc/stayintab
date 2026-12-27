import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'compress-pdf-to-5mb', crate: 'sit-pdf', ui: 'compress-pdf', variantOf: 'compress-pdf', modules: ['/sandbox/pdfjs-boot.mjs'], worker: true, preset: { target: 5000 },
  glyph: '5MB', hub: 'pdf', name: 'Compress PDF to 5 MB', h1: 'Compress a PDF to under 5 MB',
  title: 'Compress PDF to 5 MB: Fit Upload Limits, No Upload',
  description: 'Shrink a PDF to under 5 MB for application portals and email, at the best picture quality that fits. Text stays sharp. Runs in your browser.',
  blurb: 'Under 5 MB at the best quality that fits.', frameHeight: 1068,
  intro: '5 MB is one of the most common upload limits, used by job sites, insurance and bank portals, school applications and many email services. Phone-scanned PDFs and documents with photos often exceed it. This tool tries its compression settings and keeps the gentlest one that fits under 5 MB, so photos and scans keep as much quality as the limit allows, while text, fonts and drawings are left exactly as they were.',
  steps: ['Open the PDF. A sample with large photos is loaded to try.', 'The 5 MB target is already set; the best fitting setting is found automatically.', 'Check the size, and compare the original and compressed pages side by side.', 'Download the compressed PDF.'],
  faq: [
    ['My PDF is 30 MB. Can it get under 5 MB?', 'Usually, if most of its size is photos or scans. A PDF that is large because of many pages of text and fonts cannot shrink much; split it with Split PDF instead.'],
    ['Will the text still be sharp?', 'Yes. Text and vector drawings are not touched; only photos and scans inside the PDF are recompressed, and only as much as the limit needs.'],
    ['Is my PDF uploaded?', 'No. It is compressed in this tab.'],
  ],
  related: ['compress-pdf-to-2mb', 'compress-pdf', 'split-pdf', 'compress-pdf-to-4mb'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How the 5 MB target is reached', p: ['The tool tries its settings and keeps the gentlest one that brings the file under 5 MB. Only the photos and scans inside the PDF are recompressed, and very large ones are scaled down only if needed. Everything else, including text and form fields, is left as it was, so the result reads and prints like the original.'] },
  { h: 'Large scanned documents', p: ['Scanner apps on phones often save every page as a large colour photo, so a 20-page document can reach 50 MB. Most of that is detail no one needs to read the page, and the tool can usually bring it under 5 MB with little visible change. Zoom in on the side-by-side view to check fine print before sending.'], list: ['Text in digital PDFs is never turned into pictures.', 'If the limit cannot be met, the smallest version is offered.', 'Nothing is uploaded.'] },
];
