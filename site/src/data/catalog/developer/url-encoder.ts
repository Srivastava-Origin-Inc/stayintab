import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'url-encoder',
  crate: 'sit-url',
  glyph: '%20',
  hub: 'developer',
  name: 'URL encode / parse',
  h1: 'URL encoder, decoder and parser',
  title: 'URL Encode and Decode, plus Query String Parser',
  description: 'Percent-encode and decode text for URLs, and split any URL into its parts with an editable table of query parameters. Remove tracking parameters in one click.',
  blurb: 'Percent-encode, decode, split a URL.',
  frameHeight: 1218,
  intro: 'Paste a URL to see it split into scheme, host, port, path, query and fragment, with every query parameter decoded in an editable table. Change, add or remove parameters and the tool rebuilds a correctly encoded URL; Remove tracking strips utm_ tags, fbclid, gclid and similar. The Encode and Decode tabs turn text into percent-encoding and back, with the three variants developers mix up: component, whole URL and form data. Decoding points out broken % sequences, text that was encoded twice, and + signs that mean spaces.',
  steps: [
    'Choose Parse URL, Encode or Decode.',
    'Paste your URL or text.',
    'In Parse URL, edit the parameter table and copy the rebuilt URL, or press Remove tracking.',
    'In Encode, pick Component for a single value, Whole URL for a full address, or Form data for HTML forms.',
    'In Decode, switch on + as space for query strings and form posts.',
  ],
  table: {
    caption: 'Common percent-encodings',
    head: ['Character', 'Encoded'],
    rows: [
      ['space', '%20, or + in form data and query strings'],
      ['&  =  ?  #', '%26  %3D  %3F  %23'],
      ['/  :  @', '%2F  %3A  %40'],
      ['%  +', '%25  %2B'],
      ['é (UTF-8, two bytes)', '%C3%A9'],
    ],
  },
  faq: [
    ['What is the difference between encodeURI and encodeURIComponent?', 'encodeURIComponent escapes everything except letters, digits and - _ . ! ~ * \' ( ), so it is right for one query value or path segment. encodeURI leaves characters such as / ? & = # alone, so it is only for a whole URL that is already put together.'],
    ['Why do I see %2520?', 'The text was encoded twice: % became %25 the second time. Decode it twice, and fix the code that encodes an already-encoded value.'],
    ['Is a space %20 or +?', 'Both are valid in a query string, where + means a space. In a path, only %20 is a space; a + there is a literal plus.'],
  ],
  related: ['base64', 'regex-tester', 'jwt-decoder'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Why URLs need encoding',
    p: [
      'A URL may only contain a limited set of ASCII characters, and some of them have jobs: / separates path segments, ? starts the query, & and = separate parameters, # starts the fragment. Anything else, and any of those characters used as data, is written as % followed by two hex digits for each byte of its UTF-8 form. So a space becomes %20, & becomes %26 and é, which is two bytes in UTF-8, becomes %C3%A9.',
    ],
  },
  {
    h: 'Choosing the right encoding',
    list: [
      'Component, like JavaScript’s encodeURIComponent: for one value going into a query parameter or path segment. It escapes everything except letters, digits and - _ . ! ~ * \' ( ).',
      'Whole URL, like encodeURI: for a complete URL that may contain spaces or accented letters. It keeps the delimiters : / ? # & = intact, so it must never be used on a single value.',
      'Form data (application/x-www-form-urlencoded): what HTML forms send. Spaces become + and everything except letters, digits and * - . _ is escaped.',
    ],
    p: ['Most encoding bugs come from using the whole-URL variant on a value: an & inside the value then splits it into two parameters.'],
  },
  {
    h: 'How URLs are parsed here',
    p: [
      'Parsing follows the WHATWG URL Standard, the rules browsers use, so the parts you see are the parts a browser would send. Hosts are lower-cased, default ports are dropped, and an internationalised domain is shown both in its xn-- (Punycode) form and in Unicode, which helps spot look-alike phishing domains. A URL without a scheme is read as https. A text that starts with ? or looks like a=1&b=2 is read as a query string on its own.',
    ],
  },
  {
    h: 'Editing parameters and removing tracking',
    p: [
      'Parameter names and values are shown decoded. Edit them in the table, add or remove rows, or sort them, and the URL below is rebuilt with correct form encoding. Remove tracking drops parameters that only identify a campaign or click: utm_ tags, fbclid, gclid, msclkid, mc_eid, _hsenc and similar. Check the result still works, since a few sites use their own parameter names for real content.',
      'When a parameter appears more than once the tool says so, because servers disagree: PHP keeps the last value, many Java and Node frameworks keep the first or all of them. That difference is behind a class of security bugs called parameter pollution.',
    ],
  },
  {
    h: 'Decoding problems the tool points out',
    list: [
      'A % not followed by two hex digits: the text was not encoded, or was cut. It is left as it is.',
      'Bytes that are not valid UTF-8, often because an old system encoded text as Latin-1.',
      'Double encoding, where %20 became %2520. Use Decode again, then fix the code that encodes twice.',
    ],
    p: [],
  },
];
