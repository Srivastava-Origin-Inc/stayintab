import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'uuid-generator',
  crate: 'sit-uuid',
  glyph: 'ID',
  hub: 'developer',
  name: 'UUID / ULID',
  h1: 'UUID and ULID generator and inspector',
  title: 'UUID Generator (v4, v7) and ULID, with Inspector',
  description: 'Generate UUID v4, UUID v7 and ULID identifiers in bulk, and inspect any UUID or ULID to see its version and embedded time.',
  blurb: 'Make v4, v7 and ULIDs; decode version and time.',
  frameHeight: 600,
  intro: 'Generate random UUID v4s, time-ordered UUID v7s or ULIDs, one or a thousand at a time, using your browser’s cryptographic random number generator. Paste any UUID or ULID to see its version, its variant and, for time-based IDs, when it was created. Every UUID can also be shown as a ULID and the other way round, since both are 128 bits.',
  steps: [
    'Choose v4, v7 or ULID and how many, then press Generate.',
    'Switch on upper case or no hyphens if your system needs them.',
    'To inspect an ID, paste it in the Inspect box.',
  ],
  faq: [
    ['Which should I use as a database key?', 'UUID v7 or ULID. They start with a timestamp, so new rows land at the end of an index instead of at random places, which keeps inserts fast.'],
    ['Can two generated UUIDs collide?', 'A v4 has 122 random bits. You would need to make about 2.7 quintillion of them before the chance of a single collision reached one in two.'],
    ['Are these IDs secret?', 'Treat them as unpredictable, not secret. A v7 or ULID also reveals when it was created.'],
  ],
  related: ['unix-timestamp', 'hash-generator', 'base64'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Reading a UUID',
    p: [
      'A UUID is 128 bits written as 32 hexadecimal digits in groups of 8-4-4-4-12, for example 550e8400-e29b-41d4-a716-446655440000. The first digit of the third group is the version: 4 in that example. The first digit of the fourth group holds the variant; for standard UUIDs it is 8, 9, a or b. The inspector reads both, and for time-based versions it pulls out the moment the ID was made.',
    ],
  },
  {
    h: 'The versions you will meet',
    list: [
      'Version 1: a timestamp plus a node ID that is often the machine\'s network address, which leaks when and where it was created.',
      'Version 3 and 5: derived from a name with MD5 or SHA-1, so the same name always gives the same UUID.',
      'Version 4: 122 random bits. The most common kind.',
      'Version 6: version 1 rearranged so the IDs sort by time.',
      'Version 7: a 48-bit Unix time in milliseconds followed by random bits. Sorts by creation time.',
      'Version 8: a layout chosen by the application.',
    ],
    p: [],
  },
  {
    h: 'ULIDs',
    p: [
      'A ULID is also 128 bits: 48 bits of Unix milliseconds and 80 random bits, written as 26 characters of Crockford Base32. That alphabet leaves out I, L, O and U so IDs are easy to read aloud and hard to mistype. ULIDs sort by time as text, like UUID v7. Because both are 128 bits, the inspector shows each UUID as a ULID and each ULID as a UUID, which helps when two systems store the same ID differently.',
    ],
  },
  {
    h: 'Choosing for a database key',
    p: [
      'Random v4 keys scatter new rows across a B-tree index, which slows inserts and wastes cache as tables grow. UUID v7 and ULID start with the time, so new rows land near each other at the end of the index. Store them in a native 16-byte UUID or binary column rather than as 36-character text; it halves the space and speeds up comparisons. IDs generated here in one batch share a millisecond and are listed in sort order.',
    ],
  },
  {
    h: 'Randomness',
    p: [
      'The random bits come from your browser\'s cryptographic generator (crypto.getRandomValues), the same source used for keys, so the IDs are unpredictable. Nothing is generated on a server and nothing is logged.',
    ],
  },
];
