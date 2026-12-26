import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'password-generator',
  crate: 'sit-password',
  glyph: '***',
  hub: 'developer',
  name: 'Password generator',
  h1: 'Password and passphrase generator',
  title: 'Password Generator and Passphrase Generator (local)',
  description: 'Generate strong random passwords and diceware-style passphrases, see their entropy, and check how strong a password is. Runs in your browser; nothing is sent.',
  blurb: 'Random passwords, passphrases, strength check.',
  frameHeight: 620,
  intro: 'Make strong passwords of any length from the characters you choose, or memorable passphrases of random words from the EFF word list. Every choice uses your browser’s cryptographic random number generator, and the page cannot send anything over the network, so the passwords exist only on your screen. Each result shows its entropy in bits, the honest measure of how hard it is to guess. The Check strength tab estimates how quickly a password you type could be guessed, and points out the common words, sequences and years that make it weaker than it looks.',
  steps: [
    'Choose Password or Passphrase.',
    'Set the length or number of words and the kinds of characters.',
    'Press Generate for a new set, then Copy the one you want.',
    'To test an existing password, open Check strength and type it.',
  ],
  table: {
    caption: 'How much entropy is enough',
    head: ['Entropy', 'Suits'],
    rows: [
      ['under 36 bits', 'Nothing that matters; guessed quickly if the hash leaks'],
      ['about 60 bits', 'Accounts with rate limiting and two-factor authentication'],
      ['about 80 bits', 'Password manager master password, disk encryption'],
      ['128 bits or more', 'API keys, secrets and tokens that machines store'],
    ],
  },
  faq: [
    ['Are these passwords truly random?', 'Yes. They come from crypto.getRandomValues, the browser’s cryptographic generator, and each character or word is chosen without modulo bias.'],
    ['Password or passphrase?', 'A passphrase of six random words has about 78 bits and is far easier to type and remember. Use random characters where you never type the password yourself, such as in a password manager.'],
    ['Does the strength check send my password anywhere?', 'No. It runs in WebAssembly inside a sandbox that cannot make network requests. It also does not check breach lists, which would need the network.'],
  ],
  related: ['wifi-qr-code', 'hash-generator', 'uuid-generator', 'base64'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Where the randomness comes from',
    p: [
      'Every character and word is chosen with bytes from crypto.getRandomValues, the cryptographically secure generator built into your browser and seeded by your operating system. The engine does not use Math.random, and it picks from the character set by rejection sampling, so no character is more likely than another. The tool page runs in a sandbox that blocks network requests, and nothing is stored, so a generated password exists only on your screen until you copy it.',
    ],
  },
  {
    h: 'What entropy means',
    p: [
      'Entropy in bits measures how many guesses an attacker who knows exactly how the password was made would need: each extra bit doubles it. A random password scores its length times log2 of the number of possible characters, so 20 characters from 87 gives about 129 bits. A passphrase scores about 12.9 bits per word from the 7,776-word list, so six words give about 77.5 bits. Capitalising words adds nothing, because the attacker knows you did it.',
      'Length matters more than variety. Adding symbols to a 12-character password of letters and digits adds about 7 bits; making it four characters longer adds about 24.',
    ],
  },
  {
    h: 'Passwords or passphrases',
    list: [
      'Passwords in a password manager: random characters, 20 or more. You never type them.',
      'Master password, disk encryption, Wi-Fi: a passphrase of six or more words, which you can type and remember.',
      'API keys and machine secrets: 32 or more random characters, or 128 bits or more.',
      'Sites with strict rules: switch character sets on or off, or edit the symbol list to match what the site accepts.',
    ],
    p: [],
  },
  {
    h: 'How the strength check works',
    p: [
      'For a password you type, the tool looks for what attackers try first: very common passwords, words from its 7,776-word list, letter swaps such as @ for a, keyboard and alphabet sequences, repeated characters and years. Each part found is scored by how few guesses it takes, and the rest as random characters. It then estimates the time to guess at three speeds, from a website that limits attempts to a stolen fast hash attacked with graphics cards.',
      'Treat it as an upper bound. Real attackers use breach lists with billions of passwords and dictionaries far larger than this one, which no offline tool can match. A password a person made up is almost always weaker than its length suggests; one made by this generator is exactly as strong as its entropy says.',
    ],
  },
  {
    h: 'Word list credit',
    p: ['Passphrase words come from the EFF Large Wordlist by the Electronic Frontier Foundation, licensed under CC BY 3.0 US. The words were chosen to be familiar and easy to type.'],
  },
];
