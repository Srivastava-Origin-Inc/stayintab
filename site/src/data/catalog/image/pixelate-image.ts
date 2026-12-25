import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'pixelate-image', crate: 'sit-image', ui: 'blur-image', variantOf: 'blur-image', preset: { mode: 'pixelate' },
  glyph: 'PIX', hub: 'image', name: 'Pixelate image', h1: 'Pixelate part of an image',
  title: 'Pixelate Image: Censor Faces and Text Online, No Upload',
  description: 'Pixelate faces, licence plates, names or any area of a photo with adjustable block size, or the whole picture. Works in your browser, no upload.',
  blurb: 'Mosaic over faces, plates and text.', frameHeight: 1100, worker: true,
  intro: 'Pixelating replaces an area with large blocks of colour, the familiar mosaic used on the news to hide faces, plates and private text. It makes clear that something was deliberately hidden, which suits screenshots of conversations, photos of documents and pictures of people who did not agree to be shown. Drag over each area, or press Find faces to locate faces with a model that runs on your device, and choose the block size with the strength slider. You can also pixelate everything except one area. The result is saved as a new picture without the original pixels, and nothing is uploaded.',
  steps: ['Open a picture. A sample photo with its caption pixelated is loaded to try.', 'Drag over each area to hide, or press Find faces.', 'Set the strength: larger blocks hide more.', 'Download the picture.'],
  faq: [
    ['How large should the blocks be?', 'Large enough that no letter or feature fits in one block. For text, blocks at least as tall as the letters; the default suits faces in ordinary photos.'],
    ['Can pixelation be reversed?', 'Not from the saved file, which contains only the blocks. Small, low-strength pixelation of known fonts or numbers can sometimes be guessed, so use strong settings or a solid box for numbers.'],
    ['Is my picture uploaded?', 'No. It is edited in this tab.'],
  ],
  related: ['blur-image', 'blur-face', 'redact-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Pixelating the whole picture or the background', p: ['To pixelate everything except one person or object, mark the subject and tick “Blur everything except the areas”: with Pixelate chosen, the rest of the picture becomes blocks while the marked area stays sharp. To pixelate an entire picture, for example as a teaser or a background graphic, mark the whole picture by dragging from corner to corner. Ovals suit faces; rectangles suit text, screens and plates.'] },
  { h: 'When pixelation is the right choice', p: ['Pixelation is widely recognised as deliberate censoring, so viewers understand something was hidden on purpose rather than accidentally out of focus. It suits screenshots of chats and emails that are shared as evidence, photos of documents, and news-style pictures of people. For the strongest protection of numbers and text, choose Solid box instead; for faces in a natural-looking photo, Blur.'], list: ['Larger blocks hide more: the strength sets the block size.', 'Mark each area by dragging; resize with the corner.', 'Find faces marks every face automatically.'] },
  { h: 'Exactly what is saved', p: ['The saved picture is a new file in which each block has one colour, the average of the pixels it replaced. Nothing of the original detail remains in those areas, and the rest of the picture is unchanged. Location and camera data are left out of the saved copy.'] },
];
