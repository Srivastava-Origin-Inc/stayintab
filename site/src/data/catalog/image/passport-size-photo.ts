import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'passport-size-photo', crate: 'sit-image', ui: 'passport-photo', variantOf: 'passport-photo', preset: { country: 'generic' }, worker: true,
  glyph: '3545', hub: 'image', name: 'Passport size photo', h1: 'Passport size photo maker (35 × 45 mm)',
  title: 'Passport Size Photo Maker 35x45 mm: Free, Print 6 on 4x6',
  description: 'Make passport size photos (35 × 45 mm) for forms, ID cards and applications: head sized, white background, six copies on a 4 × 6 print. Free, no upload.',
  blurb: '35 × 45 mm, six on a 4 × 6 print.', frameHeight: 1000,
  intro: 'Many forms ask for a “passport size photo” without saying more: school and university admissions, job applications, ID cards, licences, bank and SIM forms. In most places that means 35 mm wide by 45 mm high, with the face filling most of the height on a plain white background. Open a photo taken against a plain wall and this page crops it to 35 × 45 mm with your head about 34 mm tall, can make the background white, and gives you the single photo plus a 4 × 6 inch sheet with six copies, enough for several forms, to print anywhere. If your form gives exact measurements, choose the matching document from the list or check the size shown. Your photo stays on your device.',
  steps: [
    'Open a photo taken straight on, against a plain wall, in even light.',
    'Check the guide lines and adjust with Zoom or by dragging.',
    'Choose a white background.',
    'Download the six-copy sheet and print it at actual size, or the single photo for an online form.',
  ],
  faq: [
    ['Is this the photo for an Indian passport?', 'Indian passports use 35 × 45 mm too, with their own rules: a plain white background, the face filling 80–85% of the photo, and a 630 × 810 pixel file for online applications. Use the India passport photo page, which is set up for exactly that.'],
    ['Is 35 × 45 mm the same as 3.5 × 4.5 cm?', 'Yes. Some forms write it in centimetres, some in millimetres.'],
    ['The form asks for a photo under 50 KB. How?', 'Download the photo, then use Compress image to 50 KB or 20 KB, which keeps the size and makes the file small enough.'],
    ['Can I add my signature?', 'Many forms ask for a signature image too. Transparent signature turns a photo of your signature on paper into a clean image.'],
  ],
  related: ['india-passport-photo', 'passport-photo', 'compress-image-to-20kb', 'transparent-signature'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'What “passport size” usually means',
    list: [
      'Size: 35 mm wide × 45 mm high (3.5 × 4.5 cm).',
      'Face: about 70–80% of the height, the head from chin to crown around 32–36 mm.',
      'Background: plain white or off-white.',
      'Recent, in colour, looking straight at the camera.',
    ],
    p: ['Forms that need something different, such as 2 × 2 inches, usually say so. When in doubt, follow the form.'],
  },
  {
    h: 'Photos for online forms',
    p: [
      'Online application portals often set a pixel size and a maximum file size, such as 200 × 230 pixels and under 50 KB. Download the photo from this page, then use Resize image to set the pixels and Compress image to a target size for the file limit. Both run in your browser, like this page.',
    ],
  },
  {
    h: 'Six copies on one print',
    p: [
      'A 4 × 6 inch photo print costs little at any photo shop and holds six passport size photos with space to cut. Print at actual size; a setting like “fit to page” makes every copy smaller than 35 × 45 mm.',
    ],
  },
];
