import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'resize-image',
  crate: 'sit-image',
  glyph: '⤡',
  hub: 'image',
  name: 'Resize and crop image',
  h1: 'Resize and crop images',
  title: 'Resize and Crop Images Online, Free and Private',
  description: 'Resize images to exact pixels or a percentage, crop to 1:1, 4:5 or 16:9, rotate and flip, with presets for Instagram, YouTube and more. No upload.',
  blurb: 'Exact pixels, crop shapes, rotate, social sizes.',
  frameHeight: 1000,
  intro: 'Change the size of a picture, crop it to the shape you need, rotate it or flip it, and save it as JPEG, PNG or WebP. Drag the crop box over the part you want to keep, or pick a shape such as square, 4:5 portrait or 16:9 widescreen. Choose the size in pixels, as a percentage, or from presets for Instagram posts and stories, YouTube thumbnails, LinkedIn and Facebook banners, profile photos and passport photos. Shrinking uses Lanczos resampling, the method photo editors use, so edges and text stay sharp. The picture never leaves your device.',
  steps: [
    'Open an image. A made-up sample photo is loaded so you can try it first.',
    'To crop, choose a shape or a “Size for…” preset, then drag the box. Drag a corner to make it bigger or smaller.',
    'Rotate or flip if the picture is sideways or mirrored.',
    'Set the width or height, or click 25%, 50% or 75%. With “Keep shape” on, the other side follows.',
    'Choose the format and click Download.',
  ],
  table: {
    caption: 'Common image sizes',
    head: ['Use', 'Pixels'],
    rows: [
      ['Instagram post, square / portrait', '1080 × 1080 / 1080 × 1350'],
      ['Instagram or TikTok story, Reel', '1080 × 1920'],
      ['YouTube thumbnail', '1280 × 720'],
      ['LinkedIn personal banner', '1584 × 396'],
      ['Facebook page cover', '820 × 312 as shown on computers'],
      ['Passport photo, 2 × 2 inches', '600 × 600 at 300 dpi'],
    ],
  },
  faq: [
    ['Is my picture uploaded?', 'No. It is decoded by your browser and resized by WebAssembly inside the page, which is blocked from the network.'],
    ['Will resizing make it blurry?', 'Making a picture smaller keeps it sharp. Making it larger than the original cannot add detail, so it looks soft; the tool warns you when you enlarge.'],
    ['How do I resize without cropping?', 'Leave the crop shape on Free with the box covering the whole picture (the default, or press Reset), then type the width you want.'],
    ['Can I resize to an exact file size, like under 100 KB?', 'Use a smaller width and JPEG at a lower quality; the file size is shown before you download. The Compress image tool shows sizes for several settings quickly.'],
  ],
  related: ['youtube-thumbnail-size', 'instagram-post-size', 'compress-image', 'passport-photo', 'convert-image', 'images-to-pdf', 'rotate-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Cropping',
    p: [
      'The box shows what will be kept; the darker area is cut away. Drag inside the box to move it, drag a corner handle to resize it, or focus it and use the arrow keys to nudge it one pixel at a time (ten with Shift). Choosing a shape such as 1:1 or 16:9 sets the largest box of that shape, centred, and keeps that shape while you resize it. Free lets you draw any rectangle; Original keeps the picture’s own proportions.',
      'The presets under “Size for…” set both the crop shape and the final size in one step, using the sizes each platform recommends, so you only need to place the box.',
    ],
  },
  {
    h: 'Resizing',
    p: [
      'The size boxes set the final width and height in pixels. With “Keep shape” on, typing one fills in the other so the picture is not stretched; turn it off to set both freely. The percentage buttons scale the cropped area, so 50% of a 4000-pixel-wide photo gives 2000 pixels.',
      'Shrinking uses Lanczos resampling over several neighbouring pixels, the method used by photo editors, which keeps edges crisp without the jagged look of simple pixel skipping. Enlarging uses a cubic filter. A picture enlarged beyond its original size cannot gain detail and will look soft; the tool says when that happens.',
    ],
  },
  {
    h: 'Rotating and flipping',
    p: [
      'Phone photos are turned upright automatically using the orientation they carry. Use the rotate buttons for pictures that are still sideways, such as scans, and flip to undo the mirror effect of some front cameras. Rotating resets the crop box, because the picture’s shape changes.',
    ],
  },
  {
    h: 'Format, quality and privacy',
    p: [
      'The file is saved in the same format as the original unless you choose another. JPEG suits photos, PNG suits screenshots and anything with transparency, and WebP is smaller than both for websites. The size of the file is shown before you download it. The saved copy is written from the pixels, so location, camera and date information in the original are not included, and the picture never leaves your device.',
    ],
  },
];
