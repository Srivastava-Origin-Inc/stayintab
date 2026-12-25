import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'csv-to-excel', crate: 'sit-sheet', glyph: '→XLS', hub: 'everyday', name: 'CSV to Excel', h1: 'Convert CSV to Excel',
  title: 'CSV to Excel Converter: XLSX with Leading Zeros Kept, No Upload',
  description: 'Turn CSV files into an Excel workbook, one sheet per file. Numbers and dates become values; leading zeros and long IDs are kept. No upload.',
  blurb: 'CSV files to one xlsx, leading zeros kept.', frameHeight: 820,
  intro: 'Open one or more CSV files, or paste CSV text, and download an Excel workbook with a sheet for each file. The separator is detected for you, numbers and ISO dates become real Excel values, and the header row is bold, frozen and has filters. Opening a CSV directly in Excel often damages it: postal codes such as 02134 lose their zero, long card and account numbers turn into 4.1E+15, and accented letters break. This converter keeps leading zeros and long numbers as text, reads UTF-8 correctly, and runs entirely in your browser.',
  steps: ['Open or drop CSV files, or paste CSV text. Sample data is loaded to try.', 'Check the first rows: the separator is detected and shown.', 'Choose whether numbers and dates become Excel values, and whether the first row is a header.', 'Download the .xlsx file.'],
  faq: [
    ['Why not just open the CSV in Excel?', 'Excel guesses types as it opens a CSV and cannot undo the damage: 02134 becomes 2134, 4111111111111111 becomes 4111111111111110 shown as 4.11111E+15, and dates may swap day and month. Converting here keeps every value as written and only turns plain numbers and ISO dates into values.'],
    ['Which values stay as text?', 'Numbers with leading zeros, whole numbers of 12 digits or more (card, account, invoice and phone numbers), numbers with spaces or thousands separators, and anything else that is not a plain number. Formulas such as =1+1 are written as text, so they do not run.'],
    ['Can I combine several CSV files?', 'Yes. Each file becomes its own sheet, named after the file, in one workbook.'],
    ['Is my data uploaded?', 'No. The workbook is made in this tab.'],
  ],
  related: ['excel-to-csv', 'csv-json', 'json-formatter', 'merge-csv'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How values are turned into cells', p: ['With “Numbers and dates as Excel values” on, a plain number such as 149.50 or -3 becomes a number cell that can be summed and sorted, and an ISO date such as 2026-11-03 becomes a real date. Everything else is written exactly as text. Turn it off to keep every value as text.'], list: ['Leading zeros keep a value as text: 02134 stays 02134.', 'Whole numbers of 12 digits or more stay text, so they are not rounded or shown as 4.1E+15.', 'Numbers written with spaces, commas or currency signs stay text, because their meaning depends on the country.', 'Text that starts with = is written as text, not as a formula.'] },
  { h: 'Separators, quotes and encodings', p: ['The separator, comma, semicolon, tab or pipe, is detected from the first rows and shown, with the rows as read, so a wrong guess is visible before you download. Fields in double quotes may contain the separator, quotes written as two quotes, and line breaks. Files are read as UTF-8, with or without a BOM.'] },
];
