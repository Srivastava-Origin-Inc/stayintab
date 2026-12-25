import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'json-compare',
  crate: 'sit-jsondiff',
  glyph: '{≠}',
  hub: 'developer',
  name: 'JSON compare',
  h1: 'Compare two JSON documents',
  title: 'JSON Compare: Diff Two JSON Files (ignores key order)',
  description: 'Compare two JSON documents by structure, not text. Key order is ignored; every difference is listed with its path. Runs locally.',
  blurb: 'Structural diff with paths; key order ignored.',
  frameHeight: 680,
  intro: 'Paste two JSON documents to see exactly what differs between them: values that changed, keys added or removed, and values whose type changed, such as a number that became a string. Each difference is listed with its path, like $.order.items[2].qty, so you can find it at once. Key order and number formatting are ignored, because they do not change what the JSON means. Arrays can be compared by position, regardless of order, or by matching objects on an ID field.',
  steps: [
    'Paste the original JSON on the left and the changed JSON on the right.',
    'Choose how arrays are compared: by position, ignoring order, or matched by a key such as id.',
    'Read the summary and the list of differences with their paths.',
  ],
  faq: [
    ['Why not just use a text diff?', 'Two JSON files can mean the same thing and still differ on every line, because of key order, spacing or 1.0 versus 1. A structural compare ignores those and shows only real differences.'],
    ['Are my files uploaded?', 'No. Both documents are compared in WebAssembly inside a sandbox that cannot make network requests.'],
    ['How large can the files be?', 'Several megabytes each compare in about a second. The list shows the first 2,000 differences.'],
  ],
  related: ['json-formatter', 'text-compare', 'yaml-json'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'What counts as a difference',
    p: ['The compare reads both documents as data, so it reports changes in meaning and ignores changes in layout.'],
    list: [
      'Changed: the same path holds a different value of the same type, such as "status": "open" becoming "closed".',
      'Added and removed: a key or array element exists on only one side.',
      'Type changed: the same path holds a different kind of value, such as 42 becoming "42", or an object becoming null. These are a common cause of API bugs and are listed separately.',
      'Ignored: key order, whitespace, indentation, and number spelling such as 1, 1.0 and 1e0.',
    ],
  },
  {
    h: 'Reading the paths',
    p: [
      'Each difference has a path in JSONPath style. $ is the whole document, .name steps into a key, and [2] picks the third element of an array (counting starts at zero). Keys with spaces or symbols are written in brackets, such as $["order id"]. When arrays are matched by a key, the path names the element by its key value instead of its position, for example $.items[?(@.id==7)].qty, which stays meaningful even if items were reordered.',
    ],
  },
  {
    h: 'Choosing how arrays are compared',
    list: [
      'By position (default): element 0 with element 0, and so on. Right for ordered data such as steps, coordinates or a sorted list. One insertion near the start shifts everything after it, so many differences appear.',
      'Ignore order: elements are matched by content wherever they are. Right for sets such as tags or permissions. Duplicates are counted, so [1, 1] differs from [1].',
      'Match by key: objects in arrays are paired by a field such as id, sku or accountId, then compared field by field. Right for lists of records, such as API results, where order is not guaranteed.',
    ],
    p: [],
  },
  {
    h: 'Good uses',
    list: [
      'An API response before and after a deployment, to catch fields that changed type or disappeared.',
      'Configuration exported from two environments.',
      'A test fixture against the actual output of a failing test.',
      'Two versions of an OpenAPI or JSON Schema document.',
    ],
    p: ['If either side is not valid JSON, the error names the side, line and column. The JSON formatter is the quickest way to fix it.'],
  },
];
