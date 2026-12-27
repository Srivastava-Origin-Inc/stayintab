import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'regex-tester',
  crate: 'sit-regex',
  glyph: '.*',
  hub: 'developer',
  name: 'Regex tester',
  h1: 'Regex tester and explainer',
  title: 'Regex Tester with Match Highlighting and Explanation',
  description: 'Test regular expressions against your text with live highlighting, capture groups, find and replace, and a plain-English explanation of the pattern.',
  blurb: 'Live matches, groups, replace, explanation.',
  frameHeight: 1220,
  intro: 'Type a regular expression and some text, and every match lights up as you type. A table lists each match with its position and capture groups, named or numbered. Add a replacement to see the text after find and replace, using $1 or $<name> as in JavaScript. Under the results, the pattern is broken into pieces with a plain-English meaning for each, so you can read a pattern someone else wrote. Look-ahead, look-behind and back-references are supported, and a pattern that would backtrack forever is stopped instead of freezing your tab. Log lines and customer data you test against stay in the browser.',
  steps: [
    'Type the pattern between the slashes, or pick one from Common patterns.',
    'Choose flags: g for all matches, i to ignore case, m so ^ and $ match at each line, s so . matches line breaks.',
    'Paste the text to test. Matches are highlighted and listed with their groups.',
    'To find and replace, type a replacement such as $2-$1 or $<year>.',
    'Read the explanation table to check what each part of the pattern does.',
  ],
  table: {
    caption: 'Regex quick reference',
    head: ['Syntax', 'Meaning'],
    rows: [
      ['\\d  \\w  \\s', 'A digit, a word character (letter, digit, underscore), whitespace'],
      ['[abc]  [^abc]  [a-z]', 'One of a, b or c; anything except them; a range'],
      ['*  +  ?  {2,5}', 'Zero or more, one or more, optional, between 2 and 5 times'],
      ['*?  +?', 'Lazy: as few as possible'],
      ['^  $  \\b', 'Start, end (of line with the m flag), word boundary'],
      ['(…)  (?<name>…)  (?:…)', 'Capture group, named group, group without capturing'],
      ['(?=…)  (?!…)  (?<=…)  (?<!…)', 'Look ahead, negative look ahead, look behind, negative look behind'],
      ['\\1  \\k<name>', 'The same text a group matched earlier'],
    ],
  },
  faq: [
    ['Which regex flavour does it use?', 'A Perl-style flavour close to JavaScript, Python and PCRE: the same classes, quantifiers, groups, look-around and back-references. The differences that matter are listed in the help below, for example \\d also matching non-English digits.'],
    ['Why does my pattern match too much?', 'Quantifiers such as .* are greedy and take as much as they can. Make them lazy with .*? or use a narrower class such as [^"]* instead of .*.'],
    ['Is my test text uploaded?', 'No. The pattern and text are processed by WebAssembly inside the page, which is blocked from making network requests.'],
  ],
  related: ['url-encoder', 'json-formatter', 'text-compare', 'cron-expression'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Reading the results',
    p: [
      'Matches are highlighted in the text in two alternating colours, so neighbouring matches stay distinguishable. The table lists each match with its position, counted in characters from the start of the text, and the text each capture group took. A group that did not take part in a match shows a dash, which is different from a group that matched an empty string. Without the g flag only the first match is found, as in JavaScript’s match() without g. The table shows the first 200 matches and the count stops at 1,000.',
    ],
  },
  {
    h: 'Find and replace',
    p: ['The replacement uses the same syntax as JavaScript’s String.replace, so you can paste it into code unchanged:'],
    list: [
      '$1, $2 … the text of a numbered group, up to $99.',
      '$<name> the text of a named group, written (?<name>…) in the pattern.',
      '$& the whole match; $` the text before it; $\' the text after it.',
      '$$ a literal dollar sign.',
    ],
  },
  {
    h: 'Regex flavour, and how it differs from yours',
    p: [
      'The engine is fancy-regex, which pairs Rust’s fast regex engine with a backtracking engine for the features that need one. Its syntax is the common Perl style shared by JavaScript, Python, Java, .NET and PCRE: classes, quantifiers, groups, named groups written (?<name>…) or (?P<name>…), look-ahead, look-behind of any length, back-references, atomic groups (?>…) and possessive quantifiers such as a++. Inline flags such as (?i) work.',
      'A few details differ from JavaScript. Here \\d, \\w and \\b understand all of Unicode, so \\d matches Arabic-Indic digits and \\w matches é; in JavaScript they are ASCII-only. JavaScript has no atomic groups, possessive quantifiers or inline flags, and its sticky (y) flag has no equivalent here. Python’s $ also matches before a final line break; here, as in JavaScript, it does not unless you use the m flag. Test once in your target language when the edge cases matter.',
    ],
  },
  {
    h: 'Patterns that never finish',
    p: [
      'Patterns such as (a+)+$ can take exponential time in backtracking engines when the text almost matches, and this has taken down real websites. Here, patterns without look-around or back-references run on a linear-time engine that cannot blow up. Patterns that need backtracking have a limit of a million steps; past it, the tool stops and says so instead of freezing the tab. If you see that message, make nested repeats more specific or use an atomic group.',
    ],
  },
  {
    h: 'Common mistakes',
    list: [
      'Forgetting to escape . ? + * ( ) [ ] { } | ^ $ and \\ when you mean the character itself, as in \\. for a dot.',
      'Greedy .* running past where you meant to stop. Use .*? or a negated class such as [^,]*.',
      'Anchors without the m flag: ^ and $ match only at the start and end of the whole text.',
      'Validating email addresses or URLs with a strict pattern. Real addresses are more varied than most patterns allow; check the format loosely and confirm by sending a message.',
    ],
    p: [],
  },
];
