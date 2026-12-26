import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'passport-photo', crate: 'sit-image', worker: true,
  glyph: 'ID', hub: 'image', name: 'Passport photo maker', h1: 'Passport photo maker',
  title: 'Passport Photo Maker: Free, Private, No Upload',
  description: 'Make a passport or visa photo at home: your face is found and sized to the rules, the background made white, ready to print. Your photo never leaves your device.',
  blurb: 'Sized to the rules, white background, print sheet.', frameHeight: 1000,
  intro: 'Take a photo against a plain wall, open it here and get a passport or visa photo cut to the exact size and head height your document asks for. A face finder that runs in your browser places your head between the guide lines, and an AI background remover, also running here, can make the background white or light grey. Download the photo file at 300 dpi for an online application, or a 4 × 6 inch sheet with several copies to print at any photo counter. US, Canadian, UK, Indian and Schengen sizes are built in, plus the common 35 × 45 mm. An ID photo is about the most sensitive picture there is, so it is never uploaded: everything happens in this tab.',
  steps: [
    'Choose the document. Its size and head height rules are shown.',
    'Open a photo of yourself taken straight on, against a plain wall, in even light.',
    'Check the guide lines: top of your head on the upper line, chin in the green band. Drag and zoom if needed.',
    'Choose a white or grey background if your wall is not plain, then download the photo or the print sheet.',
  ],
  faq: [
    ['Is my photo uploaded?', 'No. The face finder and the background remover are AI models that load into this page and run on your device. The photo stays in this tab.'],
    ['How do I print it at the right size?', 'Download the 4 × 6 in sheet and print it on 4 × 6 in (10 × 15 cm) photo paper at 100% or “actual size”, at home or at a photo counter. Each copy on it is exactly the passport size; cut along the light lines.'],
    ['Will my application be accepted?', 'The tool gets the size and the head height right. The rest is up to the photo: a recent photo, a neutral expression, eyes open, no glasses where they are not allowed, even light with no shadows. The office that receives it decides.'],
    ['Can I use it for a baby or a child?', 'Yes. The same sizes apply; check your document’s rules for babies, which are usually more lenient about expression and eyes.'],
  ],
  related: ['us-passport-photo', 'canada-passport-photo', 'uk-passport-photo', 'india-passport-photo', 'schengen-visa-photo', 'passport-size-photo', 'remove-background'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Taking the photo',
    list: [
      'Stand about a metre from a plain, light wall, facing a window or another soft light, so there are no shadows on your face or behind you.',
      'Have someone else take it at head height, with the phone upright and not too close: a phone held at arm’s length distorts the face.',
      'Look straight at the camera with a neutral expression, mouth closed, eyes open. Hair away from the eyes; no hats unless for religious or medical reasons.',
      'Take several and choose the sharpest.',
    ],
    p: [],
  },
  {
    h: 'What the guide lines mean',
    p: [
      'Passport rules measure the head from the chin to the crown, the top of the head itself, not the top of the hair. The upper line is where the crown should be; the green band is where the chin may fall so that the head height is inside the allowed range. The vertical line is the centre of the photo. The face finder places your head automatically, but it can only estimate where the crown is, so check it and adjust with Zoom and by dragging.',
    ],
  },
  {
    h: 'Digital photos and prints',
    p: [
      'The downloaded photo is exactly the printed size at 300 dots per inch, and records that in the file, so it prints at the right size and can be uploaded to online applications that accept your own photo. Some online services have their own pixel or file-size limits; Compress image to 50 KB or Resize image will meet them without changing what the photo shows.',
    ],
  },
  {
    h: 'Why make it here',
    p: [
      'Online passport photo services ask you to upload a clear, front-facing picture of your face, which is exactly what identity fraud needs. This tool does the same work on your own device: the AI models are part of the page, and the page is blocked from sending anything over the network.',
    ],
  },
];
