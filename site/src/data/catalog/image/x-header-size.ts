import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'x-header-size', crate: 'sit-image', ui: 'resize-image', variantOf: 'resize-image', preset: { size: 'X / Twitter header' },
  glyph: 'X', hub: 'image', name: 'X (Twitter) header size', h1: 'Resize an image to X (Twitter) header size (1500 × 500)',
  title: 'X / Twitter Header Size 1500x500: Resize and Crop, No Upload',
  description: 'Crop and resize a picture to a 1500 × 500 X (Twitter) header, 3:1, and save it in your browser, sharp and ready to upload. Nothing is uploaded here.',
  blurb: '1500 × 500 header, 3:1.', frameHeight: 1000,
  intro: 'The header across the top of an X profile, formerly Twitter, is 1500 by 500 pixels, three times as wide as it is tall. Upload something else and the app crops it with a small preview that is easy to get wrong. Open your picture here with the crop already set to 1500 × 500, drag the strip over the part you want and save it at exactly that size, so it goes up unchanged. The profile picture overlaps the lower left, and the top and bottom are trimmed on some screens; the guide below shows what to keep clear. The image stays on your device.',
  steps: [
    'Open a picture. The crop is set to 1500 × 500 (3:1).',
    'Drag the strip to the part to keep; zoom with a corner.',
    'Download, then choose Edit profile and change the header on X.',
  ],
  faq: [
    ['Why does my header look cropped on a phone?', 'X trims the top and bottom of the header on some screens. Keep text and faces in the middle band.'],
    ['What about images in posts?', 'Pictures in posts show best at 16:9, such as 1600 × 900. Choose X / Twitter post image in the size list.'],
    ['JPG or PNG?', 'JPG for photos; PNG for flat graphics and text, which stay crisper.'],
  ],
  related: ['resize-image', 'linkedin-banner-size', 'youtube-thumbnail-size'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'X image sizes',
    list: [
      'Header: 1500 × 500 pixels (3:1).',
      'Profile picture: 400 × 400 pixels, shown as a circle.',
      'Post images: 1600 × 900 pixels (16:9) show without cropping in the timeline.',
    ],
    p: [],
  },
  {
    h: 'Designing for the circle and the crop',
    p: [
      'The round profile picture covers part of the header’s lower left, and the strip is shown shorter on some phones. A wide scene with its subject a little right of centre, or a simple pattern with a short line of text in the middle, survives every layout.',
    ],
  },
];
