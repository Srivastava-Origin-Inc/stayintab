import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'alphabetize-list', crate: 'sit-textkit', ui: 'sort-lines', variantOf: 'sort-lines', preset: { order: 'az', unique: false },
  glyph: 'ABC', hub: 'everyday', name: 'Alphabetize a list', h1: 'Alphabetize a list: put lines in ABC order',
  title: 'Alphabetize a List: ABC Order Online, Free',
  description: 'Put any list in alphabetical order: names, words, titles or emails, one per line. Accents and numbers sort the way people expect. Copy the result in one click.',
  blurb: 'Put names, words or titles in ABC order.', frameHeight: 720,
  intro: 'Paste a list of names, words, book titles, product codes or email addresses, one per line, and get it back in alphabetical order straight away. The order is the one people expect from a printed index: capital and small letters are treated alike, accented letters sit with their plain letter, and numbers count up properly, so “Chapter 2” comes before “Chapter 10”. You can reverse it to Z to A, remove empty lines and duplicates, and copy the result. The list is sorted in your browser and never uploaded, which matters for class lists, guest lists and customer records.',
  steps: ['Paste your list, one item per line.', 'It is sorted A to Z straight away; choose Z to A from the menu to reverse it.', 'Tick Remove duplicates if the same name appears more than once.', 'Copy the alphabetized list.'],
  faq: [
    ['How do I alphabetize names by last name?', 'Sorting uses the start of each line, so put the last name first, as in “Singh, Priya”. The Find and replace tool can swap “Priya Singh” to “Singh, Priya” for a whole list with a regular expression: find (\\S+) (\\S+) and replace with $2, $1.'],
    ['What about “The” at the start of titles?', 'Lines are sorted exactly as written, so “The Hobbit” sorts under T. Libraries move such words to the end (“Hobbit, The”) before sorting.'],
    ['Are capital letters sorted first?', 'Not unless you untick Ignore case. By default, apple and Apple sort together, as in a dictionary.'],
  ],
  related: ['sort-lines', 'remove-duplicate-lines', 'word-counter'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Alphabetical order, the way people expect', p: ['Sorting a list properly takes a few rules that simple tools skip. Capital and small letters are treated alike, so apple, Apple and APPLE sort together. Accented letters sort with their plain letter: Émile comes among the E names, not after Zara. Numbers inside lines sort by value, so “Room 9” comes before “Room 10” and “Grade 2” before “Grade 12”. Spaces at the start or end of a line are trimmed first, so an extra space never pushes a name to the top.'] },
  { h: 'Common lists to alphabetize', list: ['Class lists, team rosters and guest lists.', 'Bibliographies and reading lists (put the author’s last name first).', 'Glossaries, word lists and spelling lists.', 'Product names, tags and categories for a website.', 'Keywords and email addresses, with duplicates removed.'], p: ['Paste the list as it is, one item per line. If your items are separated by commas instead, use Find and replace to turn each comma into a new line first.'] },
  { h: 'Last names, titles and other special cases', p: ['The sort reads each line from its first character, so how a line starts decides where it goes. For people, write the last name first, as in “Singh, Priya”. For titles beginning with The, A or An, libraries move those words to the end, as in “Hobbit, The”, so the title files under its main word. For a list that mixes numbers and words, numbers come before letters.'] },
];
