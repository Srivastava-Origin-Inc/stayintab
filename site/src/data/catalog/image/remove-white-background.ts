import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'remove-white-background', crate: 'sit-image', ui: 'remove-background', variantOf: 'remove-background', preset: { mode: 'plain', ai: false },
  glyph: 'W✕', hub: 'image', name: 'Remove white background', h1: 'Remove white background from an image',
  title: 'Remove White Background: Make White Transparent, Free, No Upload',
  description: 'Make the white background of a logo, icon or product photo transparent and download a PNG. Adjustable tolerance and clean edges. Runs in your browser.',
  blurb: 'White to transparent for logos and icons.', frameHeight: 1000,
  intro: 'Logos and icons are often sent as JPG or PNG files on a white box, which looks wrong on a coloured slide, website header or T-shirt mock-up. Remove the white and save a transparent PNG. The background is removed from the edges inward, so white inside the design, such as the middle of a letter or a white highlight, stays unless you ask otherwise, and the edge pixels are cleaned of their white tint so there is no light halo on dark backgrounds.',
  steps: ['Open the image. A sample is loaded to try.', 'Leave the colour on Auto, or click the white area to pick it exactly.', 'Raise the tolerance until no white specks remain around the edges.', 'Download the transparent PNG.'],
  faq: [
    ['Why does white inside my logo stay?', 'Only background connected to the edges is removed, so white parts of the design are kept. Tick “Also inside shapes” to remove every white area, for example the inside of an O.'],
    ['Why is there a faint white edge?', 'JPG compression blurs edges into the white. Raise the tolerance slightly; the tool also removes white tint from semi-transparent edge pixels.'],
    ['Is my image uploaded?', 'No. It is processed in this tab.'],
  ],
  related: ['remove-background', 'png-to-ico', 'convert-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'White backgrounds in JPG files', p: ['JPG cannot store transparency, so logos sent as JPG always have a background, and compression adds faint grey and coloured specks to the white near edges. The tolerance setting decides how far from pure white a pixel may be and still be removed: around 20 to 40 suits most JPG logos. If a pale part of the design starts to disappear, lower it, or click the exact background colour.'] }, { h: 'After removing the white', p: ['Save as PNG to keep the transparency. To check the edges, choose a dark colour in the background selector and look for a light fringe; if there is one, raise the tolerance a little. The PNG can then go into slides, websites, print mock-ups, or Convert image to make a favicon or a WebP.'] }
];
