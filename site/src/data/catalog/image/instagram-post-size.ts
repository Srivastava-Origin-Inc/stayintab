import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'instagram-post-size', crate: 'sit-image', ui: 'resize-image', variantOf: 'resize-image', preset: { size: 'Instagram portrait' },
  glyph: 'IG', hub: 'image', name: 'Instagram post size', h1: 'Resize photos for Instagram posts (1080 × 1350)',
  title: 'Instagram Post Size 1080x1350: Resize Without Cropping Surprises',
  description: 'Crop and resize photos to Instagram post sizes, 1080 × 1350 portrait or 1080 × 1080 square, so the app does not crop them for you. Free, no upload.',
  blurb: '1080 × 1350 portrait or 1080 square.', frameHeight: 1000,
  intro: 'Instagram feed posts are 1080 pixels wide, and the tallest shape it allows is 4:5 portrait, 1080 × 1350, which takes up the most space in the feed. Square, 1080 × 1080, is the classic alternative. Upload a photo of another shape and Instagram crops it to fit, often cutting off heads or text. Open the photo here, with the crop already set to 4:5 portrait, choose square from the size list if you prefer, drag the box to frame it, and save a file the app will not need to change. Your photos stay on your device, and the saved copy leaves out the location data phones record.',
  steps: [
    'Open a photo. The crop is set to 1080 × 1350 (4:5).',
    'For a square post, pick Instagram square in the size list.',
    'Drag the box to frame the shot, then download as JPG.',
  ],
  faq: [
    ['Does Instagram compress my photo anyway?', 'Yes, every upload is recompressed. Starting at exactly 1080 pixels wide avoids an extra resize on top, which is what makes many uploads look soft.'],
    ['Which shape gets the most attention?', '4:5 portrait fills more of the screen than square or landscape as people scroll, so it is the usual choice for photos.'],
    ['Will my carousel photos match?', 'Every photo in a carousel takes the shape of the first one. Crop them all to the same size here first.'],
  ],
  related: ['resize-image', 'instagram-story-size', 'photo-collage', 'remove-exif'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Instagram feed sizes',
    list: [
      'Portrait 4:5: 1080 × 1350 pixels.',
      'Square 1:1: 1080 × 1080 pixels.',
      'Landscape: 1080 wide, from 1.91:1 (1080 × 566) upwards.',
    ],
    p: ['Instagram has changed how the profile grid previews posts over time; keep the subject near the middle so it survives any preview crop.'],
  },
  {
    h: 'Keeping location private',
    p: [
      'Phone photos carry the GPS position where they were taken. Instagram removes it from what other people see, but it still receives it. Images saved from this page are written from the pixels alone, so they carry no location, camera or date information at all.',
    ],
  },
  {
    h: 'Several photos at once',
    p: [
      'This page works on one photo at a time so you can frame each one. For a batch that only needs to be made smaller, Compress image takes many files and can cap the width at 1080 pixels.',
    ],
  },
];
