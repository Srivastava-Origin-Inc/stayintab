import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'sepa-creditor-identifier',
  crate: 'sit-reference',
  glyph: 'CI',
  hub: 'payments',
  name: 'SEPA creditor identifier',
  h1: 'SEPA creditor identifier checker',
  title: 'SEPA Creditor Identifier (CI) Checker: Check Digits',
  description: 'Check a SEPA Direct Debit creditor identifier such as DE98ZZZ09999999999: country, check digits, business code and national identifier.',
  blurb: 'Check a direct debit creditor ID.',
  frameHeight: 500,
  intro: 'A SEPA creditor identifier names the company that collects a SEPA Direct Debit. It is printed on every mandate and pre-notification, and is required in the files a creditor sends to its bank. Paste one to check its country code and check digits and to see its parts: the business code and the national identifier. When the check digits do not match, the tool shows the right ones, so a mistyped character is easy to find. It works from the published format only and has no register of creditors, and nothing you paste leaves this tab.',
  steps: [
    'Paste the creditor identifier; spaces are ignored and letters made upper case.',
    'Read whether the country and check digits are right.',
    'Check the business code and national identifier against what your bank or the creditor gave you.',
  ],
  faq: [
    ['Where do I find a creditor identifier?', 'On the direct debit mandate you signed and on the notice the creditor sends before each debit, together with the mandate reference. On a bank statement it appears with the debit.'],
    ['What is ZZZ in the middle?', 'The creditor business code: three characters a creditor can use to tell its business lines apart. ZZZ is the usual value when it has only one. It is not part of the check, so any value passes.'],
    ['Does a valid result mean the creditor is genuine?', 'No. It means the identifier is well formed. Each country’s issuing body, or the creditor’s bank, can confirm who holds it. If you do not recognise a direct debit, ask your bank.'],
    ['Why do identifiers have different lengths?', 'The national identifier after the business code follows each country’s own format, so a German identifier has 18 characters and others differ. The whole identifier has at most 35.'],
  ],
  related: ['iban-validator', 'bic-validator', 'rf-creditor-reference'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How a creditor identifier is built',
    p: ['A SEPA creditor identifier has four parts:'],
    list: [
      'Country code (2 letters): where the identifier was issued, such as DE, FR or NL.',
      'Check digits (2 digits): worked out from the country code and the national identifier.',
      'Creditor business code (3 characters): chosen by the creditor, often ZZZ; not part of the check.',
      'National identifier: assigned in the issuing country, in that country’s own format.',
    ],
  },
  {
    h: 'How the check digits work',
    p: [
      'The check uses the same arithmetic as an IBAN (ISO 7064, mod 97-10), but skips the business code. Take the national identifier, add the country code and the check digits, turn each letter into a number (A = 10 … Z = 35), and divide by 97: the remainder must be 1. Because the business code is left out, a creditor can change it without getting a new identifier, and the tool cannot check it.',
    ],
  },
  {
    h: 'Using it in direct debit files',
    p: [
      'A creditor puts its identifier in every SEPA Direct Debit it sends, together with the mandate reference and the date the mandate was signed. The payer’s bank uses the identifier and mandate reference together to check the debit against the mandate. A mistyped identifier can make debits fail, or look like a different creditor to the payer, so check it when you set up a new collection file.',
    ],
  },
  {
    h: 'Test identifiers',
    p: [
      'DE98ZZZ09999999999, the example on this page, is a test identifier published by the Deutsche Bundesbank for software testing. Use a test identifier like it in sample files and never a real creditor’s, and check your bank’s test environment for the identifier it expects.',
    ],
  },
];
