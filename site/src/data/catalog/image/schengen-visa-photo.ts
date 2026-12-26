import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'schengen-visa-photo', crate: 'sit-image', ui: 'passport-photo', variantOf: 'passport-photo', preset: { country: 'schengen' }, worker: true,
  glyph: 'EU', hub: 'image', name: 'Schengen visa photo', h1: 'Schengen visa photo (35 × 45 mm)',
  title: 'Schengen Visa Photo 35x45 mm: Make It Free, No Upload',
  description: 'Make a Schengen visa photo at home: 35 × 45 mm, head 32–36 mm, light plain background, and a 4 × 6 print sheet. Free, and your photo stays on your device.',
  blurb: '35 × 45 mm, head 32–36 mm, print sheet.', frameHeight: 1000,
  intro: 'Visa applications for the Schengen area, 29 European countries with shared visa rules, ask for a recent colour photo 35 mm wide and 45 mm high, with the head from chin to crown about 32 to 36 mm, on a light, plain background, following the international ICAO photo standard used for passports. Open a photo taken against a plain wall and this page sizes your head to fit, can make the background light grey or white, and lays out a 4 × 6 inch sheet with copies to print. Consulates and visa centres differ in small details, so check the checklist of the country you apply to. The photo is never uploaded.',
  steps: [
    'Open a recent photo, taken straight on against a plain wall.',
    'Top of the head on the upper line, chin in the green band.',
    'Pick a light grey or white background if the wall was not plain.',
    'Download the 4 × 6 sheet and print it at actual size.',
  ],
  faq: [
    ['Does every Schengen country use the same photo?', 'The size, 35 × 45 mm, is common to all of them. Background colour and how recent the photo must be vary a little between consulates and visa centres; their checklists say.'],
    ['How old can the photo be?', 'Usually no more than six months, and it should look like you do now.'],
    ['Can I use the same photo for a passport?', 'Many passports use 35 × 45 mm too, but each has its own head-size and background rules. Choose the document in the list to see them.'],
  ],
  related: ['passport-photo', 'uk-passport-photo', 'passport-size-photo'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'The Schengen photo in numbers',
    list: [
      'Size: 35 mm wide × 45 mm high.',
      'Head: about 32 to 36 mm from the chin to the crown, roughly 70–80% of the photo’s height.',
      'Background: light and plain, without shadows or patterns.',
      'Recent, in colour, sharp, with a neutral expression and both eyes visible.',
    ],
    p: ['Consulates publish their own checklists; follow the one for the country you apply to.'],
  },
  {
    h: 'Biometrics at the visa centre',
    p: [
      'Most applicants also give fingerprints and have a digital photo taken at the visa centre. The printed photo is still asked for with the application form in many places, so bring prints that follow the rules, rather than relying on the photo taken there.',
    ],
  },
  {
    h: 'Printing the sheet',
    p: [
      'Print on 4 × 6 inch (10 × 15 cm) photo paper at actual size. Six 35 × 45 mm photos fit on one sheet with cutting space between them. Cut along the light lines with a ruler and a sharp blade for clean edges.',
    ],
  },
];
