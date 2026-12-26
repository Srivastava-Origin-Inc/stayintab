import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'linkedin-banner-size', crate: 'sit-image', ui: 'resize-image', variantOf: 'resize-image', preset: { size: 'LinkedIn banner' },
  glyph: 'in', hub: 'image', name: 'LinkedIn banner size', h1: 'Resize an image to LinkedIn banner size (1584 × 396)',
  title: 'LinkedIn Banner Size 1584x396: Crop and Resize, No Upload',
  description: 'Crop any picture to a 1584 × 396 LinkedIn background banner (4:1) and save it in your browser. Free, sharp, and your image is not uploaded.',
  blurb: '1584 × 396 background photo, 4:1.', frameHeight: 1000,
  intro: 'The background photo on a LinkedIn profile is a long strip, 1584 by 396 pixels, four times as wide as it is tall. Most photos are nowhere near that shape, so LinkedIn crops them, and its own cropper is small and fiddly. Open your picture here with the crop already set to 1584 × 396, slide the strip to the band you want, a skyline, a workspace, a pattern in your brand colours, and save it at the exact size. Your profile photo covers part of the left side, so the guide below explains what to keep clear. Nothing is uploaded.',
  steps: [
    'Open a wide picture. The crop is set to 1584 × 396 (4:1).',
    'Slide the strip up or down to the band you want, and zoom with a corner.',
    'Download as JPG and upload it under Edit background on your profile.',
  ],
  faq: [
    ['Why is part of my banner hidden?', 'Your round profile photo sits over the lower left of the banner, and on phones the banner is cropped at the sides. Keep words and logos in the middle and right.'],
    ['Is it the same for company pages?', 'Company page covers use a different size; check LinkedIn’s current help page for company pages before making one.'],
    ['What file size is allowed?', 'Up to 8 MB, as JPG or PNG. A 1584 × 396 JPEG is usually under 300 KB.'],
  ],
  related: ['resize-image', 'x-header-size', 'add-text-to-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'What makes a good banner',
    p: [
      'Something simple and wide: a landscape, a city, a desk, a texture or plain brand colours with one short line of text. Busy photos of people rarely work at 4:1, because heads end up cut off or tiny. If you add text, keep it large and on the right half.',
    ],
  },
  {
    h: 'Where the profile photo falls',
    p: [
      'On a computer the profile photo overlaps roughly the lower left quarter of the banner, and on phones the sides of the banner are trimmed. A picture whose interesting part is in the centre-right looks right everywhere.',
    ],
  },
];
