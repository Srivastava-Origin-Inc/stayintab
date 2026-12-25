import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'contrast-checker', crate: 'sit-color', ui: 'color-converter', variantOf: 'color-converter', preset: { focus: 'contrast', fg: '#777777', bg: '#ffffff' },
  glyph: 'AA', hub: 'developer', name: 'Contrast checker', h1: 'Colour contrast checker (WCAG)',
  title: 'Color Contrast Checker: WCAG 2.2 AA and AAA, with Fixes',
  description: 'Check whether text colour on a background passes WCAG 2.2 AA and AAA for normal and large text, and get the nearest passing colour if it fails.',
  blurb: 'WCAG AA/AAA check with suggested fixes.', frameHeight: 980,
  intro: 'Check that text is readable for everyone, including people with low vision or colour blindness. Enter a text colour and a background in any format and see the contrast ratio, a live preview, and a pass or fail for each WCAG 2.2 requirement: normal and large text at AA and AAA, and user-interface parts. When a pair fails, the checker suggests the nearest text colour that passes, keeping the same hue, so a brand colour stays recognisable.',
  steps: ['Enter the text colour and the background colour, or pick them.', 'Read the ratio and the pass or fail chips.', 'If it fails, click a suggested colour to try it.'],
  faq: [
    ['What contrast ratio do I need?', 'For WCAG AA, 4.5:1 for normal text and 3:1 for large text (24 px, or 18.66 px bold). AAA asks for 7:1 and 4.5:1. Icons and form borders need 3:1.'],
    ['Is #777777 on white accessible?', 'Not for normal text: it is 4.47:1, just under 4.5:1. #767676 is the lightest grey that passes on white.'],
    ['Does it handle transparent colours?', 'Yes. A translucent text colour is first blended onto the background, as a browser would show it.'],
  ],
  related: ['color-converter', 'hex-to-rgb', 'rgb-to-hex', 'image-color-picker'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Large text, exactly', p: ['WCAG counts text as large at 18 points (24 CSS pixels) and above, or 14 points (about 18.66 pixels) and above when bold. Headings usually qualify; body text, captions, form labels and buttons usually do not, so they need 4.5:1 for AA. Placeholder text in inputs needs the same contrast if it carries information.'] }, { h: 'Beyond the ratio', p: ['Contrast is one part of readable design. Do not rely on colour alone to show meaning, such as red for errors: add an icon or text. Check focus outlines and input borders against their surroundings too; they need 3:1. Very thin or very small fonts can be hard to read even when they pass, so give them extra contrast.'] }
];
