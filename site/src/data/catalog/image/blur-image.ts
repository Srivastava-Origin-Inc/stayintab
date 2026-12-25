import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'blur-image', crate: 'sit-image', glyph: 'BLUR', hub: 'image', name: 'Blur image', h1: 'Blur part of an image',
  title: 'Blur Image: Hide Faces, Plates and Text, No Upload',
  description: 'Blur, pixelate or black out faces, number plates, names and screens in a photo. Find faces automatically on your device. Nothing is uploaded.',
  blurb: 'Blur faces, plates and private details.', frameHeight: 1100, worker: true,
  intro: 'Hide what should not be shared before a photo goes online: faces of children and passers-by, car number plates, house numbers, names on badges and letters, or what is on a screen. Drag over each area to blur, pixelate or cover it with a solid box, or press Find faces to have every face located for you by a small model that runs on your device. Adjust the strength, use ovals for faces, or blur everything except the subject for a background blur effect. The saved picture is created from scratch with the areas changed, so the hidden details cannot be restored from it. Unlike online blur tools, the photo never leaves your browser.',
  steps: ['Open a photo. A sample photo with its caption blurred is loaded to try.', 'Press Find faces, or drag on the picture to mark each area; drag boxes to move or resize them.', 'Choose Blur, Pixelate or Solid box, and the strength.', 'Download the picture.'],
  faq: [
    ['Can a blur be undone?', 'Not from the saved picture: the blurred pixels replace the originals. Very light blur on large, simple text can sometimes still be guessed, so use a strong setting, or a solid box for numbers and documents.'],
    ['How does Find faces work, and is my photo sent anywhere?', 'A small face-detection model is downloaded from this site once and runs in your browser. The photo stays on your device. It finds most faces looking towards the camera; check the boxes and mark any it missed by dragging.'],
    ['Blur or pixelate?', 'Both hide details. Pixelating makes it obvious something was hidden; blurring looks softer. For ID numbers, plates and documents, a solid box is the safest.'],
    ['Is my photo uploaded?', 'No. It is edited in this tab, which has no network access.'],
  ],
  related: ['pixelate-image', 'blur-face', 'remove-exif'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'What to hide before sharing', list: ['Faces of children, and of people who did not agree to appear.', 'Car number plates and house numbers, which reveal where someone lives.', 'Names, addresses and barcodes on letters, parcels, badges and tickets.', 'Screens and documents in the background of office photos.', 'Reflections in windows and glasses that show more than intended.'], p: ['Also consider removing location data: saved copies here leave it out, and Remove photo location does it without changing the picture.'] },
  { h: 'Blur, pixelate or solid box', p: ['All three replace the original pixels in the saved picture. Blur looks softest and suits faces and backgrounds; pixelate makes clear something was hidden; a solid box hides everything and is the right choice for numbers, text and documents, where a light blur could sometimes still be guessed. Strength sets how much detail is removed, as a share of the picture’s size, so the effect looks the same on small and large photos.'] },
  { h: 'Background blur', p: ['Tick “Blur everything except the areas” and mark the subject to keep it sharp while the rest of the picture is blurred, a quick way to hide a busy or private background behind a person or product. Use ovals for people and rectangles for products and documents.'] },
];
