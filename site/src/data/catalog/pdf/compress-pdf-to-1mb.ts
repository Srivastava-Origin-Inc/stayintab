import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'compress-pdf-to-1mb', crate: 'sit-pdf', ui: 'compress-pdf', variantOf: 'compress-pdf', modules: ['/sandbox/pdfjs-boot.mjs'], worker: true, preset: { target: 1000 },
  glyph: '1MB', hub: 'pdf', name: 'Compress PDF to 1 MB', h1: 'Compress a PDF to under 1 MB',
  title: 'Compress PDF to 1 MB: Fit Upload Limits, Best Quality, No Upload',
  description: 'Shrink a PDF to under 1 MB for portals and email, keeping the best picture quality that fits. Text stays sharp. Runs in your browser, no upload.',
  blurb: 'Under 1 MB at the best quality that fits.', frameHeight: 1293,
  intro: 'A 1 MB limit is one of the most common upload restrictions on government, bank, insurance and job application portals. Scanned documents and PDFs with photos often run to several megabytes. This tool tries its compression settings from gentlest to strongest and keeps the gentlest one that brings your PDF under 1 MB, so pictures are compressed no more than necessary while text, fonts and drawings stay exactly as they were. If a PDF cannot get under 1 MB, usually because its size is mostly text and fonts, it says so and gives you the smallest version possible.',
  steps: ['Open the PDF. A sample with large photos is loaded to try.', 'The 1 MB target is already set; the best fitting setting is found automatically.', 'Check the size and the setting used.', 'Download the compressed PDF.'],
  faq: [
    ['Why could my PDF not reach 1 MB?', 'Only pictures can be compressed. A long text-heavy PDF can be over 1 MB in fonts and text alone; split it with Split PDF, or remove pages you do not need.'],
    ['Will the text still be sharp?', 'Yes. Text and vector drawings are not touched; only photos and scans inside the PDF are recompressed.'],
    ['Is my PDF uploaded?', 'No. It is compressed in this tab.'],
  ],
  related: ['compress-pdf-to-2mb', 'compress-pdf-to-500kb', 'compress-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How the target is reached', p: ['The tool has a ladder of settings, from keeping pictures at full size with high quality down to small pictures at low quality. It first checks whether the strongest setting can reach 1 MB at all, then searches the ladder for the gentlest setting that fits, so it does not compress more than necessary. The result names the picture size and quality used.'] },
  { h: 'If it does not fit', p: ['A PDF whose size comes mostly from fonts, vector drawings or many pages of text cannot be squeezed much further, because those parts are already compact and are never degraded. The tool then says so and gives you the smallest version. Splitting the document into parts, removing pages, or scanning again in greyscale at a lower resolution are the usual ways forward.'], list: ['Text and vector graphics are never rasterised.', 'Links, bookmarks and form fields are kept.', 'Your PDF stays in your browser.'] },
];
