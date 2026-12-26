import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'csv-json',
  crate: 'sit-csv',
  glyph: 'csv',
  hub: 'developer',
  name: 'CSV ↔ JSON',
  h1: 'CSV viewer and CSV to JSON converter',
  title: 'CSV Viewer and CSV to JSON Converter (private)',
  description: 'Open a CSV as a table, check its columns, and convert CSV to JSON or JSON to CSV. Detects commas, semicolons and tabs. Runs locally.',
  blurb: 'View as a table; convert CSV ↔ JSON.',
  frameHeight: 680,
  intro: 'Open a CSV file to see it as a table with each column’s type and how many cells are filled, and to spot rows with the wrong number of fields. The delimiter (comma, semicolon, tab or pipe) is detected for you. Convert the file to JSON as objects or arrays, optionally turning numbers and true/false into JSON types while keeping IDs such as 00123 as text. Going the other way, an array of JSON objects becomes CSV, with nested objects flattened into columns like address.city. Exports from CRMs, banks and HR systems are exactly the files that should not be uploaded, so this runs locally.',
  steps: [
    'Paste CSV or open a file. The table and column summary appear at once.',
    'Check the warnings for rows with missing or extra fields.',
    'Choose JSON options and copy or save the JSON, or switch to JSON → CSV.',
  ],
  faq: [
    ['Why are my numbers still in quotes in the JSON?', 'Type conversion is off by default so nothing changes by surprise. Tick “Detect numbers and true/false”. Values with leading zeros stay text either way.'],
    ['Does it open Excel files?', 'Not directly. Save the sheet as CSV (UTF-8) in Excel first.'],
    ['How big a file can it handle?', 'Files of tens of megabytes work; the table shows the first 200 rows and the conversion covers them all.'],
  ],
  related: ['mt940-to-csv', 'json-formatter', 'yaml-json', 'json-compare', 'sql-formatter', 'excel-to-csv'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How the file is read',
    p: [
      'CSV has no single standard, so the viewer looks at the first lines and picks the delimiter that splits every line into the same number of fields: comma, semicolon (common in Europe, where the comma is the decimal mark), tab or pipe. You can override it. Fields in double quotes may contain the delimiter, line breaks and doubled quotes (""), following RFC 4180. A byte-order mark at the start, which Excel adds to UTF-8 files, is removed.',
      'The first row is used as the header. Empty header cells are named column1, column2 and so on, and repeated names get a suffix such as amount_2 so that every JSON key is unique.',
    ],
  },
  {
    h: 'The column summary',
    p: [
      'For each column the viewer shows its type (number, boolean, text or empty), how many cells are filled and how many distinct values it holds. That is often enough to spot a problem before importing: a numeric column that reads as text because of one stray value, an ID column with duplicates, or a column that is mostly empty. Rows with more or fewer fields than the header are listed by line number.',
    ],
  },
  {
    h: 'CSV to JSON',
    list: [
      'Array of objects: one object per row, keyed by the header. The usual choice for APIs and JavaScript.',
      'Array of arrays: the header row first, then each row as a list. Smaller, and keeps duplicate column names.',
      'Detect numbers and true/false: turns 12.50 into 12.5, true into true and empty cells into null. Values with leading zeros, such as 00123 or 0412 555 0101, stay as text, because they are usually IDs and phone numbers.',
    ],
    p: [],
  },
  {
    h: 'JSON to CSV',
    p: [
      'Paste an array of objects to get CSV. Columns are the union of all keys, in the order they first appear, so objects with missing fields leave empty cells. Nested objects become dotted columns such as address.city. Arrays inside an object are written as JSON text in one cell. Values containing the delimiter, quotes or line breaks are quoted correctly.',
    ],
  },
  {
    h: 'Opening the result in Excel',
    p: [
      'Excel guesses types as it opens a CSV, which can turn IDs into numbers and lose leading zeros, or turn codes like 1-2 into dates. To keep values as typed, use Data > From Text/CSV and set those columns to Text. Choose the semicolon delimiter if your Excel uses a comma as the decimal mark.',
    ],
  },
];
