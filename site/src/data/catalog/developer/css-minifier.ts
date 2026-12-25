import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'css-minifier', crate: 'sit-minify', ui: 'code-formatter', preset: { lang: 'css', mode: 'minify' },
  glyph: 'CSS', hub: 'developer', name: 'CSS minifier', h1: 'CSS minifier and formatter',
  title: 'CSS Minifier and Beautifier, Checked Safe',
  description: 'Minify CSS by removing comments and spaces that do not matter, or format it into readable rules. Strings, url() and calc() kept intact. Runs locally.',
  blurb: 'Smaller CSS, or neatly formatted.', frameHeight: 720,
  intro: 'Paste a stylesheet and press Minify to remove comments and every space CSS does not need, or Format to lay it out with one declaration per line, each selector of a list on its own line and nested rules indented. The tool reads CSS the way browsers do: it knows the difference between a selector, where a space means “descendant”, and a declaration, where spaces around colons and commas do not matter, and it never touches the inside of strings, url() values or calc() expressions, where spaces around + and − are required. Licence comments that start with /*! are kept. The result is checked against your CSS before it is shown, and nothing leaves your browser.',
  steps: ['Paste your CSS or open a .css file. A sample stylesheet is loaded.', 'Press Minify for the smallest file, or Format for readable CSS.', 'Check the size saved, or the formatted rules.', 'Copy the result or save it as a .css file.'],
  faq: [
    ['Will minifying change how my site looks?', 'No. Only comments and whitespace that CSS ignores are removed, and the last semicolon of each rule, which is optional. Selectors keep the spaces that change their meaning: a :hover and a:hover, or a [href] and a[href], are different and stay different.'],
    ['Does it merge rules or shorten colours?', 'No. Restructuring CSS, such as merging rules or turning #ffffff into #fff, saves a little more but can change which rule wins. This tool keeps every rule and value as written.'],
    ['Does it support modern CSS?', 'Yes: custom properties, nesting, @media, @supports, @layer, @container and @font-face are all read correctly, because the tool only works on tokens and never needs to know every property.'],
    ['Is my CSS uploaded?', 'No. It is processed in this tab.'],
  ],
  related: ['html-formatter', 'javascript-minifier', 'color-converter', 'html-minifier'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'What is removed, and what is not', list: ['Comments, except licence comments that start with /*! or mention @license.', 'Spaces around { } ; : and , and after ( and before ).', 'Spaces around the combinators > + ~ in selectors.', 'The semicolon after the last declaration of a rule.'], p: ['Spaces inside calc() and similar functions are kept, because CSS needs a space on each side of + and −. Spaces in selectors that mean “descendant”, such as nav a, are kept, as are spaces in values such as 0 auto, and everything inside strings and url().'] },
  { h: 'Format for reading, minify for shipping', p: ['Keep your stylesheet formatted while you work on it, so changes are easy to review, and minify the copy you publish. If you receive minified CSS, from a theme or a third-party widget, press Format to make it readable before you edit it, then minify it again. Both directions are checked, so switching back and forth never changes a rule.'] },
  { h: 'How much it saves', p: ['Hand-written CSS with comments and indentation usually shrinks by 20 to 40 percent. Stylesheets that are already minified gain almost nothing. The size before and after is shown under the result, in bytes or kilobytes.'] },
];
