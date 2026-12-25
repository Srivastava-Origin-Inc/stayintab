import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'javascript-formatter', crate: 'sit-minify', ui: 'code-formatter', preset: { lang: 'js', mode: 'format' },
  glyph: 'JS', hub: 'developer', name: 'JavaScript formatter', h1: 'JavaScript formatter and beautifier',
  title: 'JavaScript Formatter and JS Beautifier, with Minify',
  description: 'Beautify minified or messy JavaScript: indented blocks, spaced operators, one statement per line. Or minify it. Every result checked against your code.',
  blurb: 'Readable JS from minified code, or minified.', frameHeight: 760,
  intro: 'Paste JavaScript, whether a minified bundle, a snippet from the console or a script copied from a page, and get it laid out with indented blocks, one statement per line, spaces around operators and after keywords, and switch cases indented beneath their switch. Short object literals stay on one line. Strings, template literals and regular expressions are never touched; the tool tells a regular expression from a division sign the way JavaScript does. Line breaks that change how JavaScript inserts semicolons are kept exactly as they were, so the formatted code runs the same. Press Minify to remove comments and whitespace instead. Your code is processed in this tab and never uploaded.',
  steps: ['Paste your JavaScript or open a .js file. A sample is loaded.', 'Choose 2 spaces, 4 spaces or tabs.', 'Press Format for readable code, or Minify for compact code.', 'Copy the result or save it as a .js file.'],
  faq: [
    ['Can it rename variables to make files smaller?', 'No. Renaming and other rewrites can change what code does, for example when names are used by other scripts. This tool only changes whitespace and removes comments, which is safe.'],
    ['Why does it keep some line breaks when minifying?', 'JavaScript inserts semicolons automatically at some line breaks, and a few statements, such as return, end at a line break. Where removing a line break could change the code, it is kept. Most code shrinks just as much; the kept breaks cost one byte each.'],
    ['Does it support TypeScript or JSX?', 'Modern JavaScript is supported: classes with private fields, async functions, optional chaining, template literals and modules. JSX and TypeScript-only syntax such as type annotations may not be read correctly.'],
    ['Is my code uploaded?', 'No. It is processed in this tab, which has no network access.'],
  ],
  related: ['json-formatter', 'javascript-minifier', 'regex-tester', 'css-formatter', 'sql-formatter'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How the code is laid out', list: ['Blocks open with { at the end of the line and close on their own line, indented one level per block.', 'Statements end their line; the three parts of a for loop stay together.', 'Operators, arrows and the parts of a conditional get spaces; calls and property access do not.', 'case and default labels are indented inside switch, with their statements one level deeper.', 'Short object literals and destructuring, such as const { a, b } = obj, stay on one line.'], p: ['Comments are kept in place, and a blank line you left between statements is kept.'] },
  { h: 'Why line breaks are treated with care', p: ['JavaScript adds missing semicolons at some line breaks. Joining return and the value after it onto one line, or splitting a++ across a line break, would change what the code does. The formatter knows these cases: a line break that could change the meaning is kept exactly as you wrote it, and a new one is never added where it could matter. Every result is then checked token by token against your code.'] },
  { h: 'Beautifying minified code', p: ['Minified scripts from websites and libraries become readable again: one statement per line, indented blocks and spaced operators. Variable names shortened by a minifier stay short, because the original names are not in the file, but the structure is easy to follow, which is usually enough to find a bug or see what a script does.'] },
];
