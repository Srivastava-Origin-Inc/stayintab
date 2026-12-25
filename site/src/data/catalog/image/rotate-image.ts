import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'rotate-image', crate: 'sit-image', glyph: '↻', hub: 'image', name: 'Rotate image', h1: 'Rotate an image',
  title: 'Rotate Image: 90°, 180° or Any Angle, Batch, No Upload',
  description: 'Rotate photos 90° or 180°, straighten a tilted horizon by any angle, or flip them, one at a time or in a batch. Save as JPG, PNG or WebP. No upload.',
  blurb: 'Turn, straighten or flip many photos at once.', frameHeight: 1000,
  intro: 'Turn sideways or upside-down photos the right way round, straighten a tilted horizon or a skewed scan by any angle, or flip a picture to mirror it. Every picture you open gets the same change, so a whole batch of sideways phone photos or scanned pages is fixed at once. When straightening by a few degrees, choose whether to crop to the largest clean rectangle, so no empty corners show, or keep the whole picture and fill the corners with white, black, a colour or transparency. A live preview shows the result before you save. The pictures are processed in your browser and never uploaded.',
  steps: ['Open one or more pictures. A sample photo, already turned a quarter to the right, is loaded to try.', 'Use Left, Right or 180°, or drag Straighten for a small angle; Flip mirrors the picture.', 'For small angles, choose Crop to fill, or how to fill the corners.', 'Download each picture or all of them as a ZIP.'],
  faq: [
    ['My photo shows sideways on one site and upright on another. Why?', 'Phones store photos in one orientation and add a tag saying how to turn them. Some sites ignore the tag. This tool applies the tag first and then your rotation, and saves the pixels the right way up, so the picture looks the same everywhere.'],
    ['Does rotating lose quality?', 'Quarter turns move pixels without changing them; straightening by other angles blends neighbouring pixels slightly, as every editor does. Saving as JPEG compresses again, so keep quality around 90, or save as PNG.'],
    ['Can I rotate many photos at once?', 'Yes. Open them together; each gets the same rotation and flip, and you can download them as one ZIP.'],
    ['Are my photos uploaded?', 'No. They are rotated in this tab.'],
  ],
  related: ['flip-image', 'crop-image', 'resize-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Straightening a tilted photo', p: ['A horizon or a doorway that leans by a degree or two is easy to fix. Drag Straighten until the line is level, or type an exact angle; positive angles turn clockwise. Turning a rectangle by a small angle leaves four empty triangles at the corners. Crop to fill keeps the largest rectangle with the original shape that has no empty corners, which is what photo editors do. The other choices keep the whole picture and fill the corners with a colour or with transparency.'], list: ['Scanned pages: rotate by quarter turns, then straighten by the small skew of the paper.', 'Horizons: straighten by eye against the preview.', 'Transparent corners need PNG or WebP; JPEG fills them with white.'] },
  { h: 'Batches of sideways photos', p: ['Photos from some phones and cameras arrive sideways in programs that ignore the orientation tag. Open them all at once: each is first turned the way the camera intended, then by your rotation, and saved with the pixels the right way up, so they look correct everywhere. Turn left or right as needed and download them together as a ZIP.'] },
];
