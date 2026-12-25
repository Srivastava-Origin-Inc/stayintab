import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'text-to-binary', crate: 'sit-calc', ui: 'number-base-converter', variantOf: 'number-base-converter', preset: { mode: 'text' },
  glyph: 'A→01', hub: 'developer', name: 'Text to binary', h1: 'Text to binary converter, and back',
  title: 'Text to Binary Converter, and Binary to Text (UTF-8)',
  description: 'Turn text into binary, hex or decimal byte codes, or paste codes to read the text. Handles accents and emoji (UTF-8). Runs in your browser.',
  blurb: 'Text to binary or hex codes, and back.', frameHeight: 600,
  intro: 'Type text to see the bytes that store it, in binary, hexadecimal, decimal or octal, ready to copy. Or switch direction and paste codes, separated by spaces or run together, to read the text they spell. Text is encoded as UTF-8, the encoding of the web, so accented letters, other alphabets and emoji convert correctly, each taking two to four bytes.',
  steps: ['Type or paste text; its codes appear as you type.', 'Copy the binary, hex, decimal or octal codes.', 'To decode, choose “Binary or hex to text”, pick the kind of codes and paste them.', 'Copy the decoded text.'],
  faq: [
    ['Why is “é” two bytes but “e” one?', 'UTF-8 stores the 128 basic English characters in one byte each and everything else in two to four bytes. é is C3 A9 in hex; an emoji such as 👋 is four bytes.'],
    ['What if the decoded text shows � signs?', 'Those bytes are not valid UTF-8. The codes may come from an older encoding, or may not be text at all.'],
    ['Can I paste binary without spaces?', 'Yes. Binary run together is read in groups of eight, and hex in pairs, as long as the length is whole bytes.'],
  ],
  related: ['number-base-converter', 'base64', 'url-encoder', 'binary-to-decimal'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'From letters to bytes', p: ['Computers store text as numbers. In UTF-8, the encoding used by almost every web page and modern file, each basic English letter, digit and punctuation mark is one byte, the same as in ASCII: A is 65, or 0100 0001 in binary and 41 in hex. Other letters and symbols take more bytes, so the byte count can be higher than the number of characters.'] },
  { h: 'Decoding codes you were given', p: ['Choose the kind of codes, binary, hex, decimal or octal, and paste them. Spaces, commas and line breaks between codes are all fine, and hex may come with 0x or \\x in front. Binary or hex run together without spaces is split into whole bytes. If the bytes do not form valid UTF-8, the tool says so rather than guessing.'], list: ['Binary codes are shown as eight digits per byte, with leading zeros.', 'Decoding never sends your text anywhere; it is done in this tab.'] },
];
