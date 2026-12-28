import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'compress-pdf-to-2mb', crate: 'sit-pdf', ui: 'compress-pdf', variantOf: 'compress-pdf', modules: ['/sandbox/pdfjs-boot.mjs'], worker: true, preset: { target: 2000 },
  glyph: '2MB', hub: 'pdf', name: 'Compress PDF to 2 MB', h1: 'Compress a PDF to under 2 MB',
  title: 'Compress PDF to 2 MB: Fit Upload Limits, No Upload',
  description: 'Shrink a PDF to under 2 MB for application portals and email, at the best picture quality that fits. Text stays sharp. Runs in your browser.',
  blurb: 'Under 2 MB at the best quality that fits.', frameHeight: 1293,
  intro: 'A 2 MB limit is common on immigration, visa, university and government portals, often per document. Scans of passports, transcripts and bank statements from a phone or office scanner easily run to 5 or 10 MB. This tool tries its settings from gentlest to strongest and keeps the gentlest one that brings your PDF under 2 MB, so pictures are compressed no more than needed while text, fonts and drawings stay exactly as they were. If the file cannot get under 2 MB, it says so and gives you the smallest version.',
  steps: ['Open the PDF. A sample with large photos is loaded to try.', 'The 2 MB target is already set; the best fitting setting is found automatically.', 'Check the size, and compare the original and compressed pages side by side.', 'Download the compressed PDF.'],
  faq: [
    ['How many scanned pages fit in 2 MB?', 'Typically 10 to 30 pages of document scans at good readable quality, depending on colour and detail. Greyscale scans fit far more.'],
    ['Will the text still be sharp?', 'Yes. Text and vector drawings are not touched; only photos and scans inside the PDF are recompressed, and only as much as the limit needs.'],
    ['Is my PDF uploaded?', 'No. It is compressed in this tab.'],
  ],
  related: ['compress-pdf-to-5mb', 'compress-pdf-to-1mb', 'compress-pdf', 'compress-pdf-to-4mb'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Getting documents under 2 MB', p: ['The tool first checks whether its strongest setting can reach 2 MB, then searches for the gentlest setting that fits, so photos and scans are compressed as little as possible. Text, fonts, vector drawings, links and bookmarks are kept exactly as they were. The result shows the size before and after, and both files side by side, scrolling together, zoomed in on the part of page 1 with the most detail.'] },
  { h: 'When a portal says “2 MB per file”', p: ['If the portal accepts several files, splitting a long document into parts often gives better quality than compressing all of it hard. For scans you make yourself, 200 dpi greyscale is usually readable and small. Check the downloaded PDF by zooming in on small print, such as passport numbers and dates, before you upload it.'], list: ['Password-protected PDFs need unlocking first.', 'Your documents stay in your browser.'] },
];
