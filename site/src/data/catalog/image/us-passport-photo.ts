import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'us-passport-photo', crate: 'sit-image', ui: 'passport-photo', variantOf: 'passport-photo', preset: { country: 'us' }, worker: true,
  glyph: 'US', hub: 'image', name: 'US passport photo', h1: 'US passport photo (2 × 2 inches)',
  title: 'US Passport Photo 2x2: Make It at Home, No Upload',
  description: 'Make a 2 × 2 inch US passport or visa photo at home: head sized to 1–1⅜ inches, white background, 600 × 600 pixel file and a 4 × 6 print sheet. Free, private.',
  blurb: '2 × 2 in, white background, 600 × 600 file.', frameHeight: 1000,
  intro: 'A US passport photo is a 2 by 2 inch square with your head, from chin to the top of the head, between 1 and 1⅜ inches tall, on a white or off-white background. The same size is used for US visas and the diversity visa lottery. Open a photo taken against a plain light wall and this page sizes and centres your head to those numbers, can turn the background white, and gives you a 600 × 600 pixel file, the size the State Department’s digital image rules call for, plus a 4 × 6 inch sheet with six copies to print at a drugstore photo counter. The photo never leaves your device.',
  steps: [
    'Open a recent photo of yourself, taken straight on in even light.',
    'Check that the top of your head is on the upper line and your chin in the green band.',
    'Choose a white background if the wall was not plain white.',
    'Download the 600 × 600 photo for an online form, or the 4 × 6 sheet to print.',
  ],
  faq: [
    ['Can I wear glasses?', 'No. Glasses have not been allowed in US passport photos since 2016, unless a doctor’s statement explains why you cannot remove them.'],
    ['How recent must it be?', 'Taken in the last six months, showing how you look now.'],
    ['Where do I print the sheet?', 'Any photo counter that prints 4 × 6 in photos, or at home on 4 × 6 photo paper at actual size. Cut out two copies for a paper application.'],
  ],
  related: ['passport-photo', 'canada-passport-photo', 'remove-background'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'The US rules in numbers',
    list: [
      'Size: 2 × 2 inches (51 × 51 mm).',
      'Head: 1 to 1⅜ inches (25–35 mm) from the bottom of the chin to the top of the head.',
      'Background: white or off-white, plain, with no shadows.',
      'Digital: square, at least 600 × 600 pixels, which is also 2 inches at 300 dpi.',
    ],
    p: ['These come from the State Department’s photo pages; check travel.state.gov for the current version before you apply.'],
  },
  {
    h: 'Common reasons US photos are rejected',
    p: [
      'Shadows on the face or behind the head, a photo that is too dark or too bright, a head that is too small because the photo was taken from too far away, glasses, a selfie taken at arm’s length, and photos that were filtered or retouched. A plain wall, daylight from a window in front of you and someone else holding the camera avoid nearly all of them.',
    ],
  },
  {
    h: 'Visa and lottery photos',
    p: [
      'US visa applications and the Electronic Diversity Visa lottery upload a digital photo with the same 2 × 2 proportions. The file from this page is 600 × 600 pixels, square, in JPEG, which is what those forms ask for. Keep the original as well, in case you need to make it again.',
    ],
  },
];
