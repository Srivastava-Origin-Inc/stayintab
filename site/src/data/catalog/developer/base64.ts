import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'base64',
  crate: 'sit-base64',
  glyph: 'b64',
  hub: 'developer',
  name: 'Base64',
  h1: 'Base64 encode and decode',
  title: 'Base64 Encode and Decode, incl. URL-safe (local)',
  description: 'Encode and decode Base64 and Base64url text or files in your browser, with clear errors and UTF-8 support. Nothing is uploaded.',
  blurb: 'Standard and URL-safe, text or files.',
  frameHeight: 560,
  intro: 'Encode text or a file to Base64, or decode Base64 back to text. Decoding works with standard and URL-safe Base64, with or without = padding, across line breaks, and with data: URLs. If the decoded bytes are not text, you see them as hex and can save them as a file. Base64 often wraps credentials and keys, so the work happens locally in WebAssembly and nothing is sent anywhere.',
  steps: [
    'Choose Encode or Decode.',
    'Paste text, or open a file to encode it.',
    'For encoding, choose URL-safe, padding and 76-character lines if you need them.',
    'Copy the result, or save decoded bytes as a file.',
  ],
  faq: [
    ['Is Base64 encryption?', 'No. Anyone can decode it. It only turns bytes into text that survives systems built for text, such as email, JSON and URLs.'],
    ['Why does my decoded text look garbled?', 'The original bytes were probably not UTF-8 text: an image, a compressed file or another encoding. The tool shows hex instead and lets you save the bytes.'],
    ['What is the difference between Base64 and Base64url?', 'Base64url replaces + and / with - and _ so the result is safe in URLs and file names, and often drops the = padding. JWTs use it.'],
  ],
  related: ['jwt-decoder', 'hash-generator', 'json-formatter', 'number-base-converter'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How Base64 works',
    p: [
      'Base64 turns any bytes into text made of 64 safe characters: A–Z, a–z, 0–9, + and /. It takes the input three bytes (24 bits) at a time and writes them as four characters of six bits each. When the input does not divide evenly into threes, the output is padded with one or two = signs. The result is always about a third larger than the original, which is the price of surviving systems that only carry text.',
    ],
  },
  {
    h: 'Where you meet it',
    list: [
      'Email attachments, wrapped at 76 characters a line.',
      'data: URLs that embed images or fonts directly in HTML or CSS.',
      'HTTP Basic authentication, where “user:password” is Base64-encoded, not protected.',
      'JSON Web Tokens, which use the URL-safe variant without padding.',
      'Kubernetes secrets, certificates in PEM files, and binary fields in JSON APIs.',
    ],
    p: [],
  },
  {
    h: 'Standard or URL-safe',
    p: [
      'Standard Base64 uses + and /, which have special meanings in URLs and file paths. Base64url swaps them for - and _, and usually leaves out the = padding. The decoder detects which alphabet you pasted and accepts input with or without padding. If a string mixes both alphabets, it was probably damaged in copying, and the tool says so.',
    ],
  },
  {
    h: 'Text and character encodings',
    p: [
      'Base64 encodes bytes, not letters. When you encode text here it is first turned into UTF-8 bytes, which is what web APIs expect. Accented letters and emoji therefore take more than one byte each. When decoding, the tool shows the result as text if it is valid UTF-8 and as hexadecimal bytes otherwise, with a Save button so you can recover a file such as an image or PDF.',
    ],
  },
  {
    h: 'Common decoding errors',
    list: [
      'A character outside the alphabet, often a space replaced by + when Base64 passes through a URL, or a stray quote copied with the value. The error gives its position.',
      'Wrong length: a character was lost or added. Valid Base64 without padding never leaves a single character over.',
      'Padding in the middle: two encoded values were joined together.',
    ],
    p: ['Remember that Base64 is an encoding, not encryption. If a value matters, protect it some other way.'],
  },
];
