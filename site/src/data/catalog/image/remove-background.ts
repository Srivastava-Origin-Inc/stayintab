import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'remove-background', crate: 'sit-image', glyph: 'BG✕', hub: 'image', name: 'Remove background', h1: 'Remove background from images',
  title: 'Remove Background from Photos with AI, Free, No Upload',
  description: 'Cut out people, pets and products with an AI model that runs in your browser, or remove plain backdrops and paper instantly. Transparent PNG. No upload.',
  blurb: 'AI cut-out of people and products, in your browser.', frameHeight: 1000, worker: true,
  intro: 'Cut the background out of a photo and save it as a transparent PNG, or put the subject on white or any colour. Photo (AI) mode finds the main subject, a person, a pet or a product, with a small AI model that runs inside your browser, so your photo is never uploaded to a server the way most background removers require; the first use downloads the model once, then each photo takes a few seconds. Plain background mode removes a uniform background working inward from the edges, which suits logos, product photos on a backdrop, icons and screenshots; click the background to tell it which colour to remove, and adjust the tolerance until the edge looks clean. Paper mode is made for signatures, stamps and handwritten notes photographed on paper: it removes the paper even where the light is uneven or there is a shadow, keeping the ink with smooth edges. Both work without AI and are instant.',
  steps: [
    'Open an image. A sample product photo is loaded so you can try it first.',
    'Choose Photo (AI) for people, pets and products in ordinary photos; Plain background for logos and products on a backdrop; Paper for signatures and stamps.',
    'Photo (AI): press Remove background with AI. Untick Refine edges if the outline looks too soft.',
    'Plain: click the background colour in the picture if Auto picks the wrong one, then move Tolerance until the edges look clean.',
    'Paper: move the slider to keep faint strokes, and choose the ink colour.',
    'Choose Transparent, White or a colour, and click Download.',
  ],
  faq: [
    ['Does it work on photos of people?', 'Yes, with Photo (AI). It finds the main subject and cuts it out; fine hair and see-through things like glass are the hardest parts, so check the edges. Busy group photos may need a crop first so one subject stands out.'],
    ['Is the AI model sent my photo?', 'No. The model is part of this page and runs in your browser; the photo never leaves your device. The model is U²-Net (Apache License 2.0), compiled to WebAssembly.'],
    ['Why are there leftover specks or a halo?', 'Raise the tolerance a little, or click the background right next to the subject to pick the exact colour. A shadow on the backdrop is a different colour; tick “Also inside shapes” only if gaps inside the subject are background too.'],
    ['Is my image uploaded?', 'No. It is processed in this tab, in a frame blocked from the network.'],
    ['Which format keeps the transparency?', 'PNG. JPG has no transparency, so choosing White or a colour saves a JPG with that background instead.'],
  ],
  related: ['passport-photo', 'sign-pdf', 'compress-image', 'resize-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How plain background mode works',
    p: [
      'The tool looks at the colours around the picture’s border and takes the most common one as the background, unless you click to choose. Starting from the edges, it spreads into every neighbouring pixel whose colour is within the tolerance of that background, measured in a perceptual colour space so that “close” matches what you see. Everything it reaches becomes transparent; everything else is kept. Pixels on the boundary fade out gradually and have the background’s tint removed, so edges stay smooth on any new background.',
      'Because it spreads from the edges, background-coloured areas enclosed by the subject, such as the inside of a ring or a white logo on a white product, are kept. Tick “Also inside shapes” to remove that colour everywhere.',
    ],
  },
  {
    h: 'How paper mode works',
    p: [
      'Paper is rarely evenly lit in a photo: one side is brighter, a hand or phone casts a shadow, and white paper looks grey. Paper mode estimates the brightness of the paper around every point, then keeps only what is clearly darker than its own surroundings: the ink. Faint pen edges become partly transparent, so strokes stay smooth instead of jagged. Ink keeps its own colour with the paper tint taken out, or can be set to pure black or blue.',
    ],
  },
  {
    h: 'Getting a clean result',
    list: [
      'Photograph or export the subject on a background as plain and different from it as possible.',
      'Start with a low tolerance and raise it until specks disappear; stop before the subject’s edges start to vanish.',
      'Click right next to the subject to pick the background colour at the edge, which is usually the one that matters.',
      'Large photos are processed at up to 3000 pixels on the long side, which keeps it quick.',
    ],
    p: [],
  },
];
