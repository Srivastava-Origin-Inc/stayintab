import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'blur-face', crate: 'sit-image', ui: 'blur-image', variantOf: 'blur-image', preset: { faces: true },
  glyph: 'FACE', hub: 'image', name: 'Blur faces', h1: 'Blur faces in photos',
  title: 'Blur Faces in Photos Automatically, On Your Device',
  description: 'Find and blur every face in a photo automatically with a model that runs in your browser, then fix any it missed. Free, private, nothing uploaded.',
  blurb: 'Find and blur faces automatically.', frameHeight: 1100, worker: true,
  intro: 'Sharing photos of events, schools, protests, streets or workplaces often means hiding the faces of people who did not agree to appear. Press Find faces and a face-detection model, downloaded from this site once and run in your browser, marks every face it finds with an oval; blur, pixelate or cover them all at once. Large photos are also searched in overlapping sections, so small faces in group shots are found too. Check the result, remove any box that is not a face, and drag over any face that was missed. Your photos are never uploaded, which matters most for exactly the pictures you are trying to protect.',
  steps: ['Open a photo. A sample is loaded to show how blurring looks.', 'Press Find faces; the first time, the face finder loads (about 3 MB).', 'Remove wrong boxes, and drag over any faces that were missed.', 'Choose Blur, Pixelate or Solid box and download.'],
  faq: [
    ['Does it find every face?', 'It finds most faces looking roughly towards the camera, including small ones in group photos. Faces in profile, turned away, in shadow or partly covered can be missed, and sometimes a pet or a pattern is marked. Always check before sharing.'],
    ['Is face detection the same as face recognition?', 'No. The model only finds where faces are; it does not identify anyone, and nothing about the faces is stored or sent anywhere.'],
    ['Where does the model come from?', 'It is the Ultra-Light-Fast-Generic-Face-Detector, published under the MIT licence, compiled to WebAssembly and served from this site.'],
    ['Is my photo uploaded?', 'No. Faces are found and blurred in this tab.'],
  ],
  related: ['blur-image', 'pixelate-image', 'remove-exif'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How faces are found', p: ['The face finder is a small neural network, the Ultra-Light-Fast-Generic-Face-Detector, published under the MIT licence. It looks at a 640 × 480 copy of the photo and, for larger photos, at overlapping sections too, then reports each face with a confidence score; boxes below 70 % are ignored. The model is compiled to WebAssembly and runs in a background task in your browser, so the page stays responsive and nothing is sent anywhere.'], list: ['Works best on faces looking towards the camera.', 'Small faces in group photos are found by the section search.', 'Profiles, faces in deep shadow and covered faces can be missed: drag over them.'] },
  { h: 'Privacy and consent', p: ['Many organisations ask for faces to be hidden before photos are published: schools and clubs for children, employers for staff who have not agreed, and journalists for bystanders. Blurring faces does not remove other identifying details, such as name badges, distinctive clothing or tattoos, so look at the whole picture before sharing, and mark anything else that identifies someone.'] },
];
