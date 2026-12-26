import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'fancy-text-generator', crate: 'sit-textkit',
  glyph: '𝒜𝒶', hub: 'everyday', name: 'Fancy text generator', h1: 'Fancy text generator: bold, italic and script letters to copy',
  title: 'Fancy Text Generator: Bold, Script, Cursive, Copy and Paste',
  description: 'Turn text into bold, italic, script, gothic, bubble, small caps and upside-down letters you can copy into bios, posts and names. 21 styles, instant.',
  blurb: 'Bold, script and bubble letters to paste.', frameHeight: 1100,
  intro: 'Type something and see it in 21 styles at once: bold, italic, bold italic, script and bold script, gothic (fraktur), double-struck, sans-serif in four weights, monospace, circled and squared letters, fullwidth, small caps, upside down, strikethrough and underline. Press Copy next to the one you like and paste it into an Instagram or TikTok bio, a post, a username or a message. It works because each style is made of real Unicode characters, the letter-like symbols mathematicians and typesetters use, not a font, so the look travels with the text wherever it is pasted.',
  steps: [
    'Type or paste your text.',
    'Scroll through the styles; each updates as you type.',
    'Press Copy next to the one you want and paste it anywhere.',
  ],
  faq: [
    ['Why do some letters look different or show as boxes?', 'A few styles have no character for some letters, numbers or punctuation, which are left as they were. Older devices may lack fonts for the newest symbols and show boxes.'],
    ['Will it work in my username?', 'Many apps accept these characters in display names and bios; some refuse them in usernames. Try it, and keep an ordinary version handy.'],
    ['Is it bad for accessibility?', 'It can be. Screen readers may spell these characters out or skip them, and search cannot find them. Use them for decoration, not for the words people need to read or find.'],
  ],
  related: ['case-converter', 'word-counter', 'lorem-ipsum-generator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Where the letters come from',
    p: [
      'Unicode, the standard behind all text on computers, includes several complete alphabets of letter-like symbols for mathematics: bold, italic, script, fraktur, double-struck, sans-serif and monospace. A few letters were encoded earlier in other places, such as ℎ for italic h and ℜ for fraktur R, and the generator uses those so every letter is filled. Circled, squared and fullwidth letters come from other symbol blocks, small caps from phonetic letters, and strikethrough and underline from combining marks added after each character.',
    ],
  },
  {
    h: 'Using it well',
    list: [
      'Style a name or a short phrase, not whole paragraphs: long runs are hard to read.',
      'Check how it looks on a phone and a computer before using it somewhere important.',
      'Keep a plain version of anything people may search for, such as your business name.',
    ],
    p: [],
  },
];
