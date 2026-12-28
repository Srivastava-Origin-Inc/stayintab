import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'compress-image-to-50kb', crate: 'sit-image', ui: 'compress-image', variantOf: 'compress-image', preset: { target: 50 },
  glyph: '50KB', hub: 'image', name: 'Compress image to 50 KB', h1: 'Compress an image to 50 KB',
  title: 'Compress Image to 50 KB: JPG Under 50 KB, Best Quality, No Upload',
  description: 'Reduce a photo or scan to under 50 KB for application forms and portals, at the best quality that fits. Shows final size and dimensions. No upload.',
  blurb: 'Under 50 KB at the best quality that fits.', frameHeight: 859,
  intro: 'Upload portals for visas, university and job applications, government services and exam registrations often limit photos and scanned documents to 50 KB. Instead of trying settings by hand, this tool searches for the highest quality that still fits under 50 KB, and scales the picture down only when it has to. It works for photos, scanned certificates, ID cards and signatures, and for several files at once. The result shows the exact file size, quality and pixel dimensions, and nothing is uploaded.',
  steps: ['Add the image, or drop it onto the tool.', 'The 50 KB target is already set; each picture is fitted automatically.', 'Check the preview and the numbers.', 'Download the JPG, or all as a ZIP.'],
  faq: [
    ['Why is the result a JPG?', 'JPG lets quality be lowered gradually to hit a size limit and is accepted by almost every form. PNG files are converted to JPG for this reason.'],
    ['My scan became hard to read.', 'Crop away margins with Resize and crop image first, so the 50 KB is spent on the content; or, if the form allows, use a larger target.'],
    ['Are my files uploaded?', 'No. Everything happens in this tab.'],
  ],
  related: ['compress-image-to-100kb', 'compress-image-to-20kb', 'compress-pdf-to-50kb', 'resize-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How the tool reaches 50 KB', p: ['Each picture is saved as JPEG at the highest quality that fits under 50 KB. The tool tries quality first, because lowering quality slightly costs less detail than shrinking the picture. If that is not enough, it reduces the width and height in steps and tries again. The result shows the final size, the quality and the pixel dimensions.'] },
  { h: 'Documents and certificates', p: ['For scanned certificates and ID cards under 50 KB, a width of 800 to 1000 pixels is usually readable. Crop to the document edges first, since a dark table or desk around the page wastes bytes. Greyscale scans compress far better than colour if the form allows them.'], list: ['Hold to see original compares before and after.', 'Several files can be done at once and saved as a ZIP.', 'Location and camera details are removed from the output.'] },
];
