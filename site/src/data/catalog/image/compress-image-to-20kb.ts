import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'compress-image-to-20kb', crate: 'sit-image', ui: 'compress-image', variantOf: 'compress-image', preset: { target: 20 },
  glyph: '20KB', hub: 'image', name: 'Compress image to 20 KB', h1: 'Compress an image to 20 KB',
  title: 'Compress Image to 20 KB: Photo and Signature for Forms, No Upload',
  description: 'Make a photo or signature smaller than 20 KB for online application forms, keeping the best quality that fits. JPG output, batch, no upload.',
  blurb: 'Under 20 KB for photo and signature uploads.', frameHeight: 900,
  intro: 'Many online application forms, for exams, government jobs, scholarships and identity documents, ask for a photo or signature under 20 KB. This tool finds the best quality that fits under that limit for each picture: it lowers the JPEG quality step by step and only makes the picture smaller in pixels if quality alone is not enough. You see the final size, quality and dimensions before you download, and you can add several pictures at once. Your photo and signature never leave your device, which is exactly how identity documents should be handled.',
  steps: ['Add your photo or signature, or drop it onto the tool.', 'The 20 KB target is already set; each picture is fitted automatically.', 'Check the result, and the size and quality used.', 'Download the JPG.'],
  faq: [
    ['Will a 20 KB photo look bad?', 'For a passport-style photo of about 200 × 230 pixels, 20 KB is enough to look clear. Larger photos are scaled down to fit, which forms that set a 20 KB limit expect.'],
    ['The form also asks for exact pixel sizes.', 'Use Resize and crop image first to get the exact width and height, then compress the result here.'],
    ['Are my photos uploaded?', 'No. They are compressed in this tab.'],
  ],
  related: ['compress-image-to-50kb', 'resize-image', 'transparent-signature'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How the tool reaches 20 KB', p: ['It encodes the picture as JPEG and searches the quality setting from high to low, keeping the highest quality that comes in under the limit. Only when even modest quality is too big does it reduce the pixel size, step by step, and then search again. The result line tells you the quality and size it settled on, so you know what you are sending.'] },
  { h: 'Typical form requirements', p: ['Exam and recruitment portals commonly ask for a photo of 20 to 50 KB at around 200 × 230 pixels and a signature of 10 to 20 KB at around 140 × 60 pixels, in JPG. Requirements vary by form, so read the instructions and resize first if exact pixels are specified.'], list: ['Photo: plain light background, face filling most of the frame.', 'Signature: black or blue ink on white paper, cropped close.', 'Use Transparent signature first if a scan of a signature has a grey background.'] },
];
