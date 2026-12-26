import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'canada-passport-photo', crate: 'sit-image', ui: 'passport-photo', variantOf: 'passport-photo', preset: { country: 'canada' }, worker: true,
  glyph: 'CA', hub: 'image', name: 'Canada passport photo', h1: 'Canadian passport photo (50 × 70 mm)',
  title: 'Canadian Passport Photo 50x70 mm: Make It Free, No Upload',
  description: 'Make a Canadian passport photo at home: 50 × 70 mm with the face 31–36 mm from chin to crown, plain light background, ready to print. Free and private.',
  blurb: '50 × 70 mm, face 31–36 mm, print-ready.', frameHeight: 1000,
  intro: 'Canadian passport photos are larger than most: 50 mm wide by 70 mm high, with the face measuring 31 to 36 mm from the chin to the crown of the head, on a plain white or light-coloured background. Open a photo taken against a plain wall and this page places your head to those measurements, can make the background white, and gives you the photo at 300 dpi (591 × 827 pixels) and a 4 × 6 inch sheet to print. A paper application needs two identical prints, and the person who takes the photo writes their name, address and the date on the back of one, so print at a photo counter and ask them, or have the person who took it sign. Nothing is uploaded.',
  steps: [
    'Open a recent photo taken straight on, against a plain wall.',
    'Put the top of your head on the upper line and your chin in the green band (31–36 mm).',
    'Choose a white background if needed.',
    'Download the 4 × 6 sheet and print two identical copies.',
  ],
  faq: [
    ['What goes on the back of the photo?', 'For paper applications, the name and complete address of the photographer or studio and the date the photo was taken, on the back of one of the two photos. Applications that need a guarantor also have the guarantor sign one photo; check the form.'],
    ['Does this work for the online renewal?', 'Canada’s online passport renewal has its own digital photo requirements. Check the instructions on canada.ca; the downloaded photo is the full print size at 300 dpi, which you can resize if the form asks for different pixels.'],
    ['Can I smile?', 'No: a neutral expression with the mouth closed. Babies are the exception, within reason.'],
  ],
  related: ['passport-photo', 'us-passport-photo', 'canadian-routing-number'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'The Canadian rules in numbers',
    list: [
      'Size: 50 mm wide × 70 mm high (about 2 × 2¾ inches).',
      'Face: 31 to 36 mm from the chin to the crown, the natural top of the head. The same range applies to children.',
      'Background: plain white or light-coloured, with enough contrast with your face and hair.',
      'Two identical prints for a paper application, recent, unaltered.',
    ],
    p: ['These come from the Government of Canada’s passport photo page; check canada.ca for the current version before you apply.'],
  },
  {
    h: 'Printing a 50 × 70 mm photo',
    p: [
      'At this size two copies fit side by side on a 4 × 6 inch print, with room to cut. Print at 100% or actual size, never “fit to page”, which would shrink them. Photo counters in pharmacies and big-box stores print 4 × 6 photos in minutes; the sheet from this page is already laid out for that paper.',
    ],
  },
  {
    h: 'Other Canadian applications',
    p: [
      'Citizenship and immigration applications have their own photo specifications, listed separately on canada.ca for each kind of application. Check the one for your form before reusing a passport photo.',
    ],
  },
];
