import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'find-and-replace', crate: 'sit-replace', glyph: 'A→B', hub: 'everyday', name: 'Find and replace', h1: 'Find and replace text online',
  title: 'Find and Replace Text Online, with Regex Support',
  description: 'Find and replace words in any text, with whole-word, case and regular expression options. Turn commas into new lines with \\n. Highlights every change.',
  blurb: 'Replace words, symbols or patterns at once.', frameHeight: 820,
  intro: 'Paste text and replace every occurrence of a word, phrase or symbol in one go, with each change highlighted so you can check it. Match whole words only, ignore case, or switch on regular expressions for patterns such as dates, numbers and email addresses, with $1 and $2 to reuse parts of the match. Type \\n in either box to mean a new line, which makes common clean-up jobs quick: put a comma-separated list on separate lines, or join lines with commas. The text is processed in your browser by a regular-expression engine compiled to WebAssembly, so nothing is uploaded.',
  steps: ['Paste your text. A sample is loaded with commas being replaced by new lines.', 'Type what to find and what to replace it with. Leave Replace empty to delete the matches.', 'Choose Ignore case, Whole words or Regular expression as needed.', 'Check the highlighted result, then copy it or save it.'],
  faq: [
    ['How do I replace commas with new lines?', 'Type a comma and a space in Find, and \\n in Replace with. Keep “\\n and \\t mean new line and tab” ticked. To do the opposite, put \\n in Find and a comma in Replace.'],
    ['Which regular expression syntax is supported?', 'The Rust regex syntax, which is close to JavaScript and Python: character classes such as \\d and \\w, groups, alternatives, anchors and repetition. Look-ahead, look-behind and back-references are not supported, which is why a pattern can never take forever to run.'],
    ['How do I reuse part of the match?', 'Put parentheses around the part in Find and use $1, $2 and so on in Replace. For example, find (\\d{4})-(\\d{2})-(\\d{2}) and replace with $3/$2/$1 to turn 2026-12-21 into 21/12/2026.'],
    ['Is my text uploaded?', 'No. Finding and replacing happens in this tab, which has no network access.'],
  ],
  related: ['regex-tester', 'case-converter', 'remove-duplicate-lines'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Everyday clean-up jobs', p: ['Most find-and-replace jobs are small and repetitive. A few that come up often:'], list: ['Comma-separated list to one item per line: find “, ” and replace with \\n.', 'Lines to a comma-separated list: find \\n and replace with “, ”.', 'Remove double spaces: find two spaces and replace with one; repeat until no matches.', 'Remove every tab: find \\t and leave Replace empty.', 'Change a name throughout a document: tick Whole words so “Ann” does not change “Annual”.'] },
  { h: 'Regular expressions in brief', p: ['Tick Regular expression to search for patterns instead of exact text. \\d matches a digit and \\w a letter, digit or underscore; + means one or more and * zero or more; ^ and $ match the start and end of a line; [abc] matches one of the listed characters; and parentheses capture a part of the match that you can reuse in Replace as $1, $2 and so on. For example, find ^\\s+ and replace with nothing to remove the indentation from every line, or find (\\w+)@(\\w+) and replace with $1 at $2.'] },
  { h: 'Checking before you copy', p: ['Every replacement is highlighted in the result, so you can scan for changes you did not intend before copying. The count shows how many matches there were; if a pattern matches nothing, check Ignore case and Whole words, which narrow the search. Your original text is never changed until you press Use result as text, which makes the result the new input for another round of replacements.'] },
];
