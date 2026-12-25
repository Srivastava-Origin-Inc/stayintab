import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'crop-image', crate: 'sit-image', ui: 'resize-image', variantOf: 'resize-image', preset: { aspect: '1:1' },
  glyph: 'CROP', hub: 'image', name: 'Crop image', h1: 'Crop an image',
  title: 'Crop Image Online: Square, 4:5, 16:9 or Free, No Upload',
  description: 'Crop a photo to a square, 4:5, 16:9, 9:16 or any shape by dragging a box, then resize and save as JPG, PNG or WebP. Runs in your browser, no upload.',
  blurb: 'Drag a box to keep the part you want.', frameHeight: 1000,
  intro: 'Cut a photo down to the part that matters: a square for a profile picture or Instagram post, 4:5 portrait for feeds, 16:9 for YouTube thumbnails and slides, 9:16 for stories and reels, or any free shape. Drag the box over the area to keep and drag a corner to make it larger or smaller; the shape stays locked while you do. You can also rotate and flip the picture, choose the final size in pixels, and save as JPEG, PNG or WebP. The page opens with a square crop selected. Cropping happens in your browser, so the photo is never uploaded, and the saved copy leaves out location and camera details.',
  steps: ['Open a picture. A sample photo is loaded with a square crop to try.', 'Choose a shape: Free, Original, 1:1, 4:5, 3:2, 16:9 or 9:16, or a size preset such as Instagram portrait.', 'Drag the box to the part you want; drag a corner to resize it, or use the arrow keys.', 'Set the size if needed, choose the format and download.'],
  faq: [
    ['Does cropping reduce quality?', 'Cropping only removes pixels from the edges; the rest are kept. Saving as JPEG compresses again, so use quality 85 or more, or PNG, for the sharpest result. Enlarging a small crop beyond its own size makes it soft.'],
    ['How do I crop a circle for a profile picture?', 'Crop to a square: profile pictures on almost every site are uploaded square and shown as a circle by the site itself.'],
    ['Is my photo uploaded?', 'No. It is cropped in this tab.'],
  ],
  related: ['resize-image', 'rotate-image', 'compress-image', 'flip-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Common crop shapes', list: ['1:1 square: profile pictures, Instagram and Facebook posts, product thumbnails.', '4:5 portrait: the tallest picture Instagram shows in the feed.', '16:9: YouTube thumbnails, presentations, desktop wallpapers and video frames.', '9:16: stories, reels, TikTok and phone wallpapers.', '3:2: the shape of most camera photos and standard 4 × 6 inch prints.'], p: ['The “Size for…” list sets both the shape and the pixel size for common destinations, so a crop for a YouTube thumbnail comes out at exactly 1280 × 720.'] },
  { h: 'Cropping well', p: ['Crop to the subject, leaving a little space in the direction a person is looking or moving. For people, avoid cutting at joints such as knees and elbows. When a photo will be shown as a circle, keep the face in the middle of the square with some room above the head. The crop box shows thirds lines to help place the subject off-centre, which often looks more natural.'] },
  { h: 'Size and quality', p: ['After cropping, the picture keeps the pixels inside the box. If you also choose a smaller size, it is shrunk with Lanczos resampling for sharp detail. Enlarging a small crop cannot add detail, so the tool says when the result is larger than the cropped area. The saved file leaves out location and camera data.'] },
];
