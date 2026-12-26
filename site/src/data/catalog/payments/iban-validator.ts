import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'iban-validator',
  crate: 'sit-iban',
  glyph: 'IBAN',
  hub: 'payments',
  name: 'IBAN validator',
  h1: 'IBAN validator and test IBANs',
  title: 'IBAN Validator and Test IBAN Generator (offline)',
  description: 'Check an IBAN’s length and mod-97 check digits for 77 countries, and generate synthetic test IBANs. Runs in your browser.',
  blurb: 'Check digits, length by country, and test IBANs.',
  frameHeight: 600,
  intro: 'Check that an IBAN is well formed: the country code, the length for that country, and the two check digits (ISO 13616, mod 97). If the check digits are wrong, the tool shows what they should be for the rest of the number, which usually reveals a typo. A generator makes synthetic IBANs with valid check digits for test data. Nothing is sent anywhere, so it is safe to paste customer data.',
  steps: [
    'Paste an IBAN; spaces and dashes are ignored.',
    'The result shows country, length, check digits and the account part.',
    'To make test data, choose a country and how many, then press Generate.',
  ],
  faq: [
    ['Does a valid result mean the account exists?', 'No. It means the IBAN is well formed. Only the bank can say whether the account exists.'],
    ['Are generated IBANs real accounts?', 'They are random account numbers with correct check digits, made for testing. Do not send money to them.'],
    ['Does Canada use IBANs?', 'No. Canadian accounts use a transit number, institution number and account number. A Canadian transit-number checker is planned.'],
  ],
  related: ['pain-001-validator', 'bic-validator', 'luhn-check', 'iso20022-viewer', 'rf-creditor-reference', 'sepa-creditor-identifier', 'aba-routing-number'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How an IBAN is built',
    p: [
      'An International Bank Account Number has three parts. The first two letters are the ISO country code. The next two digits are check digits. The rest, called the BBAN, is the domestic account number in that country\'s own format, which usually includes a bank code and sometimes a branch code. Every country has a fixed total length: 22 characters for Germany and the United Kingdom, 18 for the Netherlands, 27 for France and Italy, and as few as 15 for Norway. IBANs are printed in groups of four for readability, but the spaces are not part of the number.',
    ],
  },
  {
    h: 'How the check digits work',
    p: ['The check digits make almost every typing mistake detectable. The calculation is simple enough to do by hand:'],
    list: [
      'Move the first four characters (country code and check digits) to the end.',
      'Replace each letter with a number: A is 10, B is 11, and so on to Z, which is 35.',
      'Treat the result as one long whole number and divide it by 97.',
      'If the remainder is 1, the check digits are correct.',
    ],
  },
  {
    h: 'What a passing check does and does not prove',
    p: [
      'A pass means the IBAN has the right length for its country and its check digits agree with the rest of the number. That catches any single wrong character and almost all swapped pairs. It does not mean the account exists, is open, or belongs to the person you expect. Confirming that needs the receiving bank or a payee verification service.',
      'When the check digits are wrong, the tool shows what they would be for the account part as typed. If the expected digits are close to the ones you have, the mistake is probably in the check digits; if not, look for a typo in the account part. Letters and digits that look alike, O and 0 or I and 1, are the usual culprits.',
    ],
  },
  {
    h: 'Test IBANs',
    p: [
      'Developers need IBANs that pass validation for test data, form testing and demos. The generator builds random account parts in the right shape for the chosen country and computes correct check digits. They are not real accounts, though a random number can by chance match one, so use them only in test systems and never to send money.',
    ],
  },
  {
    h: 'Canada and the United States',
    p: [
      'Neither country uses IBANs. A Canadian account is identified by a five-digit branch transit number, a three-digit institution number and the account number. For a wire from abroad, the sender usually needs the receiving bank\'s BIC (SWIFT code) and the account details in that domestic form.',
    ],
  },
];
