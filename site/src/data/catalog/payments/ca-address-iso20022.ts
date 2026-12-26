import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'ca-address-iso20022',
  crate: 'sit-caaddr',
  glyph: 'CA',
  hub: 'payments',
  name: 'Canadian address to ISO 20022',
  h1: 'Canadian address to ISO 20022 structured address',
  title: 'Canadian Address to ISO 20022 Structured Address',
  description: 'Turn a Canadian mailing address into ISO 20022 structured fields: building number, street, unit, town, province and postal code.',
  blurb: 'Split a Canadian address into ISO 20022 fields.',
  frameHeight: 600,
  intro: 'Payment messages increasingly need structured addresses rather than free-text lines. Paste a Canadian address the way people write it, such as “5-123 Main St, Toronto ON M5V 1A1”, and get the separate ISO 20022 fields with the XML ready to paste. It recognises units, suites, bureaux, PO boxes, French and English province names, and checks that the postal code fits the province. It uses format rules only, not an address database, so it cannot confirm an address exists.',
  steps: [
    'Paste an address on one line with commas, or on several lines.',
    'Check the fields and any notes about how a part was read.',
    'Copy the PstlAdr XML.',
  ],
  faq: [
    ['Does it confirm the address is real?', 'No. It checks the format, such as a valid postal code shape that matches the province, but has no address database.'],
    ['What happens to “Stn A” or rural route details?', 'The structured fields have no place for them, so the tool tells you they were left out.'],
    ['Why does the unit go in Room?', 'Room is the structured field for the unit, suite or apartment within a building.'],
  ],
  related: ['cpa-005-file-viewer', 'mt103-to-pacs008', 'iso20022-viewer', 'iban-validator', 'xml-formatter', 'bic-validator', 'canadian-routing-number'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Why structured addresses',
    p: [
      'Older payment formats carried an address as a few free-text lines. Payment networks are moving to structured addresses, where the town, postal code and country each have their own field, because they make sanctions screening and routing more reliable. Many networks are phasing out unstructured-only addresses during 2025 and 2026. Converting a Canadian address by hand is fiddly because Canadians write units, suites and provinces in several ways; this tool does the split for you.',
    ],
  },
  {
    h: 'How the fields map',
    list: [
      'BldgNb: the civic number, such as 123.',
      'StrtNm: the street name with its type and direction, such as Example St W.',
      'Room: the unit, suite, apartment or bureau. In "5-123 Example St", the 5 before the dash is the unit.',
      'PstBx: the PO box number. Station details such as "Stn A" have no structured field and are reported as dropped.',
      'TwnNm: the city or town.',
      'CtrySubDvsn: the two-letter province or territory code, such as ON or QC. Full names in English or French are converted.',
      'PstCd: the postal code in the form A1A 1A1.',
      'Ctry: CA.',
    ],
    p: [],
  },
  {
    h: 'The postal code checks',
    p: [
      'A Canadian postal code alternates letter, digit, letter, space, digit, letter, digit. The letters D, F, I, O, Q and U are never used, and W and Z never appear first. The first letter also tells you the region: A for Newfoundland and Labrador, B for Nova Scotia, C for Prince Edward Island, E for New Brunswick, G, H and J for Quebec, K, L, M, N and P for Ontario, R for Manitoba, S for Saskatchewan, T for Alberta, V for British Columbia, X for the Northwest Territories and Nunavut, and Y for Yukon. The tool flags a postal code that does not fit the province given, which usually means a typo in one or the other.',
    ],
  },
  {
    h: 'French addresses',
    p: [
      'Quebec addresses often put the street type first and the province in parentheses, as in "1000 rue Exemple, bureau 300, Montréal (Québec) H3B 0A1". The tool recognises bureau and app. for units, and Québec, Quebec, QC and PQ for the province, and keeps the street name in the order it was written.',
    ],
  },
  {
    h: 'Limits',
    p: [
      'The tool applies format rules only. It has no address database, so it cannot confirm that an address exists or correct a misspelt street. Rural routes (RR), general delivery and site and compartment addresses have no building number; the tool puts them in the street name field with a note, so check them before use. Station details after a PO box are reported as dropped. It also checks the field length limits of the ISO 20022 address type, such as 35 characters for the town and 70 for the street name.',
    ],
  },
];
