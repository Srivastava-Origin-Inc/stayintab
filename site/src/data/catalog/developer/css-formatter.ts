import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'css-formatter', crate: 'sit-minify', ui: 'code-formatter', preset: { lang: 'css', mode: 'format' }, variantOf: 'css-minifier',
  glyph: 'CSS', hub: 'developer', name: 'CSS formatter', h1: 'CSS formatter and beautifier',
  title: 'CSS Formatter: Beautify Minified CSS Online',
  description: 'Turn minified or messy CSS into readable rules: one declaration per line, selectors listed, nested rules indented. Checked against your CSS. No upload.',
  blurb: 'Readable CSS from minified or messy code.', frameHeight: 720,
  intro: 'Unpack a minified stylesheet, or tidy CSS that grew without a style guide. The formatter puts each rule’s declarations on their own lines with a space after the colon, lists each selector of a group on its own line, adds the optional semicolon after the last declaration, and indents rules inside @media, @supports and nested CSS. Values are left as written, apart from a space after commas, so colours, url() addresses and calc() expressions are unchanged. Comments stay where they were. Before showing the result, the tool checks that it contains exactly the same CSS as your input, and all of it happens in your browser.',
  steps: ['Paste minified or messy CSS, or open a .css file. A sample is loaded.', 'Choose 2 spaces, 4 spaces or tabs.', 'Read or copy the formatted CSS.', 'Press Minify to compress it again when you are done.'],
  faq: [
    ['Can it beautify CSS from a minified bundle?', 'Yes. Minified CSS from build tools is formatted back into one rule per block and one declaration per line. Class names shortened by the build stay short, since the original names are not in the file.'],
    ['Does it sort properties?', 'No. Property order can matter in CSS, because a later declaration overrides an earlier one, so the order is kept.'],
    ['What about SCSS or Less?', 'Plain CSS, including native nesting, is supported. Sass and Less syntax such as // comments or mixins may not be read correctly; compile to CSS first.'],
    ['Is my CSS uploaded?', 'No. It is formatted in this tab.'],
  ],
  related: ['css-minifier', 'html-formatter', 'javascript-formatter'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How the formatted CSS is laid out', list: ['Each rule starts on a new line, with its selector list one selector per line.', 'Declarations go one per line, indented, as property: value; with the final semicolon added.', 'Rules inside @media, @supports, @layer and nested CSS are indented one more level.', 'A blank line separates top-level rules; comments stay where they were.'], p: ['Combinators get a space on each side, so .menu>li becomes .menu > li, which reads the same to the browser.'] },
  { h: 'Reading CSS from other sites and tools', p: ['Stylesheets from themes, frameworks and browser developer tools often arrive minified on one long line. Formatting them is the quickest way to find a rule, see which media query it belongs to and copy only what you need. Because the formatter only changes whitespace, the formatted copy behaves exactly like the original.'] },
  { h: 'Consistent style for a team', p: ['Formatting every stylesheet the same way, with the same indent and one declaration per line, keeps code reviews about real changes instead of spacing. Pick 2 spaces, 4 spaces or tabs to match your project. Comments and the order of rules and properties are never changed, so formatting a file twice gives the same result, and diffs stay small.'] },
];
