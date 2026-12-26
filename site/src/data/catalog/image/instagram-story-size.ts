import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'instagram-story-size', crate: 'sit-image', ui: 'resize-image', variantOf: 'resize-image', preset: { size: 'Story or Reel' },
  glyph: '9:16', hub: 'image', name: 'Story and Reel size', h1: 'Resize images for Stories and Reels (1080 × 1920)',
  title: 'Instagram Story Size 1080x1920 (9:16): Resize Free, No Upload',
  description: 'Make any picture fit an Instagram, Facebook or TikTok story or Reel cover: 1080 × 1920, 9:16 vertical. Crop, resize and save in your browser.',
  blurb: '1080 × 1920 vertical, 9:16.', frameHeight: 1000,
  intro: 'Stories and Reels on Instagram and Facebook, and TikTok videos and covers, fill a phone screen standing up: 9:16, 1080 pixels wide by 1920 tall. A landscape or square photo shared as a story is either cropped hard or shown with bars above and below. Open your image here with the crop already set to 1080 × 1920, drag the tall box over the part to keep, and save it at exactly the size the apps use. The photo never leaves your device.',
  steps: [
    'Open an image. The crop is set to 1080 × 1920 (9:16).',
    'Drag the tall box over the part to keep; drag a corner to zoom in.',
    'Download, then add it to your story or use it as a Reel cover.',
  ],
  faq: [
    ['Where should text go?', 'Keep text and faces out of the top and bottom fifth of the picture, where the apps put your name, buttons and captions.'],
    ['Can I use a landscape photo?', 'Yes, but only a vertical slice of it fits. For a whole landscape photo, make a 9:16 picture with the photo in the middle using Photo collage.'],
    ['Is this the size for a Reel cover?', 'Yes. Reel covers are 1080 × 1920; the profile grid shows a cropped part from the middle, so keep the subject centred.'],
  ],
  related: ['resize-image', 'instagram-post-size', 'photo-collage'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Vertical sizes across apps',
    list: [
      'Instagram and Facebook Stories: 1080 × 1920.',
      'Instagram Reels and their covers: 1080 × 1920.',
      'TikTok videos and covers: 1080 × 1920.',
      'YouTube Shorts: 1080 × 1920.',
    ],
    p: ['All of them are 9:16, so one image made here works for every one of them.'],
  },
  {
    h: 'The safe zone',
    p: [
      'Apps draw over the top and bottom of a story: a progress bar and your name at the top, a reply box or caption at the bottom. In a 1920-pixel-tall image, keeping important things between about 250 and 1670 pixels from the top keeps them clear on most phones.',
    ],
  },
];
