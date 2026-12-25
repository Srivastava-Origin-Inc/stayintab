import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'merge-csv', crate: 'sit-csv', ui: 'csv-tools', preset: { mode: 'merge' }, glyph: 'A+B', hub: 'everyday', name: 'Merge CSV files', h1: 'Merge CSV files into one',
  title: 'Merge CSV Files: Combine Into One, Columns Matched, No Upload',
  description: 'Combine several CSV files into one, matching columns by name even when their order differs. Add the source file name and remove duplicate rows.',
  blurb: 'Several CSV files into one, columns lined up.', frameHeight: 900,
  intro: 'Open two or more CSV files, such as monthly exports, one file per store or per team, and get one combined CSV. Columns are matched by their header names, so files with columns in a different order, or with an extra column, still line up: a file without a column simply leaves it empty. Add a column naming the file each row came from, and remove rows that appear in more than one file. The files are combined in your browser and never uploaded.',
  steps: ['Open or drop the CSV files. Two sample files are loaded to try.', 'Check the list: rows per file, and any columns a file does not have.', 'Choose whether to add the file name to each row and to remove duplicate rows.', 'Download the merged CSV.'],
  faq: [
    ['What if the files have different columns?', 'The merged file has every column from every file, in the order they first appear. Rows from a file that lacks a column get an empty value there, and the list shows which files lack which columns.'],
    ['Which separator does the result use?', 'The one the first file uses. Each file is read with its own separator, detected automatically, so comma and semicolon files can be merged together.'],
    ['How are duplicates found?', 'A row is a duplicate when every value matches an earlier row, from any file. The file name column, if added, is not counted.'],
    ['Are my files uploaded?', 'No.'],
  ],
  related: ['compare-csv', 'remove-duplicate-rows', 'csv-to-excel', 'excel-to-csv'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Combining exports safely', p: ['Monthly or regional exports often gain or lose a column over time, and pasting them together in a spreadsheet puts values under the wrong headings. Matching by header name keeps each value in its own column. Headers must be spelled the same way to match; “Email” and “email” are different columns, so rename one first if needed.'], list: ['Each file is read with its own separator.', 'A file with no header row can be merged by ticking nothing: rows are joined as they are.', 'Duplicate rows across files can be removed in the same step.'] },
];
