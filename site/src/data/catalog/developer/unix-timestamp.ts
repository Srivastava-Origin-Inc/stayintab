import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'unix-timestamp',
  crate: 'sit-time',
  glyph: 'unix',
  hub: 'developer',
  name: 'Unix timestamp',
  h1: 'Unix timestamp converter',
  title: 'Unix Timestamp Converter (seconds, ms, ISO 8601)',
  description: 'Convert Unix timestamps in seconds, milliseconds, microseconds or nanoseconds to dates in UTC and any time zone, and dates back to timestamps.',
  blurb: 'Epoch seconds or ms to dates, and back.',
  frameHeight: 600,
  intro: 'Paste a Unix timestamp and see the date in UTC, in your own time zone and in any other, with the weekday, ISO week and how long ago it was. The unit is detected from the number’s size, so seconds, milliseconds, microseconds and nanoseconds all work. It also reads dates: ISO 8601 with or without an offset, plain dates and HTTP dates, and gives the timestamp back. A live clock shows the current timestamp.',
  steps: [
    'Paste a timestamp or a date, or press Now.',
    'Read the result in UTC, your time zone and the extra zone you pick.',
    'Copy whichever form you need: seconds, milliseconds, ISO 8601 or HTTP date.',
  ],
  faq: [
    ['How does it know if my number is seconds or milliseconds?', 'By its length. Today’s time is 10 digits in seconds and 13 in milliseconds. Up to 11 digits is read as seconds, 12–14 as milliseconds, 15–17 as microseconds and longer as nanoseconds. The detected unit is shown.'],
    ['Does it handle leap seconds?', 'Unix time ignores leap seconds; every day is exactly 86,400 seconds. This tool does the same, like almost all software.'],
    ['Which time zone data does it use?', 'Your browser’s own, so daylight saving changes are applied the way your operating system knows them.'],
  ],
  related: ['uuid-generator', 'jwt-decoder', 'json-formatter', 'cron-expression'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'What a Unix timestamp is',
    p: [
      'A Unix timestamp counts seconds since 00:00:00 UTC on 1 January 1970, called the Unix epoch. It is the same number everywhere in the world at the same instant, which is why systems store time this way and convert to local time only for display. Negative numbers are moments before 1970.',
    ],
  },
  {
    h: 'Seconds, milliseconds or more',
    p: ['Different languages count in different units, which is the most common source of confusion:'],
    list: [
      'Seconds: Unix shells (date +%s), PHP time(), Python time.time() (with a fraction), JWT claims, most databases.',
      'Milliseconds: JavaScript Date.now(), Java System.currentTimeMillis(), many JSON APIs.',
      'Microseconds: PostgreSQL internals, some logging systems.',
      'Nanoseconds: Go time.UnixNano(), InfluxDB, some tracing tools.',
    ],
  },
  {
    h: 'Common mistakes',
    list: [
      'Reading milliseconds as seconds gives a date tens of thousands of years in the future; reading seconds as milliseconds gives a date in January 1970. This tool detects the unit from the length to avoid both.',
      'Treating a date-time without a zone as local time on one machine and UTC on another. ISO 8601 times should carry Z or an offset such as -05:00.',
      'Adding 24 hours to cross a day in local time. On daylight-saving changeover days a local day is 23 or 25 hours long.',
    ],
    p: [],
  },
  {
    h: 'Formats it shows',
    list: [
      'ISO 8601 / RFC 3339, such as 2026-12-17T15:00:00Z: the safest text form for APIs and logs.',
      'HTTP date, such as Thu, 17 Dec 2026 15:00:00 GMT: used in Date, Expires and Last-Modified headers.',
      'RFC 2822: the date format of email headers.',
      'ISO week, such as 2026-W51: weeks start on Monday, and week 1 contains the year\'s first Thursday.',
    ],
    p: [],
  },
  {
    h: 'The year 2038 problem',
    p: [
      'Systems that store Unix time as a signed 32-bit number run out at 2147483647, which is 03:14:07 UTC on 19 January 2038; one second later the value wraps to a date in 1901. Most modern systems use 64 bits, but embedded devices, old file formats and some database columns still do not. The tool notes when a time is past that limit so you can check how it will be stored.',
    ],
  },
];
