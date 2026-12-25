import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'rotate-pdf', crate: 'sit-pdf', ui: 'organize-pdf', variantOf: 'organize-pdf', preset: { focus: 'rotate' }, modules: ['/sandbox/pdfjs-boot.mjs'],
  glyph: 'PDF↻', hub: 'pdf', name: 'Rotate PDF', h1: 'Rotate PDF pages',
  title: 'Rotate PDF: Turn Sideways Pages and Save, Free, No Upload',
  description: 'Rotate one page or every page of a PDF by 90 or 180 degrees and save it that way permanently. Page thumbnails, no quality loss, no upload.',
  blurb: 'Turn sideways pages, save permanently.', frameHeight: 900,
  intro: 'Scans and phone-made PDFs often come out with pages sideways or upside down. Rotate just the pages that need it, or every page at once, and save the PDF so it opens the right way up for everyone, in every PDF reader. You see each page as a thumbnail, so there is no guessing which page is which. Rotation is stored in the PDF without re-rendering anything, so text stays sharp and selectable. The file stays in your browser.',
  steps: ['Open the PDF. A sample is loaded to try.', 'Click ↻ (right) or ↺ (left) on each sideways page, or use Rotate all.', 'Click Download PDF.'],
  faq: [
    ['Will the rotation stay when I send the file?', 'Yes. It is saved in the PDF itself, not just in your viewer, so everyone sees the pages the right way up.'],
    ['Does rotating reduce quality?', 'No. Nothing is redrawn or recompressed; the PDF just records which way up each page should be shown.'],
    ['Is my PDF uploaded?', 'No. Everything happens in this tab.'],
  ],
  related: ['organize-pdf', 'compress-pdf', 'sign-pdf', 'crop-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Rotating only some pages', p: ['Use the per-page buttons for a document that mixes portrait and landscape pages, such as a report with wide tables, so only those pages turn. Rotate all is for scans that came out wrong as a whole. Each thumbnail shows its new angle, and the number under it notes the rotation, so you can check every page before downloading. You can also delete or reorder pages in the same step.'] }, { h: 'Why rotation sometimes does not stick', p: ['Rotating in a PDF viewer usually only changes how that viewer shows the file this time; it is not saved, so the next person sees it sideways again. This tool saves the rotation into the PDF itself, which every reader respects.'] }
];
