import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'canadian-routing-number',
  crate: 'sit-routing',
  glyph: 'CAN',
  hub: 'payments',
  name: 'Canadian routing number',
  h1: 'Canadian routing number checker and converter',
  title: 'Canadian Routing Number: Transit and Institution Check',
  description: 'Check a Canadian transit and institution number and convert it between the cheque form (12345-003) and the 9-digit electronic form (000312345).',
  blurb: 'Transit + institution, cheque and electronic forms.',
  frameHeight: 520,
  intro: 'Paste a Canadian routing number in any form people write it: from a cheque (12345-003), with the institution first, or as the nine digits used in electronic payments (000312345). The tool splits it into the 5-digit branch transit number and the 3-digit institution number, names the institution if it is one of the major banks, and gives both forms ready to copy. Canadian routing numbers have no check digit, so the tool checks the format and points out common mix-ups, such as a US routing number pasted by mistake. Nothing is looked up online, and nothing you paste leaves this tab.',
  steps: [
    'Paste the routing number; spaces, dashes and cheque symbols are ignored.',
    'Check the transit and institution numbers it found.',
    'Copy the cheque (MICR) form or the electronic (EFT) form your form or file asks for.',
  ],
  faq: [
    ['Where do I find my routing number?', 'At the bottom of a cheque: after the cheque number come the 5-digit transit number and the 3-digit institution number, then the account number. Online banking and void cheques or direct deposit forms show them too.'],
    ['Why does an electronic routing number start with 0?', 'Electronic payment files use nine digits: a leading 0, the 3-digit institution number and the 5-digit transit number. 12345-003 on a cheque becomes 000312345 in a payroll or pre-authorized debit file.'],
    ['What do I give for an international wire to Canada?', 'Usually the bank’s SWIFT code (BIC), your account number, and the routing number, often written as //CC followed by the nine-digit electronic form, such as //CC000312345. Ask your bank for its exact wire instructions.'],
    ['Can it tell me if the branch exists?', 'No. Canadian routing numbers have no check digit, and the tool has no branch directory, so it checks the format only. Your bank can confirm a transit number.'],
  ],
  related: ['cpa-005-file-viewer', 'aba-routing-number', 'bic-validator', 'ca-address-iso20022'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'The two numbers in a Canadian routing number',
    p: ['Domestic Canadian payments are routed by two numbers together:'],
    list: [
      'Transit number (5 digits): the branch that holds the account. The same bank has thousands of them.',
      'Institution number (3 digits): the bank or credit union, such as 003 for Royal Bank of Canada or 815 for Desjardins.',
    ],
  },
  {
    h: 'Cheque form and electronic form',
    p: [
      'Cheques print the transit number first, then the institution number, in the magnetic-ink (MICR) line along the bottom, often shown as 12345-003. Electronic payment files, such as payroll and pre-authorized debit files in the CPA 005 format, use one 9-digit field instead: a leading 0, the institution number, then the transit number, so 000312345. The digits are the same; only the order and the leading zero differ. Mixing the two up is a common reason a direct deposit is rejected.',
    ],
  },
  {
    h: 'What it can and cannot check',
    p: [
      'Unlike a US ABA routing number or an IBAN, a Canadian routing number has no check digit, so a mistyped transit number still looks valid. The tool checks the length and the order of the digits, names the institution only when it is one of a short list of major institutions, and says when a 9-digit number looks more like a US routing number. It has no branch directory. Credit unions often use the institution number of a central organisation, so the name shown can be the central’s rather than your credit union’s. Confirm new payment details with the account holder.',
    ],
  },
  {
    h: 'Routing numbers and account numbers',
    p: [
      'The routing number says where the account is; the account number, usually 7 to 12 digits, says which account. Neither is secret, since both are printed on every cheque, but together they allow money to be taken as well as paid in, so share them only with people and companies you expect to pay or debit you.',
    ],
  },
];
