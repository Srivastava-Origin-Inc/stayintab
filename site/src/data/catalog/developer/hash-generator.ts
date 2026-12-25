import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'hash-generator',
  crate: 'sit-hash',
  glyph: '#',
  hub: 'developer',
  name: 'Hash generator',
  h1: 'Hash generator: SHA-256, SHA-512, SHA-3, MD5',
  title: 'Hash Generator: SHA-256, SHA-512, SHA-3, MD5 (local)',
  description: 'Hash text or files with SHA-256, SHA-512, SHA-3, SHA-1 and MD5 in your browser. Compare against an expected checksum. Nothing is uploaded.',
  blurb: 'SHA-2, SHA-3, SHA-1 and MD5 for text or files.',
  frameHeight: 560,
  intro: 'Type text or open a file to get its SHA-256, SHA-512, SHA-3, SHA-1 and MD5 digests at once. Paste an expected checksum and the matching digest is marked, which is the quick way to check a download. Files are read in your browser and never uploaded.',
  steps: [
    'Type or paste text, or choose Open file.',
    'Every digest updates as you type.',
    'Paste a published checksum into Expected to check it matches.',
  ],
  faq: [
    ['Which algorithm should I use?', 'SHA-256 for almost everything. MD5 and SHA-1 are broken for security and are listed only to check older checksums.'],
    ['Is text hashed as UTF-8?', 'Yes. The same text in another encoding gives a different hash.'],
    ['Can I hash passwords with this?', 'Plain hashes are the wrong tool for storing passwords; use a slow password hash such as Argon2 or bcrypt in your application.'],
  ],
  related: ['base64', 'text-compare', 'uuid-generator', 'luhn-check'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Which algorithm to use',
    p: ['A hash turns any input into a short fixed-length fingerprint. The same input always gives the same hash, and a one-character change gives a completely different one.'],
    list: [
      'SHA-256: the default choice for checksums, signatures and content addressing.',
      'SHA-384 and SHA-512: longer outputs from the same family, common in certificates and some package managers.',
      'SHA-224: a shortened SHA-256, rarely needed.',
      'SHA3-256 and SHA3-512: a different design standardised in 2015; use them when a specification asks for SHA-3.',
      'SHA-1 and MD5: collisions can be manufactured, so never rely on them for security. They are here because older downloads and systems still publish them.',
    ],
  },
  {
    h: 'Checking a download',
    p: [
      'Many projects publish a checksum next to each download. Choose Hash a file, pick the file you downloaded, and paste the published checksum into Expected. If one row turns green, the file matches. If nothing matches, check that you are comparing against the right algorithm and the right file, then download again; a mismatch means the file is incomplete or not the one that was published.',
      'Files are read by your browser and hashed in WebAssembly in this tab. They are not uploaded, which makes the tool suitable for internal builds and private documents.',
    ],
  },
  {
    h: 'Why my hash differs from the command line',
    p: ['When text hashes differently in two tools, the input is almost always different, not the algorithm.'],
    list: [
      'A trailing newline. echo "hello world" | sha256sum hashes 12 bytes including a newline; this tool hashes exactly what is in the box. Use echo -n or printf to match.',
      'Line endings. Text copied on Windows may contain CRLF instead of LF.',
      'Encoding. This tool hashes text as UTF-8. Accented letters in another encoding give different bytes and a different hash.',
      'Leading or trailing spaces copied with the text.',
    ],
  },
  {
    h: 'Hashes are not password storage or signatures',
    p: [
      'A plain hash is fast, which is what you want for checksums and what you do not want for passwords: an attacker can try billions of guesses a second. Store passwords with a deliberately slow function such as Argon2, scrypt or bcrypt. To prove a message came from someone who holds a key, use an HMAC or a digital signature rather than a bare hash.',
    ],
  },
];
