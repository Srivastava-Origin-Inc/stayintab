import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'jpg-to-png', crate: 'sit-image', ui: 'convert-image', variantOf: 'convert-image', preset: { to: 'png', from: 'jpeg' },
  glyph: 'J▸P', hub: 'image', name: 'JPG to PNG', h1: 'Convert JPG to PNG',
  title: 'JPG to PNG Converter: Free, Lossless Output, No Upload',
  description: 'Convert JPG photos to lossless PNG for editing, apps that need PNG, or adding transparency later. Batch convert and download as ZIP. No upload.',
  blurb: 'JPG to lossless PNG for editing.', frameHeight: 620,
  intro: 'Convert JPG or JPEG images to PNG when an app, template or website asks for PNG, or before editing a picture several times, since saving a JPG again and again loses a little quality each time while PNG does not. The PNG holds exactly the pixels of your JPG. It will not restore detail the JPG already lost, but it stops any further loss. Convert many at once; the files stay in your browser.',
  steps: ['Add JPG files, or drop them onto the tool. A sample JPG is loaded to try.', 'Each converts to PNG straight away.', 'Download each PNG, or all as a ZIP.'],
  faq: [
    ['Does converting JPG to PNG improve quality?', 'No. It keeps exactly what the JPG has. It is useful to stop further loss while editing, or when PNG is required.'],
    ['Why is the PNG so much bigger?', 'PNG is lossless, which takes more space for photos. For sharing, keep the JPG.'],
    ['Can it make the background transparent?', 'Not automatically; a JPG has no transparency to keep. The PNG has the same background as the photo.'],
  ],
  related: ['png-to-jpg', 'resize-image', 'png-to-ico'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'When PNG is required', p: ['Some sites and apps ask for PNG specifically: certain profile and avatar uploads, design templates, game and app asset pipelines, and documentation tools. Converting a JPG to PNG satisfies them without changing how the picture looks. The file is written in the smallest PNG type that holds it exactly, for example greyscale for black-and-white photos.'] }, { h: "Converting many images at once", p: ["Add or drop several JPG files and each becomes a PNG with the same name, ready to download one by one or together as a ZIP. Photos from phones are turned upright using their orientation tag before converting, so the PNG appears the right way up in every app, including those that ignore orientation tags. Location and camera details in the JPG are not copied into the PNG."] }
];
