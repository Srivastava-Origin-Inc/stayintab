import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'bic-validator',
  crate: 'sit-bic',
  glyph: 'BIC',
  hub: 'payments',
  name: 'BIC / SWIFT check',
  h1: 'BIC (SWIFT code) format checker',
  title: 'BIC / SWIFT Code Format Checker (offline)',
  description: 'Check that a BIC (SWIFT code) is well formed: length, country code, location and branch, with test-BIC and primary-office flags.',
  blurb: 'Check BIC length, country, location and branch.',
  frameHeight: 480,
  intro: 'Paste a BIC, often called a SWIFT code, to check its format and see its parts: the party prefix, the ISO country code, the location code and the optional branch code. The tool converts between the 8- and 11-character forms and flags test BICs, passive participants and reserved branch codes. It works from the published format rules only and has no BIC directory, so it cannot tell you which institution a code belongs to or whether the code has been issued.',
  steps: [
    'Paste a BIC; spaces are ignored and letters are made upper case.',
    'Read the parts and any problems or notes.',
    'Copy the 8- or 11-character form your system needs.',
  ],
  faq: [
    ['Is a BIC the same as a SWIFT code?', 'Yes. BIC is the standard name (ISO 9362); “SWIFT code” is the everyday name, because SWIFT is the registration authority.'],
    ['Does a valid result mean the bank exists?', 'No. It means the code is well formed. Only the official BIC directory, or the bank, can confirm a code is assigned.'],
    ['Do I need the 8- or 11-character form?', 'Either identifies the same primary office when the branch is XXX. Some forms require 11 characters; add XXX to an 8-character BIC.'],
  ],
  related: ['mt103-viewer', 'iban-validator', 'iso20022-viewer', 'canadian-routing-number', 'ca-address-iso20022', 'luhn-check'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How a BIC is built',
    p: ['A Business Identifier Code (ISO 9362) has 8 or 11 characters in four parts:'],
    list: [
      'Party prefix (4 characters): identifies the institution. Older codes use letters only; since 2014 digits are allowed.',
      'Country code (2 letters): the ISO 3166 code of the country where the institution is, such as CA, GB or DE.',
      'Location code (2 letters or digits): distinguishes institutions or offices in a country.',
      'Branch code (3 letters or digits, optional): a particular branch. XXX, or no branch at all, means the primary office.',
    ],
  },
  {
    h: 'What the checks catch',
    list: [
      'Wrong length: a BIC is 8 or 11 characters. 9 or 10 usually means a character was lost or doubled.',
      'A country code that is not an ISO 3166 code, often from transposed letters.',
      'A branch code starting with X other than XXX; those are reserved.',
      'A location code ending in 0, which marks a test and training BIC that live payments should not use.',
      'A location code ending in 1 (passive participant, not directly connected) or 2 (the receiver pays for incoming messages).',
    ],
    p: [],
  },
  {
    h: 'What it cannot check',
    p: [
      'A BIC has no check digit, unlike an IBAN, so a typo that keeps the format valid cannot be detected from the code alone. Whether a code is assigned, and to which institution, is recorded in the official BIC directory, which this tool deliberately does not include. Confirm a beneficiary bank\'s BIC with the bank or your payment provider before sending money.',
    ],
  },
  {
    h: 'BICs and Canadian payments',
    p: [
      'Canadian banks have BICs for international payments. Domestic Canadian payments are routed by the three-digit institution number and five-digit branch transit number instead. When receiving a wire from abroad, you typically give the sender your bank\'s BIC, your account number, and often the institution and transit numbers too.',
    ],
  },
];
