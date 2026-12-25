import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'remove-duplicate-lines', crate: 'sit-textkit', glyph: 'DUP', hub: 'everyday', name: 'Remove duplicate lines', h1: 'Remove duplicate lines from text',
  title: 'Remove Duplicate Lines from a List, Keep the Order',
  description: 'Delete repeated lines from a list or text and keep the original order. Ignore case and extra spaces, keep the first or last copy, and see what repeated.',
  blurb: 'Keep one copy of each line, in order.', frameHeight: 760,
  intro: 'Paste a list, such as email addresses, product codes, keywords or URLs, and remove every line that appears more than once, keeping the first copy and the original order. Choose whether “Alex@Example.com” and “alex@example.com” count as the same, ignore stray spaces, or keep the last copy instead of the first. You can also do the opposite: keep only the lines that appear once, or list just the lines that repeat. A summary shows how many lines were removed and which ones repeated most. Everything runs in your browser, so mailing lists and customer data are never uploaded.',
  steps: ['Paste your lines. A sample email list with repeats is loaded to start.', 'Choose what to keep: one copy of each line, only lines that appear once, or only lines that repeat.', 'Set Ignore case and Ignore extra spaces to match how strict the comparison should be.', 'Copy the result or save it, and check the table of lines that repeated.'],
  faq: [
    ['Does it change the order of my lines?', 'No. Lines stay in their original order; only the extra copies are removed. To sort as well, use Sort lines with Remove duplicates ticked.'],
    ['Which copy is kept?', 'The first one, unless you tick Keep the last copy. That matters when the copies differ slightly, for example in capital letters or spaces, and you want the newest version.'],
    ['Can it remove duplicate rows from a CSV file by one column?', 'This tool compares whole lines. For CSV files where only some columns should count, use Remove duplicate rows, which lets you choose the columns.'],
    ['Is my list uploaded?', 'No. It is processed in this tab, which has no network access.'],
  ],
  related: ['remove-duplicate-rows', 'sort-lines', 'text-compare', 'alphabetize-list', 'find-and-replace'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'What counts as a duplicate', p: ['Two lines are duplicates when they are the same after the options you chose are applied. With Ignore case, “Alex@Example.com” and “alex@example.com” match, which is what you want for email addresses and most names. With Ignore extra spaces, spaces and tabs at the ends of a line are ignored and runs of spaces inside count as one, so a line copied with a trailing space still matches. With both off, lines must be identical character for character, which suits codes and IDs where case matters.'] },
  { h: 'Three ways to use it', list: ['Keep one copy of each line: the usual clean-up, for mailing lists, keyword lists and logs.', 'Keep only lines that appear once: shows the entries that have no match, for example people on one list but not repeated on another when the two lists are pasted together.', 'List only the lines that repeat: one copy of each repeated line, for finding double bookings, repeated orders or copied entries.'], p: ['Whichever you choose, the table under the result lists the lines that repeated and how many copies there were, most frequent first.'] },
  { h: 'Comparing two lists', p: ['To find the entries that are in both of two lists, paste one under the other and choose List only the lines that repeat (make sure neither list has repeats of its own first). To find entries in only one of them, choose Keep only lines that appear once. For a line-by-line comparison that keeps both lists side by side, use Compare two texts instead.'] },
];
