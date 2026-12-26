import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'india-passport-photo', crate: 'sit-image', ui: 'passport-photo', variantOf: 'passport-photo', preset: { country: 'india' }, worker: true,
  glyph: 'IN', hub: 'image', name: 'India passport photo', h1: 'Indian passport photo (35 × 45 mm, 630 × 810 px)',
  title: 'Indian Passport Photo 35x45 mm, 630x810 px: Free, No Upload',
  description: 'Make an Indian passport photo at home: 630 × 810 pixels for Passport Seva online, white background, face 80–85% of the photo, and prints at 35 × 45 mm. Free.',
  blurb: '630 × 810 px, white background, 35 × 45 mm.', frameHeight: 1000,
  intro: 'Indian passport applications now ask for an ICAO-compliant photo: in colour, on a plain white background, showing the head and the top of the shoulders, with the face filling 80 to 85% of the picture. For applications made online through Passport Seva 2.0, including at Indian embassies and consulates abroad, the photo is uploaded as a 630 × 810 pixel image; printed, it is 35 × 45 mm. Open a photo taken against a plain wall and this page sizes your head to those rules, can make the background pure white, and saves the photo at exactly 630 × 810 pixels, recorded to print at 35 × 45 mm, plus a 4 × 6 inch sheet with six prints. The photo is never uploaded anywhere by this page.',
  steps: [
    'Open a recent photo taken straight on, in even light, against a plain wall.',
    'Put the top of your head on the upper line and your chin in the green band.',
    'Choose Background: white.',
    'Download the 630 × 810 photo to upload in your application, or the print sheet.',
  ],
  faq: [
    ['When did the rules change?', 'Indian missions abroad moved to Global Passport Seva 2.0 and began accepting only ICAO-compliant photos from September 2025, with some missions setting December 2025. Passport Seva Kendras in India follow the same standard. Check the notice of the office you apply to.'],
    ['Is off-white allowed?', 'Use pure white. Older guidance allowed off-white; current notices say white, and a white background is never refused for its colour.'],
    ['Can I wear glasses?', 'ICAO photos should show the eyes clearly, without glare or tinted lenses. Take glasses off if you can.'],
    ['Is there a file size limit?', 'Application portals set their own limit; check the upload page. If the file is too large, Compress image to 100 KB or 50 KB keeps the 630 × 810 size and makes it smaller.'],
  ],
  related: ['passport-photo', 'passport-size-photo', 'compress-image-to-50kb'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'The Indian passport photo in numbers',
    list: [
      'Digital: 630 × 810 pixels, in colour, JPEG.',
      'Printed: 35 mm wide × 45 mm high.',
      'Face: 80–85% of the photo, a close-up of the head and the top of the shoulders.',
      'Background: plain white, with no shadows or patterns.',
      'Expression: neutral, mouth closed, eyes open and looking at the camera.',
    ],
    p: ['These come from Indian missions’ published notices on ICAO-compliant photos for Passport Seva 2.0; check the Passport Seva portal or your mission’s notice before you apply.'],
  },
  {
    h: 'Why the face is so large',
    p: [
      'ICAO-compliant passport photos are close-ups, because the photo is printed in the passport chip and used for face recognition at borders. An older-style passport photo with more space above the head and down to the chest is now often rejected. The green band on the tool is set for an Indian photo: with the top of the head on the upper line, a chin inside the band makes the face fill the required share.',
    ],
  },
  {
    h: 'Applying from abroad',
    p: [
      'At Indian embassies and consulates using Global Passport Seva, the photo is uploaded with the online form, then checked at the appointment. Some missions also ask for printed photos; the 4 × 6 sheet from this page holds six at 35 × 45 mm. Missions sometimes publish their own photo notice; follow the one for your mission.',
    ],
  },
];
