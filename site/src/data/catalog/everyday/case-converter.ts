import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'case-converter', crate: 'sit-textkit', glyph: 'Aa→', hub: 'everyday', name: 'Case converter', h1: 'Case converter: change text to any case',
  title: 'Case Converter: Title Case, UPPER, lower, camelCase',
  description: 'Change text to Title Case, Sentence case, UPPER or lower case, or camelCase, snake_case and kebab-case for code. Converts as you type, in your browser.',
  blurb: 'Title, sentence, upper, lower and code cases.', frameHeight: 720,
  intro: 'Paste text and change its case in one click: Title Case for headlines and headings, Sentence case for text typed with Caps Lock on, UPPER or lower case, or the naming styles programmers use, such as camelCase, PascalCase, snake_case, kebab-case and CONSTANT_CASE. Title Case follows the usual style-guide rules, keeping short words like “of” and “the” lower case and leaving names like iPhone and NASA as written. The conversion runs in your browser as WebAssembly, so nothing you paste is uploaded, and it handles accented letters and other alphabets correctly.',
  steps: ['Paste or type your text in the box on the left. A sample headline is loaded to start.', 'Choose a case. The converted text appears on the right as you type.', 'Copy the result, save it as a text file, or use it as the new input to convert again.', 'For code names, put one name per line: each line is converted separately.'],
  faq: [
    ['What are the rules for Title Case?', 'Every word starts with a capital letter except short articles, conjunctions and prepositions (a, an, the, and, but, or, of, on, to, with and similar), which stay lower case unless they are the first or last word or follow a colon. Hyphenated words get a capital on each part, as in Well-Known.'],
    ['Why did my text in capitals not keep its acronyms?', 'If the whole text is in capitals, the converter cannot tell acronyms from ordinary words, so it treats everything as ordinary words. In mixed text, words written with capitals on purpose, such as NASA or iPhone, are kept as they are.'],
    ['Does it work with accents and other alphabets?', 'Yes. It uses Unicode case rules, so é becomes É, Greek and Cyrillic letters change case, and the German ß becomes SS in upper case.'],
    ['Is my text uploaded?', 'No. The conversion happens in this tab, which has no network access.'],
  ],
  related: ['fancy-text-generator', 'word-counter', 'find-and-replace', 'sort-lines', 'lorem-ipsum-generator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Which case to use where', p: ['Different kinds of writing have their own conventions, and mixing them makes a document look careless. These are the usual choices:'], list: ['Title Case: headlines, book and article titles, headings in English-language publications.', 'Sentence case: most website headings, buttons, menus and email subject lines, and any text typed with Caps Lock left on.', 'UPPER CASE: short labels and warnings; long passages in capitals are hard to read.', 'camelCase and PascalCase: names of variables and classes in JavaScript, Java, C# and Swift.', 'snake_case and CONSTANT_CASE: Python, Ruby and database column names, and constants in most languages.', 'kebab-case: web addresses, CSS class names and file names.'] },
  { h: 'How names in code are split into words', p: ['For the programming cases, the converter first finds the words. It splits at spaces, hyphens, underscores, dots and other punctuation, and where the case changes inside a word: userAccountId becomes user, Account, Id, and HTTPServer becomes HTTP and Server, because a run of capitals followed by a capitalised word marks a boundary. Digits stay with the word before them, so version2 stays one word. Each line is converted on its own and keeps its indentation, so you can paste a list of column names or a block of identifiers and convert them all at once.'] },
  { h: 'Sentence case and the word “I”', p: ['Sentence case lowers every letter, then capitalises the first letter of the text and of each new sentence after a full stop, question mark or exclamation mark followed by a space, and at the start of each line. The pronoun I is put back in capitals, including in I’m and I’ll. Proper nouns such as names of people and places cannot be recognised automatically, so check those and capitalise them by hand afterwards.'] },
];
