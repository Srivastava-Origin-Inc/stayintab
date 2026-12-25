import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'javascript-minifier', crate: 'sit-minify', ui: 'code-formatter', preset: { lang: 'js', mode: 'minify' }, variantOf: 'javascript-formatter',
  glyph: 'JS↓', hub: 'developer', name: 'JavaScript minifier', h1: 'JavaScript minifier',
  title: 'JavaScript Minifier: Minify JS Safely, Free',
  description: 'Minify JavaScript by removing comments and whitespace, keeping licence comments and every line break that matters. Shows the size saved. No upload.',
  blurb: 'Smaller JavaScript that runs the same.', frameHeight: 760,
  intro: 'Make a script smaller before you put it on a page or in a bookmarklet. The minifier removes comments and all whitespace JavaScript does not need, while keeping licence comments that start with /*! or contain @license, and keeping a line break wherever automatic semicolon insertion or a statement such as return depends on it. Spaces are kept only where two tokens would otherwise run together, such as a + +b. Strings, template literals and regular expressions are copied exactly. The result is checked token by token against your code before it is shown, and the size saved is reported. It all runs inside your browser.',
  steps: ['Paste your JavaScript or open a .js file. A sample is loaded.', 'The minified code appears at once, with the size before and after.', 'Copy it or save it as a .js file.', 'Press Format to make minified code readable again.'],
  faq: [
    ['How does it compare with Terser or esbuild?', 'Those tools also rename variables and rewrite expressions, so their output is smaller, often by half. This tool only removes whitespace and comments, typically 15 to 40 percent, but it cannot change what your code does. For a production build pipeline, use a build tool; for a quick, safe minify of a script, this is enough.'],
    ['Will my code still work?', 'Yes. Every token is kept in order, and each line break that could change how semicolons are inserted is kept. The result is compared with your code before it is shown; if anything would differ, you get a message instead.'],
    ['Are licence comments kept?', 'Yes. Comments starting with /*! or //!, or containing @license or @preserve, stay in the output.'],
    ['Is my code uploaded?', 'No. It is minified in this tab.'],
  ],
  related: ['javascript-formatter', 'css-minifier', 'html-minifier'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'What is removed', list: ['Comments, except licence comments (/*! …, //! …, @license, @preserve).', 'Spaces and indentation, except where two words or numbers would run together, or where joining two characters would make a different operator, as in a + +b.', 'Line breaks, except where JavaScript could insert a semicolon differently without them.'], p: ['Strings, template literals, including the code inside ${…}, and regular expressions are copied exactly, character for character.'] },
  { h: 'Good uses for a quick minify', list: ['Bookmarklets, which must fit on one line.', 'Small scripts pasted into a CMS, a tag manager or an HTML email footer.', 'Snippets embedded in a page where every kilobyte counts.', 'Sharing a script in a chat or ticket without long comments.'], p: ['For applications built with a bundler, keep using its minifier; it can also remove unused code.'] },
  { h: 'A safety check on every result', p: ['After minifying, the tool reads the result again and compares it with your code: the same tokens in the same order, and the same line breaks wherever one could change the meaning. If the check fails, nothing is shown, so a result you copy always does what your original did. We also test the minifier on thousands of real library files, checking that every result still parses.'] },
];
