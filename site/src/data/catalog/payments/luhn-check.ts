import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'luhn-check',
  crate: 'sit-luhn',
  glyph: 'mod10',
  hub: 'payments',
  name: 'Luhn checker',
  h1: 'Luhn check digit calculator',
  title: 'Luhn Check Digit Calculator and Validator (local)',
  description: 'Validate a number with the Luhn (mod 10) algorithm, find the correct check digit, and generate synthetic test numbers. Runs in your browser.',
  blurb: 'Validate mod 10, find the check digit, make test numbers.',
  frameHeight: 520,
  intro: 'The Luhn algorithm (mod 10) protects payment card numbers, Canadian Social Insurance Numbers, IMEIs and many account numbers against typing mistakes. Paste a number to see whether its last digit is correct and, if not, what it should be. The generator makes numbers for test data; it will not produce numbers in payment card ranges.',
  steps: [
    'Paste a number; spaces and dashes are ignored.',
    'See whether it passes, and the expected check digit.',
    'For test data, give a prefix (not starting 2–6), a length and a count.',
  ],
  faq: [
    ['Why can’t I generate card numbers?', 'Card ranges belong to real issuers. Payment processors publish official test card numbers for their sandboxes; use those.'],
    ['Does passing Luhn mean a card or SIN is real?', 'No. It catches typos only. One in ten random numbers passes.'],
    ['Is anything uploaded?', 'No. The check runs in a sandboxed frame without network access.'],
  ],
  related: ['iban-validator', 'aba-routing-number', 'hash-generator', 'iso20022-viewer', 'barcode-generator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How the Luhn algorithm works',
    p: ['The last digit of a Luhn-protected number is a check digit calculated from all the others. To test a number:'],
    list: [
      'Starting from the rightmost digit and moving left, double every second digit (the second from the right, the fourth, and so on).',
      'If doubling gives a two-digit number, add its digits together, or equivalently subtract 9.',
      'Add up all the digits, doubled and undoubled.',
      'If the total ends in 0, the number passes.',
    ],
  },
  {
    h: 'A worked example',
    p: [
      'Take 7992739871 and find its check digit. Doubling every second digit from the right of the full eleven-digit number means doubling 1, 8, 3, 2 and 9 in the payload. They become 2, 16→7, 6, 4 and 18→9. Adding those to the undoubled digits 7, 9, 7, 9 and 7 gives 67. The check digit is the amount needed to reach the next multiple of ten, so it is 3, and the full number is 79927398713. Paste it above to see it pass, then change any single digit to see it fail.',
    ],
  },
  {
    h: 'What it catches',
    p: [
      'Luhn detects every single-digit mistake and almost every swap of two neighbouring digits; the one swap it misses is 09 and 90. It is a guard against typing errors, not a security feature. About one random number in ten passes, so a passing number tells you nothing about whether it was issued.',
    ],
  },
  {
    h: 'Where Luhn is used',
    list: [
      'Payment card numbers.',
      'Canadian Social Insurance Numbers (nine digits).',
      'IMEI numbers that identify mobile phones (fifteen digits).',
      'Many loyalty, gift card and account numbering schemes.',
    ],
    p: ['The tool notes when a number has the length of a SIN or an IMEI. The first digit\'s meaning comes from the ISO/IEC 7812 industry list, which is a broad category, not an issuer lookup.'],
  },
  {
    h: 'Why the generator skips card ranges',
    p: [
      'Numbers starting 2 to 6 fall in ranges allocated to payment card issuers. Random Luhn-valid numbers in those ranges can collide with real cards, so the generator refuses them. Card payment providers publish test card numbers that their sandboxes accept and that never move money; use those for checkout testing. For anything else, such as test SINs in a non-production system or sample account numbers, choose a prefix such as 99 or 000.',
    ],
  },
];
