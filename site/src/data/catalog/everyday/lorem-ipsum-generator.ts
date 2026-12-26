import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'lorem-ipsum-generator', crate: 'sit-textkit', glyph: 'Lor', hub: 'everyday', name: 'Lorem ipsum generator', h1: 'Lorem ipsum generator',
  title: 'Lorem Ipsum Generator: Paragraphs, Sentences, Words',
  description: 'Generate lorem ipsum placeholder text by paragraphs, sentences or words, with or without HTML paragraph tags. Starts with the classic line. Copy in one click.',
  blurb: 'Placeholder text by paragraph, sentence or word.', frameHeight: 640,
  intro: 'Generate lorem ipsum, the standard placeholder text for designs, mock-ups, templates and web pages, in exactly the amount you need: a number of paragraphs, sentences or words. Start with the familiar “Lorem ipsum dolor sit amet” or with random text, and wrap paragraphs in HTML p tags for pasting into code. The words come from the passage of Cicero’s De finibus bonorum et malorum (45 BC) that lorem ipsum was originally taken from, mixed into new sentences each time you press Generate, so blocks of text never look identical.',
  steps: ['Choose how many paragraphs, sentences or words you need. Three paragraphs are generated to start.', 'Keep or untick “Start with Lorem ipsum dolor sit amet”.', 'Tick “Wrap in p tags” if you are pasting into HTML.', 'Copy the text, or press Generate new text for a different mix.'],
  faq: [
    ['What does lorem ipsum mean?', 'Not much: it is scrambled Latin. It comes from a passage of Cicero about pleasure and pain (“Neque porro quisquam est, qui dolorem ipsum…”), cut and altered so that it reads as text without distracting with meaning.'],
    ['Why use placeholder text at all?', 'Real-looking text shows how a layout will work with paragraphs of realistic length, while making clear that the words are not final. Readers look at the design instead of reading the copy.'],
    ['Can I get an exact word count?', 'Yes. Choose Words and type the number; you get exactly that many. For paragraphs and sentences, the word count of what was generated is shown below.'],
  ],
  related: ['fancy-text-generator', 'word-counter', 'case-converter', 'password-generator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Where lorem ipsum comes from', p: ['Lorem ipsum is adapted from a passage in Cicero’s philosophical work De finibus bonorum et malorum, “On the ends of good and evil”, written in 45 BC. Words were cut off and letters dropped, so “dolorem ipsum” became “lorem ipsum”, and the result looks like Latin without being readable as it. Printers and designers adopted it as dummy text because its mix of word lengths resembles real text. This generator builds new sentences from the words of that passage, which is in the public domain.'] },
  { h: 'How much text to generate', list: ['A headline or button: 3 to 8 words.', 'A card or product description: 1 or 2 sentences.', 'A blog post preview: 1 paragraph.', 'A full article or page layout: 4 to 6 paragraphs.', 'Testing a text field’s limit: the exact number of words or characters it should accept.'], p: ['The message under the text gives the word and character count, so you can match a real word limit.'] },
  { h: 'When to use real text instead', p: ['Placeholder text is useful early on, but it hides problems that real content shows: headings that are much longer than expected, names with long words that break a layout, or translations that run much longer than English. Before a design is finished, test it with realistic text in every language it will use. And never publish a page with lorem ipsum still on it; search for “lorem” before going live.'] },
];
