import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'word-counter',
  crate: 'sit-text',
  glyph: 'Aa',
  hub: 'everyday',
  name: 'Word counter',
  h1: 'Word and character counter',
  title: 'Word Counter: Words, Characters, Reading Time, Keyword Density',
  description: 'Count words, characters, sentences and paragraphs as you type, with reading time, keyword density, readability, SMS parts and limits for X, SEO titles and more.',
  blurb: 'Words, characters, reading time, keyword density.',
  frameHeight: 1004,
  intro: 'Paste or type text to count words, characters with and without spaces, sentences and paragraphs as you type. It also shows reading and speaking time, the words you repeat most, a readability score for English, how many text messages it would take, and how close you are to common limits such as an X post, an SEO title or a meta description. Buttons change the text to upper, lower, title or sentence case. Counts follow Unicode rules, so emoji and accented letters count as one character and Chinese or Japanese characters count one word each. Your text stays in this tab, which matters for essays, contracts and unpublished work.',
  steps: [
    'Type or paste your text. A made-up sample is there to show the counts.',
    'Read the totals at the top; they update as you type.',
    'Check Length limits before posting, and Keyword density to spot words you overuse.',
    'Use the case buttons to fix capitals, then Copy text.',
  ],
  table: {
    caption: 'Common length limits',
    head: ['Where', 'Limit'],
    rows: [
      ['X (Twitter) post', '280 characters'],
      ['SEO title shown in search', 'About 60 characters'],
      ['Meta description shown in search', 'About 155 characters'],
      ['One SMS', '160 characters, or 70 with emoji or some accents'],
      ['Instagram caption', '2,200 characters'],
      ['LinkedIn post', '3,000 characters'],
    ],
  },
  faq: [
    ['How are words counted?', 'By the Unicode word-boundary rules: “it’s” and “3.5” are one word each, a hyphenated word such as “well-known” counts as two, punctuation on its own is not a word, and each Chinese or Japanese character is one word. Totals can differ by a word or two from Microsoft Word, which treats hyphens differently.'],
    ['Is my text sent anywhere?', 'No. Counting runs as WebAssembly inside the page, which is blocked from the network, so drafts and confidential documents stay on your device.'],
    ['How is reading time worked out?', 'Words divided by 238 a minute, the average silent reading speed measured for adults reading non-fiction in English. Speaking time uses 140 words a minute, a typical presentation pace.'],
    ['Why does my SMS need more parts than expected?', 'One emoji or a character outside the GSM alphabet, such as “ç” or a curly quote from a word processor, switches the whole message to Unicode, where a part holds 70 characters instead of 160.'],
  ],
  related: ['fancy-text-generator', 'qr-code-generator', 'text-compare', 'password-generator', 'markdown-editor', 'lorem-ipsum-generator', 'typing-test'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'What is counted',
    list: [
      'Words: runs of letters or digits found with the Unicode word-boundary rules. Contractions and decimal numbers count once; each Chinese, Japanese or Korean character counts as a word.',
      'Characters: what you see as one character, so an emoji with a skin tone or a letter with an accent counts as one, even when it is stored as several code points.',
      'Sentences: text ending in a full stop, question mark or exclamation mark, or a paragraph break. Abbreviations such as “e.g.” can split a sentence early, as in most counters.',
      'Paragraphs: blocks of text separated by a blank line. Lines counts every line break.',
      'Size in UTF-8: how many bytes the text takes when saved, which matters for databases and some form fields.',
    ],
    p: [],
  },
  {
    h: 'Reading time, speaking time and readability',
    p: [
      'Reading time divides the word count by 238 words a minute, the average silent reading rate for adults reading non-fiction in English, from a 2019 review of 190 studies by Marc Brysbaert. Speaking time uses 140 words a minute, a comfortable pace for a talk or a video script.',
      'For English text of 30 words or more, the Flesch reading ease score rates how easy the text is, from 0 (very hard) to 100 (very easy), using sentence length and syllables per word. Plain English is 60 to 70. The US grade level estimates the school year that can read it comfortably. Syllables are estimated by rule, so treat both as a guide.',
    ],
  },
  {
    h: 'Keyword density',
    p: [
      'The keyword table lists the words you use most, leaving out common words such as “the” and “and”, with how often each appears and its share of all words. The phrase table shows two-word phrases used at least twice. Use them to catch a word you repeat too often, or to check that a page mentions its main topic. There is no ideal density for search engines; write naturally.',
    ],
  },
  {
    h: 'Text messages and length limits',
    p: [
      'A single SMS holds 160 characters from the GSM alphabet. One character outside it, such as an emoji, a curly quote pasted from a word processor or “ç”, switches the whole message to Unicode, which holds 70 characters. Longer messages are split into parts of 153 or 67 characters. The count shown follows those rules exactly, including characters like € that take two places.',
      'The length limits compare your character count with common limits. X counts some characters, such as links and some Asian scripts, differently, so treat that one as a close guide.',
    ],
  },
];
