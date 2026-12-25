import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'color-converter', crate: 'sit-color', glyph: '#c0', hub: 'developer', name: 'Colour converter', h1: 'Colour converter and contrast checker',
  title: 'Color Converter: HEX, RGB, HSL, OKLCH, with WCAG Contrast Check',
  description: 'Convert any colour between HEX, RGB, HSL, HWB, OKLCH, OKLab and CMYK, see tints and shades, and check text contrast against WCAG AA and AAA.',
  blurb: 'HEX, RGB, HSL, OKLCH and WCAG contrast.', frameHeight: 980,
  intro: 'Paste a colour in any CSS format, or pick one, and get it in every other: HEX, RGB, HSL, HWB, OKLCH, OKLab and an approximate CMYK, each ready to copy into code or a design tool. The closest CSS colour name is shown, plus ten lighter and darker versions built in OKLCH, the perceptual colour space modern CSS uses, so the steps look even. Below, the contrast checker tells you whether text in one colour is readable on another under WCAG 2.2, for normal and large text at AA and AAA, and suggests the nearest colour that passes when it does not.',
  steps: [
    'Type or paste a colour (#c2185b, rgb(194 24 91), hsl(…), oklch(…) or a name like teal), or use the picker.',
    'Copy the format you need.',
    'Click a shade to use it instead.',
    'In the contrast checker, enter a text and a background colour to see the ratio and which WCAG levels pass.',
  ],
  table: {
    caption: 'WCAG 2.2 contrast minimums',
    head: ['What', 'Ratio needed'],
    rows: [
      ['Normal text, AA', '4.5 : 1'],
      ['Large text (24 px, or 18.66 px bold), AA', '3 : 1'],
      ['Normal text, AAA', '7 : 1'],
      ['Large text, AAA', '4.5 : 1'],
      ['Icons, borders of inputs and other UI parts, AA', '3 : 1'],
    ],
  },
  faq: [
    ['What is OKLCH and why use it?', 'OKLCH describes a colour by lightness, chroma (colourfulness) and hue in a space designed to match how people see. Changing lightness in OKLCH keeps the colour looking like the same hue, which makes it good for building palettes and accessible shades. All current browsers support oklch() in CSS.'],
    ['Why is my contrast 4.47 and not 4.5?', 'WCAG compares the exact ratio with the threshold, without rounding up, so 4.47 fails AA for normal text. The tool shows two decimals, rounded down, for that reason.'],
    ['Is the CMYK value right for printing?', 'It is a simple conversion from screen colour. Printers convert with colour profiles for their inks and paper, so ask your printer for exact values.'],
  ],
  related: ['png-to-ico', 'image-color-picker', 'contrast-checker', 'hex-to-rgb'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'The formats',
    list: [
      'HEX: #rrggbb, the most common form in CSS and design tools; 8 digits add transparency.',
      'RGB: red, green and blue from 0 to 255. rgb(194 24 91) is the modern CSS form; rgb(194, 24, 91) the classic one.',
      'HSL and HWB: hue in degrees with saturation and lightness, or whiteness and blackness. Handy for adjusting a colour by hand.',
      'OKLCH and OKLab: perceptual colour spaces from CSS Color 4. Equal steps in lightness look equally different, which makes them the best choice for palettes and accessible shades.',
      'CMYK: a rough print equivalent; real print values depend on the printer’s profile.',
    ],
    p: [],
  },
  {
    h: 'How contrast is calculated',
    p: [
      'WCAG measures the relative luminance of the two colours, a weighted mix of red, green and blue that matches how bright each looks, and divides the lighter by the darker, after adding 0.05 to each. The result runs from 1:1 (no contrast) to 21:1 (black on white). Suggestions keep the hue and chroma of your text colour in OKLCH and move only its lightness, the smallest change that reaches the target.',
    ],
  },
];
