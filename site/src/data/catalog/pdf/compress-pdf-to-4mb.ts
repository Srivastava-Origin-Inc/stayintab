import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'compress-pdf-to-4mb', crate: 'sit-pdf', ui: 'compress-pdf', variantOf: 'compress-pdf', modules: ['/sandbox/pdfjs-boot.mjs'], worker: true, preset: { target: 4000 },
  glyph: '4MB', hub: 'pdf', name: 'Compress PDF to 4 MB', h1: 'Compress a PDF to under 4 MB',
  title: 'Compress PDF to 4 MB: Fit Upload Limits, No Upload',
  description: 'Shrink a PDF to under 4 MB for application portals and email, at the best picture quality that fits. Text stays sharp. Runs in your browser.',
  blurb: 'Under 4 MB at the best quality that fits.', frameHeight: 1339,
  intro: 'Some portals and email services cap attachments at around 4 MB, and a few application forms set it as the limit per upload. A long scanned document, or a PDF with photos, often goes over. This tool finds the gentlest compression that brings the PDF under 4 MB, recompressing the pictures inside it only as much as needed, and leaves text, fonts and drawings untouched. It tells you plainly if the limit cannot be met.',
  steps: ['Open the PDF. A sample with large photos is loaded to try.', 'The 4 MB target is already set; the best fitting setting is found automatically.', 'Check the size, and compare the original and compressed pages side by side.', 'Download the compressed PDF.'],
  faq: [
    ['Why 4 MB and not 4096 KB?', 'This tool counts 1 MB as 1,000,000 bytes, slightly under the 1,048,576 some sites use, so a file it makes fits either way.'],
    ['Will the text still be sharp?', 'Yes. Text and vector drawings are not touched; only photos and scans inside the PDF are recompressed, and only as much as the limit needs.'],
    ['Is my PDF uploaded?', 'No. It is compressed in this tab.'],
  ],
  related: ['compress-pdf-to-5mb', 'compress-pdf-to-2mb', 'compress-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How the 4 MB target is reached', p: ['The tool works through a ladder of settings, from full-size pictures at high quality to smaller pictures at lower quality, and keeps the gentlest one under 4 MB. A 4 MB limit leaves room for good quality, so most documents keep their photos at full size and are only recompressed. The note under the result names the picture size and quality used.'] },
  { h: 'Email attachments', p: ['Mail services limit the whole message, not just the file, and encoding an attachment for email adds about a third to its size. A 4 MB PDF can therefore come close to a 5 or 6 MB message limit. If a message bounces, compress to a smaller target such as 2 MB.'] },
];
