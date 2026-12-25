import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'watermark-image', crate: 'sit-image', ui: 'add-text-to-image', variantOf: 'add-text-to-image', preset: { tile: true },
  glyph: '©', hub: 'image', name: 'Watermark image', h1: 'Watermark photos',
  title: 'Watermark Photos: Text or Logo, Batch, Free, No Upload',
  description: 'Add a text or logo watermark to many photos at once: one corner or repeated across the picture, with opacity and angle. Runs in your browser.',
  blurb: 'Text or logo watermarks on a batch of photos.', frameHeight: 1100,
  intro: 'Protect photos before you share them online or send proofs to a client: add your name, studio or website as a watermark, or place your logo. A repeated, angled pattern across the whole picture is hard to crop out and suits proofs and product photos; a single mark in a corner suits portfolios and social posts. Set the opacity so the watermark is visible without spoiling the picture, and the size as a share of each photo’s width so a whole batch looks consistent. Open a folder’s worth of photos, apply the same watermark to all of them and download a ZIP. The photos never leave your device.',
  steps: ['Open your photos. A sample with a repeated watermark is loaded to try.', 'Type your watermark text, or switch to Logo or picture and choose your logo.', 'Choose repeated or a single position, and set size, opacity and angle.', 'Download each photo, or all of them as a ZIP.'],
  faq: [
    ['Can a watermark be removed?', 'With enough effort and editing skill, any visible watermark can be reduced. A repeated pattern across the picture, at 25 to 40 % opacity, is far harder to remove than a corner mark, which can simply be cropped off.'],
    ['What opacity should I use?', 'Around 20 to 35 % for a repeated pattern, so the photo stays enjoyable; 60 to 100 % for a small corner credit.'],
    ['Does the watermark resize for different photo sizes?', 'Yes. Size is a share of each picture’s width, so portrait and landscape photos of any resolution get a matching watermark.'],
    ['Are my photos uploaded?', 'No. The watermark is added in this tab.'],
  ],
  related: ['add-text-to-image', 'remove-exif', 'compress-image', 'watermark-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Repeated or single', p: ['A single watermark in a corner is discreet and suits portfolios and social media, but it is easy to crop off. A repeated, angled watermark across the whole photo cannot be cropped away and is the usual choice for proofs, stock previews and product photos that others may copy. Adjust the space between repeats and the angle until the pattern covers the important parts of the picture without hiding them.'], list: ['Proofs for clients: repeated, 25 to 35 % opacity, angle −30°.', 'Social media: single, bottom right, 70 to 90 % opacity.', 'Logos: use a PNG with a transparent background for clean edges.'] },
  { h: 'Text or logo watermarks', p: ['Text watermarks can say anything, such as your name, website, a copyright line or “Proof”. A logo watermark uses your own picture; choose Logo or picture and open the file, and its size is set as a share of each photo’s width like the text. Watermarked copies are new files without location or camera data, so the original metadata of your photos is not passed on with them.'] },
];
