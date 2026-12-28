import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'compress-pdf-to-50kb', crate: 'sit-pdf', ui: 'compress-pdf', variantOf: 'compress-pdf', modules: ['/sandbox/pdfjs-boot.mjs'], worker: true, preset: { target: 50 },
  glyph: '50K', hub: 'pdf', name: 'Compress PDF to 50 KB', h1: 'Compress a PDF to under 50 KB',
  title: 'Compress PDF to 50 KB: The Smallest PDF a Form Allows, Free',
  description: 'Get a PDF under 50 KB for the strictest upload limits, at the best quality that fits, and see honestly when a scan cannot get that small. No upload.',
  blurb: 'Under 50 KB for the tightest limits.', frameHeight: 1293,
  intro: 'A 50 KB limit is the tightest you will meet, usually for one small document such as a signed declaration, a caste or income certificate, or a fee receipt. A text PDF made on a computer fits easily. A scanned page can too, but only if it is in greyscale, cropped and not too detailed. This tool tries its settings from gentlest to strongest and keeps the first that comes in under 50 KB. When the limit is out of reach it says so and shows the smallest size it managed, rather than handing you an unreadable file. Your document stays in your browser.',
  steps: ['Open the PDF, or drop it on the box.', 'The 50 KB target is already set; the best setting that fits is found for you.', 'Zoom into the result: at 50 KB, check that small print is still readable.', 'Download it, or prepare the scan as described below and try again.'],
  faq: [
    ['Can a scanned page really fit in 50 KB?', 'Often, yes: a one-page greyscale scan at 150 dpi, cropped to the paper, usually fits. A colour photo of a page, or several pages, usually do not.'],
    ['The text is blurry at 50 KB. What can I do?', 'Rescan rather than compress harder: greyscale, 150 dpi, bright even light, cropped tight. If the form accepts it, a PDF typed and saved from a word processor keeps sharp text at any size.'],
    ['Is my document uploaded?', 'No. It is compressed in this tab.'],
  ],
  related: ['compress-pdf-to-100kb', 'grayscale-pdf', 'compress-image-to-50kb'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'What fits in 50 KB', p: ['Text drawn as letters takes almost no space, so a typed, digital PDF of several pages can be under 50 KB. A scan is a picture: one greyscale page at a modest resolution can fit, while a colour page or a photo taken with a phone usually cannot without becoming hard to read. The tool tells you which case you are in.'] },
  { h: 'Preparing a document for a 50 KB limit', p: ['Most of the size comes from how the page was scanned.'], list: ['Turn the scan to greyscale first with Grayscale PDF; colour roughly triples the size.', 'Scan at 150 dpi; 300 dpi is four times the pixels.', 'Crop to the paper and keep only the page that was asked for.', 'Check the result at full size before you submit it.'] },
];
