import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'text-compare',
  crate: 'sit-diff',
  glyph: 'A|B',
  hub: 'developer',
  name: 'Text compare',
  h1: 'Compare two texts',
  title: 'Text Compare: Diff Two Texts Side by Side (private)',
  description: 'Find the differences between two texts line by line, with changed words highlighted. Runs in your browser; nothing is uploaded.',
  blurb: 'Line-by-line diff with changed words highlighted.',
  frameHeight: 640,
  intro: 'Paste two versions of a text, config file or log to see what changed. Lines added and removed are marked, and inside a changed line the words that differ are highlighted. Options ignore case or surrounding whitespace, and long unchanged stretches fold away. The comparison runs locally in WebAssembly, so it is safe for contracts, configs and customer data.',
  steps: [
    'Paste the original on the left and the changed version on the right.',
    'Press Compare.',
    'Tick Ignore case or Ignore surrounding spaces if those changes do not matter.',
    'Unchanged runs fold to a single line; turn off Fold to see everything.',
  ],
  faq: [
    ['Is this safe for confidential documents?', 'Yes. Both texts stay in this browser tab; the comparison page cannot make network requests.'],
    ['Can it compare JSON regardless of key order?', 'A dedicated JSON compare is coming. For now, format both sides with the JSON formatter first, which keeps their order.'],
    ['How does it decide what changed?', 'It finds the longest run of matching lines (a Myers-style diff), then compares words within each changed pair of lines.'],
  ],
  related: ['json-compare', 'json-formatter', 'xml-formatter'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Reading the result',
    p: [
      'Each row is one line. The two number columns give the line number in the original and in the changed text. Rows marked − exist only in the original, rows marked + only in the changed version, and unmarked rows are the same in both. When a line was edited rather than added or removed, it appears as a − row followed by a + row, and the words that differ are highlighted so you do not have to compare them by eye.',
      'With Fold unchanged lines on, long stretches with no changes collapse to a single row that says how many lines it hides, leaving three lines of context around each change.',
    ],
  },
  {
    h: 'Options',
    list: [
      'Ignore surrounding spaces treats lines as equal when they differ only in indentation or trailing spaces. Useful for code that was re-indented and for text copied out of PDFs.',
      'Ignore case treats upper and lower case as the same, which helps with SQL, headers and identifiers that changed case.',
      'Windows (CRLF) and Unix (LF) line endings are always treated the same.',
    ],
    p: ['With either option on, rows show the original text, and word highlighting is turned off because it would show differences the option is meant to ignore.'],
  },
  {
    h: 'Good uses',
    list: [
      'Configuration files before and after a deployment.',
      'Two versions of a contract clause, policy or release note.',
      'SQL or log output from two environments.',
      'API responses from two versions of a service; format them with the JSON formatter first so both have the same layout.',
    ],
    p: [],
  },
  {
    h: 'How the comparison works',
    p: [
      'The tool looks for the longest sequence of lines the two texts have in common and reports everything else as added or removed. This is the same family of algorithm used by git diff. A block that was moved shows as removed in one place and added in another, because the tool compares order as well as content. Within each pair of changed lines it runs the same comparison on words to find the highlights.',
      'Both texts stay in this tab. That matters when the documents are drafts, contracts or configs with credentials, which are exactly the files people most often need to compare.',
    ],
  },
];
