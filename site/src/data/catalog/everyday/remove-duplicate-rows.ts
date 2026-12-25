import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'remove-duplicate-rows', crate: 'sit-csv', ui: 'csv-tools', preset: { mode: 'dedupe' }, glyph: 'DUP', hub: 'everyday', name: 'Remove duplicate rows', h1: 'Remove duplicate rows from a CSV',
  title: 'Remove Duplicate Rows from CSV: by Column, Free, No Upload',
  description: 'Remove duplicate rows from a CSV file by all columns or the ones you choose, ignoring case and spaces if you like. See every group of copies. No upload.',
  blurb: 'By all columns or the ones you pick.', frameHeight: 900,
  intro: 'Paste or open a CSV file, such as a mailing list, a contact export or a product list, and remove the rows that are copies of another. Choose which columns must match: all of them, or only email, for example, so two entries for the same address count as one even if the names differ. Upper and lower case and stray spaces can be ignored, and you choose whether the first or the last copy is kept. Every group of copies is listed with its line numbers before you download. The list never leaves your browser.',
  steps: ['Paste or open the CSV. A sample contact list is loaded to try.', 'Untick the columns that do not have to match, such as name, to find duplicates by email alone.', 'Choose whether to ignore case and spaces, and which copy to keep.', 'Check the groups of copies, then download the cleaned CSV.'],
  faq: [
    ['How do I remove duplicates by one column, such as email?', 'Untick every column except email. Rows with the same email then count as copies, whatever their other values, and only the first (or last) is kept.'],
    ['Is the original order kept?', 'Yes. The rows that remain stay in their original order; only the copies are taken out.'],
    ['Why were “Ann@Example.com” and “ann@example.com” not matched?', 'Values are compared exactly unless you tick “Ignore upper and lower case” and “Ignore spaces at the ends of values”. The kept row is written exactly as it was.'],
    ['Is my file uploaded?', 'No.'],
  ],
  related: ['merge-csv', 'compare-csv', 'csv-to-excel'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Choosing what counts as a duplicate', p: ['With every column ticked, only identical rows are copies. Unticking columns makes the test looser: with only email ticked, any two rows with the same email are copies, which is usually right for a mailing list. With first and last name ticked, people with the same name are merged even if their emails differ, so choose the column that really identifies a record.'] },
  { h: 'Which copy is kept', p: ['Keep the first copy to preserve the earliest entry, or the last copy when later rows are more up to date, as in an export that appends changes. The kept row is written exactly as it was, even when case and spaces were ignored for matching, and the rows stay in their original order.'] },
];
