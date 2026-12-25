import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'webp-to-png', crate: 'sit-image', ui: 'convert-image', variantOf: 'convert-image', preset: { to: 'png', from: 'webp' },
  glyph: 'W▸P', hub: 'image', name: 'WebP to PNG', h1: 'Convert WebP to PNG',
  title: 'WebP to PNG Converter: Free, Keeps Transparency, No Upload',
  description: 'Convert WebP images saved from websites into PNG files that every app opens, keeping transparency. Batch convert, download as ZIP, no upload.',
  blurb: 'WebP from websites to PNG, transparency kept.', frameHeight: 620,
  intro: 'Images saved from websites are often WebP, which some editors, office apps and upload forms still reject. Convert them to PNG, which opens everywhere and keeps transparent backgrounds, so a logo or icon saved from a site stays cut out. PNG is lossless, so nothing more is lost in the conversion. Convert one file or many and download them together as a ZIP; the images stay in your browser.',
  steps: ['Add your WebP files, or drop them onto the tool. A sample WebP is loaded to try.', 'Each converts to PNG straight away.', 'Download each PNG, or all of them as a ZIP.'],
  faq: [
    ['Does WebP to PNG keep transparency?', 'Yes. PNG supports transparency, so transparent areas in the WebP stay transparent.'],
    ['Why is the PNG bigger than the WebP?', 'WebP is usually lossy and very compact; PNG is lossless. If size matters more than editing, convert to JPG instead.'],
    ['Are my images uploaded?', 'No. The conversion runs in this tab, in a frame that cannot reach the network.'],
  ],
  related: ['webp-to-jpg', 'compress-image', 'resize-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Why websites use WebP', p: ['WebP is a format from Google that makes images smaller than JPG and PNG, so many sites, including large shops and news sites, serve their pictures as WebP. When you save one, you get a .webp file that older editors, some office apps and many upload forms do not accept. PNG is the safe choice when you want to edit the image or keep its transparency; it opens in every app.'] }, { h: "Converting many images at once", p: ["Add as many WebP files as you like, or drop a whole selection onto the tool. Each one is converted in turn and gets its own Download button, and “Download all as ZIP” saves them in a single file with the same names and a .png extension. Animated WebP files are converted to a still PNG of their first frame. If a file will not open, it may not be a real WebP despite its name; the tool says which files it could not read."] }
];
