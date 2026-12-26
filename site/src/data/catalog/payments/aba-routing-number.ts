import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'aba-routing-number',
  crate: 'sit-routing',
  glyph: 'ABA',
  hub: 'payments',
  name: 'ABA routing number',
  h1: 'ABA routing number checker',
  title: 'ABA Routing Number Checker: Check Digit and Prefix',
  description: 'Check a US ABA routing number’s check digit and see what its first digits mean: Federal Reserve district and kind of institution. Runs in your browser.',
  blurb: 'Check digit and Federal Reserve district.',
  frameHeight: 520,
  intro: 'Paste a nine-digit US routing number, also called an ABA routing transit number, to check it before setting up a direct deposit, payroll or a payment. The last digit is a check digit worked out from the other eight, so most typing mistakes are caught, and the tool tells you which check digit the other eight call for. It also explains the first two digits, which give the Federal Reserve district and the kind of institution. It has no bank directory, so it does not name the bank, and nothing you paste leaves this tab.',
  steps: [
    'Paste the routing number; spaces and dashes are ignored.',
    'Read whether the check digit and prefix are right, and what the prefix means.',
    'Copy the nine digits for your form.',
  ],
  faq: [
    ['Where is the routing number on a check?', 'Bottom left: the nine digits between the ⑆ symbols. The account number and check number follow it.'],
    ['Does a valid result mean the bank exists?', 'No. It means the number is well formed and its check digit is right. Only a routing number directory, or the bank, can confirm it is in use.'],
    ['Why does my bank have more than one routing number?', 'Banks often have one per state or per bank they merged with, and many use a different number for wire transfers than for direct deposits and other ACH payments. Use the one your bank gives for the kind of payment.'],
    ['Will it check a Canadian routing number?', 'No: Canadian routing numbers are built differently and have no check digit. Use the Canadian routing number checker.'],
  ],
  related: ['canadian-routing-number', 'ach-file-viewer', 'luhn-check', 'iban-validator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How an ABA routing number is built',
    p: ['A routing transit number has nine digits in three parts:'],
    list: [
      'Digits 1–4, the Federal Reserve routing symbol: the first two give the Federal Reserve district and the kind of institution.',
      'Digits 5–8, the institution identifier, assigned to the bank.',
      'Digit 9, the check digit, worked out from the other eight.',
    ],
  },
  {
    h: 'How the check digit works',
    p: [
      'Multiply the nine digits by 3, 7, 1, 3, 7, 1, 3, 7 and 1 and add the results: for a valid routing number the total is a multiple of 10. That catches every single mistyped digit and most swaps of neighbouring digits. When the check fails, the tool works out which last digit the first eight would need; if your last digit differs, one of the nine was most likely copied wrong.',
    ],
  },
  {
    h: 'What the first two digits mean',
    list: [
      '01 to 12: a bank in one of the twelve Federal Reserve districts, from 01 Boston to 12 San Francisco.',
      '21 to 32: a thrift institution, such as a savings bank or credit union, in district 1 to 12.',
      '61 to 72: a number used only for electronic transactions, in district 1 to 12.',
      '00: the United States Government. 80: traveller’s cheques.',
    ],
    p: ['Any other first two digits are not used, so the number is wrong even if its check digit happens to work out.'],
  },
  {
    h: 'Checking before you pay',
    p: [
      'A correct check digit catches typing mistakes, not fraud: a criminal’s routing number is valid too. If you receive new or changed payment details by email, confirm them with the payee using a phone number you already trust before sending money.',
    ],
  },
];
