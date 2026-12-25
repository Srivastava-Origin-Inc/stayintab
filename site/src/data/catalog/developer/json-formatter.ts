import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'json-formatter',
  crate: 'sit-json',
  glyph: '{ }',
  hub: 'developer',
  name: 'JSON formatter',
  h1: 'JSON formatter and validator',
  title: 'JSON Formatter and Validator (runs locally)',
  description: 'Format, minify and validate JSON in your browser. Exact line and column for every error. Nothing is uploaded.',
  blurb: 'Pretty-print, minify and find the exact error.',
  frameHeight: 560,
  intro: 'Paste JSON or open a file to pretty-print it, minify it or find exactly where it breaks. Key order is kept as written, and large integers stay exact. The formatter is compiled from Rust to WebAssembly and runs inside a sandbox that has no network access, so the data you paste never leaves this tab.',
  steps: [
    'Paste JSON into the box, or choose Open file.',
    'Pick an indent and press Format, or press Minify for a single line.',
    'If the JSON is invalid, the error names the line and column; Go to error selects it.',
    'Copy the result or Save it as a file.',
  ],
  table: {
    caption: 'Common JSON errors',
    head: ['Error', 'Usual cause'],
    rows: [
      ['trailing comma', 'A comma after the last item of an object or array. JSON allows none.'],
      ['key must be a string', 'Keys need double quotes: {"id": 1}, not {id: 1}.'],
      ['expected value', 'Single quotes, a stray comma, or a JavaScript value like undefined or NaN.'],
      ['control character', 'A raw tab or newline inside a string; write \\t or \\n instead.'],
      ['EOF while parsing', 'The text stops early: a missing closing brace or bracket.'],
    ],
  },
  faq: [
    ['Is my JSON sent anywhere?', 'No. The page that does the work is a sandboxed frame whose security policy blocks every network request. You can check in your browser’s developer tools: pasting and formatting makes no requests.'],
    ['Does it change the order of keys?', 'No. Keys come out in the order they went in.'],
    ['How large a file can it handle?', 'Files of tens of megabytes format in a second or two on a laptop. The limit is your browser’s memory, not a server.'],
    ['Does it accept comments or trailing commas (JSON5)?', 'Not yet. It checks strict JSON, which is what APIs expect, and points at the comment or comma that breaks it.'],
  ],
  related: ['jwt-decoder', 'xml-formatter', 'text-compare', 'yaml-json'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'What strict JSON allows',
    p: [
      'JSON looks like JavaScript, but it is stricter, and most "invalid JSON" errors come from writing it the JavaScript way. A JSON text is one value: an object, array, string, number, true, false or null. Objects and arrays may nest to any depth.',
    ],
    list: [
      'Strings and object keys use double quotes. Single quotes are not allowed.',
      'No comma after the last item in an object or array.',
      'No comments, neither // nor /* */.',
      'Numbers have no leading zeros (007), no leading plus sign, and no NaN or Infinity.',
      'Tabs and newlines inside a string must be escaped as \\t and \\n.',
    ],
  },
  {
    h: 'Format, minify or validate',
    p: [
      'Format adds line breaks and indentation so a person can read the structure. Use it on API responses, log lines and config files. Minify does the opposite and removes every space that is not inside a string, which is what you want before pasting JSON into an environment variable, a query string or a test fixture. Both validate the input first, so a broken document never produces output that looks fine.',
      'When the input is invalid, the message names the first problem with its line and column. JSON errors often show up a little after the real mistake: a missing closing quote, for example, is reported where the parser finally gives up. Go to error selects the reported spot so you can look just before it.',
    ],
  },
  {
    h: 'What formatting can change',
    p: [
      'Only the whitespace between values. Every key, value and escape is copied exactly as written, in the same order, so the output means the same to any program and differs from the input only in line breaks and indentation. That matters before you paste it back into a system that compares text byte by byte.',
    ],
    list: [
      'Numbers stay as typed: 125.50 stays 125.50, 1e3 stays 1e3, and a 30-digit ID keeps every digit. Numbers too large for most programs, such as 1e400, are valid JSON and are kept too.',
      'Escapes in strings stay as typed: \\u00e9 is not turned into é, and \\/ stays \\/.',
      'If an object repeats a key, both copies are kept and a warning names the key and its line. Most programs read only the last one, so a repeated key usually loses data and is worth fixing at the source.',
      'A byte order mark at the start of a file is dropped; it is not part of the JSON.',
    ],
  },
  {
    h: 'Why format JSON locally',
    p: [
      'The JSON people need to read is often the JSON they should not share: API responses with access tokens, webhook bodies with customer names, exported records with account numbers. Many online formatters send the text to a server, and some keep it. This tool runs as WebAssembly inside a frame that the browser forbids from making network requests, so the data never leaves your machine. The About page explains how to check that yourself.',
    ],
  },
];
