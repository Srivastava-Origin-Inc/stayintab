import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'image-color-picker', crate: 'sit-color', glyph: 'PICK', hub: 'image', name: 'Image colour picker', h1: 'Pick colours from an image',
  title: 'Image Color Picker: HEX and RGB from a Photo, No Upload',
  description: 'Pick any colour from a photo or screenshot as HEX, RGB, HSL or OKLCH, with a magnifier, and get its main colours as a palette. No upload.',
  blurb: 'Colour codes from any pixel, and a palette.', frameHeight: 1240,
  intro: 'Open a photo, a screenshot or a logo, point at it to magnify the pixels, and click or tap to pick a colour. You get its HEX, RGB, HSL, OKLCH and CMYK values with copy buttons, its closest CSS name, and a list of every colour you pick. The tool also finds the picture’s main colours, with the share of the picture each one covers, ready to copy as a list or as CSS variables. Screenshots can be pasted straight in. The picture is read inside your browser and never uploaded.',
  steps: ['Open, drop or paste a picture. A sample photo is loaded to try.', 'Point at the picture to magnify it; click or tap to pick a colour.', 'Copy the HEX, RGB, HSL or OKLCH value.', 'Use the main colours below for a palette, and copy them as a list or CSS variables.'],
  faq: [
    ['Why does the colour change slightly from pixel to pixel?', 'Photos have fine noise and JPEG blocks, so neighbouring pixels differ a little. Choose “Average of 3 × 3” or “5 × 5” to pick the typical colour of a small area instead of one pixel.'],
    ['Can I pick a colour from my screen?', 'Take a screenshot, then paste it here with Ctrl+V or ⌘V and pick from it.'],
    ['How are the main colours found?', 'The picture’s pixels are grouped by similarity (median cut), and each group’s average colour is shown with the share of the picture it covers.'],
    ['Is my picture uploaded?', 'No. It is opened and read in this tab.'],
  ],
  related: ['color-converter', 'remove-background', 'compress-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Picking exactly the colour you want', p: ['Point at the picture and a magnifier shows the pixels around the pointer, with the chosen one outlined, so you can land on a single pixel of a thin line or a small icon. On a phone, touch and drag: the magnifier follows your finger and the colour is picked when you lift it. With a keyboard, focus the picture and use the arrow keys (Shift moves ten pixels) and Enter.'], list: ['“Average of 3 × 3” or “5 × 5” evens out the noise in photos.', 'Every colour you pick is kept in a list to copy at once.', 'Phone photos are shown upright, as taken.'] },
  { h: 'Main colours and palettes', p: ['The main colours are found by grouping all the picture’s pixels by similarity and taking each group’s average, the median cut method used by many image tools. Each colour is shown with the share of the picture it covers, largest first. Choose 5, 8 or 12 colours, click one to see its codes, and copy the set as a list of HEX codes or as CSS custom properties for a stylesheet.'] },
  { h: 'Why colours may differ from the original design', p: ['A photo or screenshot only holds the colours as they were captured or displayed. JPEG compression shifts colours slightly, screens with wide colour ranges can be captured differently, and shadows and lighting change how a printed colour photographs. For a brand colour, use the value from the design file when you have it, and the picked value as a close match when you do not.'] },
];
