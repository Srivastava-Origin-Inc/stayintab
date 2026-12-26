import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'uk-passport-photo', crate: 'sit-image', ui: 'passport-photo', variantOf: 'passport-photo', preset: { country: 'uk' }, worker: true,
  glyph: 'UK', hub: 'image', name: 'UK passport photo', h1: 'UK passport photo (35 × 45 mm)',
  title: 'UK Passport Photo 35x45 mm: Free, Private, For Online Forms',
  description: 'Make a UK passport photo for an online application: 35 × 45 mm proportions, head 29–34 mm, plain light grey or cream background. Your photo stays on your device.',
  blurb: '35 × 45 mm, head 29–34 mm, light grey background.', frameHeight: 1000,
  intro: 'For a UK passport applied for online, you can take your own digital photo; for a paper application, the photos must be printed at 45 mm high by 35 mm wide. Either way the head, from chin to crown, must be 29 to 34 mm in a printed photo, against a plain cream or light grey background. Open a photo taken against a plain wall and this page sizes your head to those numbers and can make the background light grey. Use the downloaded photo for the online application. For paper forms, GOV.UK says printed photos cannot be cut down from a larger picture, so the print sheet here is not suitable: have them printed at the right size instead. The photo never leaves your device.',
  steps: [
    'Open a photo taken straight on, against a plain light wall, with nothing behind you.',
    'Top of the head on the upper line, chin in the green band.',
    'Choose a light grey background if the wall was not plain.',
    'Download the photo and upload it in the online application.',
  ],
  faq: [
    ['Can I use my own photo for the online application?', 'Yes. The online service lets you upload a digital photo you took yourself, and checks it when you upload it.'],
    ['Why not print the sheet for a paper form?', 'GOV.UK says printed passport photos must be the right size and cannot be cut down from a larger picture. A 4 × 6 sheet cut into pieces counts as that.'],
    ['Glasses?', 'Take them off if you can. Sunglasses and tinted glasses are not allowed, and glasses must not hide your eyes or reflect light.'],
  ],
  related: ['passport-photo', 'schengen-visa-photo', 'compress-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'The UK rules in numbers',
    list: [
      'Printed size: 45 mm high × 35 mm wide, the standard photo booth size.',
      'Head: 29 to 34 mm from the chin to the crown.',
      'Background: plain cream or light grey, with no shadows or objects.',
      'Paper applications need two identical prints, not cut from a larger picture.',
    ],
    p: ['These come from GOV.UK’s passport photo page; check it for the current version before you apply.'],
  },
  {
    h: 'Online or paper',
    p: [
      'Most people now apply online, and the online service is designed for photos you take yourself: it checks the photo as you upload it and tells you what to fix. This page helps you frame it correctly first, with the head the right size and a plain background, which are the two things home photos most often get wrong.',
    ],
  },
  {
    h: 'Children and babies',
    p: [
      'The same size rules apply. Babies under one do not need to have their eyes open, and a parent’s hand may support the head as long as it is not visible. Lay a baby on a plain light sheet and photograph from above.',
    ],
  },
];
