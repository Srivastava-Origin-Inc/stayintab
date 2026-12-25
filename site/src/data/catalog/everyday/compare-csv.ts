import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'compare-csv', crate: 'sit-csv', ui: 'csv-tools', preset: { mode: 'compare' }, glyph: 'A≠B', hub: 'everyday', name: 'Compare CSV files', h1: 'Compare two CSV files',
  title: 'Compare CSV Files: Added, Removed and Changed Rows, No Upload',
  description: 'Compare two versions of a CSV file by an ID column or whole rows. See rows added, removed and changed, cell by cell, and download the differences.',
  blurb: 'Rows added, removed and changed, cell by cell.', frameHeight: 1100,
  intro: 'Paste or open the old and the new version of a CSV file, such as two exports of a customer list, a price list or a bank statement, and see exactly what changed. Rows are matched by an ID column, which the tool finds for you, or by a column you choose, so a changed price shows as one changed cell rather than a removed and an added row. Columns are matched by name, so a reordered or extended file still compares. Download every difference as a CSV. Exports like these hold personal and financial data, so both files are compared inside your browser and never uploaded.',
  steps: ['Paste or open the old version and the new version. Sample files are loaded to try.', 'Choose how rows are matched: an ID column (found for you), another column, or whole rows.', 'Read the counts and the lists of changed, added and removed rows.', 'Download the differences as a CSV.'],
  faq: [
    ['How are rows matched?', 'By default the tool looks for a column that has a different value in every row of both files, such as id, email or SKU, and treats rows with the same value as the same record. Then every other column is compared. Choose “whole rows” to compare complete lines instead, for files without an ID.'],
    ['Does column order matter?', 'No. Columns are matched by their header names. Columns that exist in only one file are listed and shown in the results, but not counted as changes.'],
    ['Can it ignore small differences?', 'Yes: upper and lower case, and spaces at the ends of values, can be ignored.'],
    ['Are my files uploaded?', 'No. Both files are compared in this tab.'],
  ],
  related: ['merge-csv', 'remove-duplicate-rows', 'text-compare'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Reading the results', p: ['Added rows are in the new file only, removed rows in the old file only, and changed rows are in both but differ in at least one column; for those, each changed value is shown old beside new. Unchanged rows are counted but not listed. Line numbers refer to the lines of each file, counting the header as line 1, so you can find a row in your own copy.'], list: ['The download has a change column (added, removed or changed) followed by every column; changed values read old → new.', 'New and missing columns are reported separately, so a column added to an export does not flag every row.', 'If the chosen ID column repeats a value, the tool says so: matching by it would be ambiguous.'] },
  { h: 'Exports that change order', p: ['Systems often export rows in a different order each time, so a line-by-line text comparison reports almost everything as changed. Matching by an ID avoids that: order does not matter, and only real changes are listed. Compare whole rows when there is no ID; copies are then counted, so a row that appears twice in the old file and once in the new one shows one removal.'] },
];
