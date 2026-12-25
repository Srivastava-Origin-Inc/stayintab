import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'webp-to-jpg', crate: 'sit-image', ui: 'convert-image', variantOf: 'convert-image', preset: { to: 'jpeg', from: 'webp' },
  glyph: 'W▸J', hub: 'image', name: 'WebP to JPG', h1: 'Convert WebP to JPG',
  title: 'WebP to JPG Converter: Free, Batch, No Upload',
  description: 'Convert WebP images to JPG for apps, forms and printers that do not accept WebP. Choose quality and background colour, batch convert, no upload.',
  blurb: 'WebP to JPG for apps that reject WebP.', frameHeight: 620,
  intro: 'Turn WebP images into JPG, the format every phone, printer, email client and upload form accepts. Product photos and pictures saved from websites often arrive as WebP; converting them to JPG makes them usable anywhere while staying small. Set the quality, pick the colour that fills transparent areas (JPG has no transparency), and convert as many files as you like. Everything happens in your browser.',
  steps: ['Add your WebP files, or drop them onto the tool. A sample WebP is loaded to try.', 'Set the JPG quality; 90 keeps photos looking the same.', 'Choose the background colour for any transparent parts.', 'Download each JPG, or all as a ZIP.'],
  faq: [
    ['What happens to transparent areas?', 'JPG cannot store transparency, so they are filled with the background colour you choose, white by default. Use WebP to PNG to keep transparency.'],
    ['Which quality should I pick?', '85 to 92 looks identical to the original for photos while staying small.'],
    ['Are my images uploaded?', 'No. They are converted in this tab, in a frame that cannot reach the network.'],
  ],
  related: ['webp-to-png', 'compress-image', 'jpg-to-pdf', 'avif-to-jpg'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'When JPG is the better choice', p: ['Choose JPG over PNG for photos you want to share, print or upload: it keeps files small and every device and service accepts it. A quality of 90 keeps a converted WebP photo visually identical to the original. If the image has a transparent background, such as a product cut-out, pick a background colour that suits where it will be used, or convert to PNG instead.'] }, { h: "Converting many images at once", p: ["Drop a whole folder’s worth of WebP images onto the tool and they convert one after another, each with its own Download button, plus a single ZIP of all of them. File names stay the same with a .jpg extension. Changing the quality or background colour converts them all again, so you can compare sizes before downloading. Location and camera details are not copied into the new files."] }
];
