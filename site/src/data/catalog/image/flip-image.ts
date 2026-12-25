import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'flip-image', crate: 'sit-image', ui: 'rotate-image', variantOf: 'rotate-image', preset: { flip: 'h' },
  glyph: '⇋', hub: 'image', name: 'Flip image', h1: 'Flip an image (mirror)',
  title: 'Flip Image: Mirror Left to Right or Upside Down, No Upload',
  description: 'Mirror a photo left to right or flip it upside down, for selfies, scans and designs. Batch flip, then save as JPG, PNG or WebP. Runs in your browser.',
  blurb: 'Mirror photos left to right or upside down.', frameHeight: 1000,
  intro: 'Flip a picture horizontally to mirror it, which fixes selfies whose text reads backwards, or vertically to turn it upside down. Flipping is also useful for designs that should face the other way, reflections, and pages scanned the wrong way round. The page opens with a left-to-right flip selected; you can add a vertical flip, turn the picture by quarter turns or straighten it by any angle in the same step. Apply the same change to many pictures at once and download them together. Everything happens in your browser and the pictures are never uploaded.',
  steps: ['Open one or more pictures. A sample photo, already mirrored, is loaded to try.', 'Use the left-to-right Flip to mirror, or the up-and-down Flip to turn upside down.', 'Rotate or straighten too, if needed.', 'Download each picture or all of them as a ZIP.'],
  faq: [
    ['Why is the text in my selfie backwards?', 'Many front cameras save the picture as the preview showed it, which is a mirror image. Flipping left to right makes text read normally and shows your face as others see it.'],
    ['Does flipping change quality?', 'No. Flipping moves pixels without changing them; only saving as JPEG compresses again, so keep the quality high or save as PNG.'],
    ['Are my pictures uploaded?', 'No. They are flipped in this tab.'],
  ],
  related: ['rotate-image', 'crop-image', 'resize-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Flipping without losing quality', p: ['A flip only moves pixels to new positions; no pixel is changed or blended, so a flipped PNG is identical in quality to the original. A JPEG is compressed again when it is saved, so keep the quality at 90 or more, or choose PNG for pictures with text or sharp lines. Pictures from phones are turned upright from their orientation tag before flipping, so the result is mirrored the way you see it on screen, not the way the camera stored it.'] },
  { h: 'Horizontal or vertical', p: ['A horizontal flip swaps left and right, like a mirror: text reads backwards and a person facing left faces right. A vertical flip swaps top and bottom, turning the picture upside down but also mirroring it; to turn a picture upside down without mirroring, rotate it 180° instead.'], list: ['Selfies with backwards text: flip left to right.', 'A product or person that should face into the page: flip left to right.', 'Reflections in water for artwork: flip upside down.'] },
  { h: 'Many pictures, one step', p: ['Every picture opened together gets the same flip, rotation and straightening, which is useful for a set of mirrored selfies from the same camera. Each is saved as a new file in the format you choose, without location or camera data, and all of them can be downloaded as one ZIP.'] },
];
