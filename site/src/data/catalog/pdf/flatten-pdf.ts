import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'flatten-pdf', crate: 'sit-pdf', ui: 'fill-pdf-form', variantOf: 'fill-pdf-form', preset: { flatten: true }, modules: ['/sandbox/pdfjs-boot.mjs'],
  glyph: 'FLAT', hub: 'pdf', name: 'Flatten PDF', h1: 'Flatten a PDF form',
  title: 'Flatten PDF Form: Lock Filled Fields Into the Page, No Upload',
  description: 'Flatten a filled PDF form so the answers become part of the page and can no longer be edited, and look the same in every reader. Free, in your browser.',
  blurb: 'Lock form answers into the page.', frameHeight: 1180,
  intro: 'A filled-in PDF form keeps its answers in fields, which anyone can still change, and which some readers, printers and upload portals show blank or garbled. Flattening writes each answer onto the page itself, like printing and scanning but without losing sharpness, and removes the fields, so the document looks the same everywhere and cannot be edited by mistake. Open the form, check or finish the answers right on the page, and save: the Flatten option is already ticked. Use it before sending a signed form, uploading to a portal that rejects fillable PDFs, or archiving. The PDF stays in your browser.',
  steps: [
    'Open a filled or fillable PDF form. A sample form is loaded to try.',
    'Check the answers, or type the missing ones into the fields on the page.',
    'Save: with Flatten ticked, the answers become part of the page.',
  ],
  faq: [
    ['Can I undo flattening?', 'Not in the flattened file: the fields are gone. Keep the fillable copy if you might need to change answers.'],
    ['Why do some portals ask for flattened PDFs?', 'Their systems may read only what is drawn on the page, not form fields, and would see an empty form.'],
    ['Will accents and symbols survive?', 'Flattened answers are drawn with the standard PDF fonts, which cover Western European letters. The tool warns you about any character they cannot show.'],
  ],
  related: ['fill-pdf-form', 'sign-pdf', 'pdf-metadata'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Fields versus page content',
    p: [
      'In a fillable PDF, each answer lives in a form field: an interactive box laid over the page, with its own value and appearance. Readers draw those boxes themselves, which is why the same form can look different from one program to another, and why some programs print empty boxes. Flattening turns each answer into ordinary page content and removes the boxes, so what you see is exactly what everyone else sees.',
    ],
  },
  {
    h: 'When to flatten',
    list: [
      'Before emailing a completed form that should not be changed.',
      'Before uploading to a website that expects a plain PDF.',
      'Before archiving, so the record cannot drift.',
      'Not before you have checked every answer: flattening is final for that copy.',
    ],
    p: [],
  },
];
