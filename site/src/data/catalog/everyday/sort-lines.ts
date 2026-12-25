import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'sort-lines', crate: 'sit-textkit', glyph: 'A→Z', hub: 'everyday', name: 'Sort lines', h1: 'Sort lines of text',
  title: 'Sort Lines: A to Z, by Number, Length or Random',
  description: 'Sort a list of lines alphabetically, Z to A, by number, by length, in reverse or at random. Can also drop empty lines and duplicates. Runs in your browser.',
  blurb: 'A to Z, by number, by length, or shuffled.', frameHeight: 720,
  intro: 'Paste a list with one item per line and sort it in the order you need: alphabetically from A to Z or Z to A, by the number in each line, from shortest to longest, in reverse, or shuffled at random. Sorting is natural, so “item 2” comes before “item 10”, and accented letters sort with their plain letter, so “Éclair” sits among the E words rather than after Z. You can trim stray spaces, drop empty lines and remove duplicates in the same step. Everything happens in your browser, so lists of names, emails or customer data stay on your device.',
  steps: ['Paste your list, one item per line. A sample list of cities is loaded to start.', 'Choose the order: A to Z, Z to A, by number, by length, reverse or shuffle.', 'Tick the options you want: ignore case, trim spaces, remove empty lines, remove duplicates.', 'Copy the sorted list or save it as a text file.'],
  faq: [
    ['Why does item 10 come after item 9?', 'The sort is natural: runs of digits are compared as numbers, so 9 comes before 10, as people expect. A plain computer sort would put “item 10” before “item 9” because 1 comes before 9.'],
    ['How does “By number” work?', 'Each line is sorted by the first number in it, including decimals and minus signs, such as 3.5 in “Bolts 3.5 mm”. Lines without a number go to the end, in A to Z order.'],
    ['Is the shuffle really random?', 'Yes. It uses your browser’s secure random numbers and the Fisher–Yates method, so every order is equally likely. Press Shuffle again for a new order.'],
    ['Is my list uploaded?', 'No. Sorting happens in this tab, which has no network access.'],
  ],
  related: ['remove-duplicate-lines', 'case-converter', 'find-and-replace', 'alphabetize-list'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'The sort orders', p: ['Each order treats your lines differently, so pick the one that matches the list:'], list: ['A to Z and Z to A: alphabetical, with numbers in counting order and accents set aside, as in a printed index.', 'By number: by the first number in each line, low to high or high to low, so prices, sizes and scores sort by value.', 'Shortest first and longest first: by the number of characters, useful for finding very short or very long entries.', 'Reverse: the same lines in the opposite order, without sorting.', 'Shuffle: a random order, different every time.'] },
  { h: 'Cleaning a list while sorting', p: ['Lists copied from spreadsheets, emails and web pages often carry stray spaces, blank lines and repeats. Trim spaces removes spaces and tabs at the start and end of each line, so “ Toronto” and “Toronto” sort together. Remove empty lines drops blank lines, which would otherwise all sort to the top. Remove duplicates keeps the first copy of each line, comparing without case when Ignore case is ticked. The message under the result says how many lines were removed, so nothing disappears without notice.'] },
  { h: 'Why accents sort with their letter', p: ['A plain computer sort compares character codes, which puts every accented letter after Z, so Éric would follow Zoe. This tool compares letters without their accents first, the way dictionaries and phone books do for French, Spanish, German and other European languages, and uses the exact text only to break ties. That keeps lists of names and places in the order a reader expects.'] },
];
