import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'rgb-to-hex', crate: 'sit-color', ui: 'color-converter', variantOf: 'color-converter', preset: { value: 'rgb(31 58 138)' },
  glyph: 'R→#', hub: 'developer', name: 'RGB to HEX', h1: 'RGB to HEX converter',
  title: 'RGB to HEX Converter: rgb() Values to Hex Color Codes',
  description: 'Convert RGB and RGBA values to hex colour codes, including 8-digit hex with transparency, plus HSL and OKLCH. Copy with one click.',
  blurb: 'rgb() and rgba() to #hex codes.', frameHeight: 980,
  intro: 'Type RGB values the way you have them, rgb(31, 58, 138), rgb(31 58 138), rgba(31, 58, 138, 0.5) or even just 31 58 138 inside rgb(), and get the hex code for CSS, HTML, design tools and brand guides. Transparency becomes an 8-digit hex code. The colour is also shown in HSL, OKLCH and other formats, with shades and a contrast check.',
  steps: ['Type the RGB values, such as rgb(31, 58, 138).', 'Copy the HEX line.', 'Use the shades or contrast checker below if needed.'],
  faq: [
    ['How is RGB converted to hex?', 'Each channel from 0 to 255 becomes two base-16 digits: 31 is 1f, 58 is 3a, 138 is 8a, so rgb(31 58 138) is #1f3a8a.'],
    ['How is transparency written in hex?', 'As a fourth pair: 50 percent opacity is 80 (128 of 255), so rgba(31, 58, 138, 0.5) becomes #1f3a8a80.'],
    ['Can I enter percentages?', 'Yes, for example rgb(12% 23% 54%).'],
  ],
  related: ['hex-to-rgb', 'color-converter', 'contrast-checker'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Where RGB values come from', p: ['Colour pickers in screen-capture apps, browser developer tools, Excel and Office, and many APIs report colours as three numbers from 0 to 255. Converting to hex gives the compact code that brand guides, CSS and design tools use. Values above 255 are capped, and decimals are rounded to the nearest whole step.'] }, { h: 'Checking the colour', p: ['The swatch shows the colour as your screen displays it, with the closest CSS colour name, and the contrast line shows how readable it is as text on white or black. If you are choosing a text colour, use the contrast checker below to make sure it passes WCAG.'] }, { h: "Short hex and named colours", p: ["When each pair of digits repeats, such as #ffcc00, CSS also accepts the 3-digit short form #fc0; the converter shows the full form, which every tool accepts. If your colour matches one of the 148 CSS colour names exactly, such as rgb(0 128 128) for teal, the name is shown too, and otherwise the closest name, which helps when describing a colour in words."] }
];
