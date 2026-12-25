import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'pdf-to-png', crate: 'sit-image', ui: 'pdf-to-jpg', variantOf: 'pdf-to-jpg', preset: { format: 'png' }, modules: ['/sandbox/pdfjs-boot.mjs'],
  glyph: 'PNG', hub: 'pdf', name: 'PDF to PNG', h1: 'Convert PDF to PNG images',
  title: 'PDF to PNG: Save PDF Pages as Sharp PNG Images, No Upload',
  description: 'Save each page of a PDF as a lossless PNG image at up to 300 dpi, for slides, documentation and diagrams. Runs in your browser, no upload.',
  blurb: 'Each page as a lossless PNG.', frameHeight: 760,
  intro: 'Save PDF pages as PNG images when sharpness matters more than file size: a page of a report for a slide deck, a diagram for documentation, or a chart for a wiki. PNG is lossless, so text edges and thin lines stay perfectly crisp, without the soft halos JPG adds around text. Pick the pages and the resolution, and download each page or all of them as a ZIP. Pages are drawn by pdf.js inside this tab; the PDF is not uploaded.',
  steps: ['Open a PDF. A two-page sample is loaded to try.', 'Choose the resolution: 150 dpi for screens, 300 dpi for print.', 'Leave Pages empty for all, or type pages such as 2-4.', 'Download each PNG, or all as a ZIP.'],
  faq: [
    ['PNG or JPG for PDF pages?', 'PNG for text, diagrams and slides, where sharp edges matter; JPG for pages that are mostly photos, where it makes files several times smaller.'],
    ['Why are the PNG files large?', 'Lossless images of whole pages at high resolution hold a lot of pixels. 150 dpi is usually enough for screens and slides.'],
    ['Is my PDF uploaded?', 'No. pdf.js draws the pages inside this tab, in a frame blocked from the network.'],
  ],
  related: ['pdf-to-jpg', 'split-pdf', 'compress-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Getting crisp images for slides', p: ['For a slide or document, 150 dpi is usually enough: a Letter page becomes 1275 pixels wide, wider than most slide layouts show it. Use 300 dpi only for print or when you will crop a small part of the page. To get just one diagram, convert its page and crop it with the Resize and crop tool.'] }, { h: "Turning a whole document into images", p: ["Converting every page of a long PDF at high resolution produces large files and takes a while, so long documents start with the first 20 pages selected. Type a range such as 21-40 to continue, or 1-last to do all of them. Each image is named after the PDF and its page number, for example report-page-7.png, so they sort in order in a folder or a ZIP. Pages that are mostly photos come out several times smaller as JPG; switch the format if size matters."] }
];
