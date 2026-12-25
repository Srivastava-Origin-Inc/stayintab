import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'avif-to-jpg', crate: 'sit-image', ui: 'convert-image', variantOf: 'convert-image', preset: { to: 'jpeg', from: 'png' },
  glyph: 'A▸J', hub: 'image', name: 'AVIF to JPG', h1: 'Convert AVIF to JPG',
  title: 'AVIF to JPG Converter: Open AVIF Images Anywhere, No Upload',
  description: 'Convert AVIF images to JPG so they open in any app, editor or upload form. Uses your browser’s own AVIF decoder; nothing is uploaded.',
  blurb: 'AVIF images to JPG that opens anywhere.', frameHeight: 620,
  intro: 'AVIF is a new, very compact image format used by many websites and some phones, but plenty of editors, office apps and upload forms cannot open it yet. Convert AVIF to JPG to use those images anywhere. The tool uses the AVIF decoder already built into current Chrome, Edge, Firefox and Safari, then writes a standard JPG at the quality you choose. Images stay on your device.',
  steps: ['Add AVIF files, or drop them onto the tool. (The sample is a PNG, since browsers cannot create AVIF files to demonstrate with.)', 'Set the JPG quality and the colour for transparent areas.', 'Download each JPG, or all as a ZIP.'],
  faq: [
    ['Which browsers can convert AVIF?', 'Current versions of Chrome, Edge and Firefox, and Safari 16.4 and later, can open AVIF, so the tool works in all of them.'],
    ['Will the JPG be bigger than the AVIF?', 'Usually, since AVIF compresses better than JPG. That is the cost of a format every app understands.'],
    ['Are my images uploaded?', 'No. Decoding and conversion happen in this tab.'],
  ],
  related: ['webp-to-jpg', 'compress-image', 'png-to-jpg'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Where AVIF files come from', p: ['AVIF is based on the AV1 video codec and is about half the size of a comparable JPG, so image services and some websites now serve pictures as AVIF, and some cameras and phones can save it. Right-click saves from those sites produce .avif files. Converting to JPG makes them usable in Word, PowerPoint, older photo editors and upload forms that only list JPG and PNG.'] }, { h: "If an AVIF file will not open", p: ["Very old browser versions cannot read AVIF; update the browser and try again. A file named .avif that came from a camera may actually be HEIF with a different codec, which only Safari can open. Animated AVIF files convert to a still image of their first frame. The tool lists any file it could not read, so the rest of a batch still converts."] }
];
