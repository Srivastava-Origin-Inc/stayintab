import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'youtube-thumbnail-size', crate: 'sit-image', ui: 'resize-image', variantOf: 'resize-image', preset: { size: 'YouTube thumbnail' },
  glyph: 'YT', hub: 'image', name: 'YouTube thumbnail size', h1: 'Resize an image to YouTube thumbnail size (1280 × 720)',
  title: 'YouTube Thumbnail Size 1280x720: Resize and Crop, No Upload',
  description: 'Crop and resize any image to a 1280 × 720 YouTube thumbnail (16:9) and save it as JPG or PNG under 2 MB. Free, in your browser, nothing uploaded.',
  blurb: '1280 × 720, 16:9, under 2 MB.', frameHeight: 1000,
  intro: 'YouTube shows custom thumbnails at 16:9, and recommends 1280 by 720 pixels, at least 640 pixels wide, under 2 MB, as JPG, PNG or GIF. Open a frame grab, a photo or a design here and the crop box is already set to 1280 × 720: drag it over the part that tells the story, usually a face and a few words of text, and download. The result is sharp because shrinking uses the same Lanczos method photo editors use, and JPEG at quality 85 keeps even busy designs well under the 2 MB limit. Your image is never uploaded.',
  steps: [
    'Open your image. The crop is already set to 1280 × 720.',
    'Drag the box to frame the subject; drag a corner to zoom in.',
    'Choose JPG for photos or PNG for flat graphics, and download.',
    'Upload it in YouTube Studio under Thumbnail.',
  ],
  faq: [
    ['Why does my thumbnail look blurry on YouTube?', 'Usually because the source was smaller than 1280 × 720 and was enlarged. Start from a larger image or a full-resolution frame grab; this page shows the source size next to the file name.'],
    ['What if my design is a different shape?', 'YouTube crops or letterboxes anything that is not 16:9. Cropping it here first means you choose what stays.'],
    ['Can I add text?', 'Use Add text to image after resizing, then come back here if you change the size.'],
  ],
  related: ['resize-image', 'add-text-to-image', 'x-header-size', 'video-to-gif'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'YouTube thumbnail rules',
    list: [
      'Size: 1280 × 720 pixels recommended; at least 640 pixels wide.',
      'Shape: 16:9, the same as the video player.',
      'File: JPG, PNG or GIF, under 2 MB.',
      'Custom thumbnails need a verified YouTube account.',
    ],
    p: [],
  },
  {
    h: 'Thumbnails that get clicked',
    p: [
      'Thumbnails are seen small, often under 200 pixels wide on a phone. A close-up face, strong contrast and at most three or four large words read at that size; fine detail and long titles do not. Keep important things away from the bottom right corner, where YouTube puts the video length.',
    ],
  },
  {
    h: 'From a frame of your video',
    p: [
      'Pause the video at the frame you want and take a screenshot, or export a still from your editor at full resolution. A 1080p frame is 1920 × 1080, already 16:9, so it shrinks to 1280 × 720 without cropping anything.',
    ],
  },
];
