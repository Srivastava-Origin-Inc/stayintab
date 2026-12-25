import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'hex-to-rgb', crate: 'sit-color', ui: 'color-converter', variantOf: 'color-converter', preset: { value: '#1f3a8a' },
  glyph: '#→R', hub: 'developer', name: 'HEX to RGB', h1: 'HEX to RGB converter',
  title: 'HEX to RGB Converter: Hex Color Codes to rgb() and More',
  description: 'Convert hex colour codes such as #1f3a8a to RGB, rgba(), HSL and OKLCH instantly, with copy buttons, shades and a contrast check.',
  blurb: '#hex to rgb(), rgba(), HSL and more.', frameHeight: 980,
  intro: 'Paste a hex colour code, with or without the #, in 3, 4, 6 or 8 digits, and get its RGB values ready for CSS, code or a design tool: modern rgb(31 58 138), classic rgb(31, 58, 138) or rgba() when the code includes transparency. The same colour is shown in HSL, OKLCH and other formats, with lighter and darker shades and a contrast check against white and black.',
  steps: ['Paste a hex code such as #1f3a8a or 1f3a8a.', 'Copy the RGB line you need: modern or legacy syntax.', 'Use the shades or the contrast checker below if you need variations.'],
  faq: [
    ['How is hex converted to RGB?', 'A 6-digit hex code is three pairs of base-16 digits for red, green and blue. #1f3a8a means red 1f = 31, green 3a = 58, blue 8a = 138, so rgb(31 58 138).'],
    ['What about 3-digit and 8-digit hex?', 'A 3-digit code doubles each digit: #abc is #aabbcc. An 8-digit code adds alpha: #1f3a8a80 is the colour at about 50 percent opacity, rgba(31, 58, 138, 0.502).'],
    ['Which RGB syntax should I use in CSS?', 'Both work in all current browsers. rgb(31 58 138 / 50%) is the modern form; rgba(31, 58, 138, 0.5) is the older one.'],
  ],
  related: ['rgb-to-hex', 'color-converter', 'contrast-checker', 'image-color-picker'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Reading a hex code by eye', p: ['Each pair of hex digits is one channel, from 00 (none) to ff (full). The first digit of each pair matters most: #f00 is pure red, #0f0 pure green, #00f pure blue, and equal pairs such as #777777 are greys. A code where all pairs are high, like #f4f1ea, is a light, soft colour; all low, like #1b1f2a, a dark one. The converter gives the exact numbers and the same colour in every other format.'] }, { h: 'Hex in design tools and code', p: ['Figma, Photoshop, Canva and most brand guides list hex codes; CSS, SVG and Android accept them directly, while some APIs, charting libraries and older apps want RGB numbers. iOS and macOS code often wants channels from 0 to 1: divide each RGB value by 255.'] }
];
