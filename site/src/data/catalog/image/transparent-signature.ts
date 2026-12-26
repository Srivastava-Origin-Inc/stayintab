import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'transparent-signature', crate: 'sit-image', ui: 'remove-background', variantOf: 'remove-background', preset: { mode: 'paper', ai: false },
  glyph: 'SIG', hub: 'image', name: 'Transparent signature', h1: 'Make a transparent signature PNG',
  title: 'Transparent Signature: Photo of Signature to PNG, Free, No Upload',
  description: 'Turn a phone photo of your signature on paper into a clean transparent PNG for documents and emails. Removes shadows and grey paper. Nothing is uploaded.',
  blurb: 'Signature photo to clean transparent PNG.', frameHeight: 1000,
  intro: 'Sign a sheet of white paper, take a photo with your phone, and turn it into a signature image with a transparent background that you can place in Word, Google Docs, PDF editors or an email footer. The paper is removed even where the photo has a shadow, grey tint or uneven light, and the ink keeps its smooth pen edges. Choose to keep the pen’s colour or make it pure black or blue, then download a PNG cropped to whatever you need. Your signature never leaves your device, which is exactly where it should stay.',
  steps: ['Sign on white paper with a dark pen and photograph it in good light.', 'Open the photo here; Paper mode is already selected.', 'Move “Keep faint strokes” until thin lines are complete but the paper is gone.', 'Pick the ink colour and download the PNG.'],
  faq: [
    ['How do I take a good signature photo?', 'Use a dark pen, plain white paper and daylight or a bright room. Hold the phone straight above the page, avoid your own shadow, and fill most of the frame with the signature.'],
    ['Is it safe to make a signature image online?', 'Here, yes: the photo is processed in your browser and nothing is uploaded or stored. Keep the PNG somewhere private, as you would your signature.'],
    ['Can I sign a PDF with it?', 'Yes. Use Sign PDF: its Upload option does the same background removal and lets you place the signature on the page.'],
  ],
  related: ['passport-photo', 'sign-pdf', 'remove-background', 'resize-image', 'compress-image-to-20kb', 'remove-white-background'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Using your signature image', p: ['In Word or Google Docs, insert the PNG as a picture and set text wrapping to “in front of text” so it can sit on the signature line. In email, add it to your signature settings, keeping it small, about 200 pixels wide. For PDFs, Sign PDF places it directly on the page and can add the date. Because the background is transparent, the signature sits naturally on lines, boxes and coloured paper.'] }, { h: 'Black, blue or the pen’s own colour?', p: ['Many forms ask for blue ink so an original can be told from a copy, which is why blue is offered. Black prints most clearly and suits faxes and photocopies. Keeping the pen colour looks the most natural, as the scan of a real signature would.'] }
];
