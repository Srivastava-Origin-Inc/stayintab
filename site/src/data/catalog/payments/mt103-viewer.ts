import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'mt103-viewer',
  crate: 'sit-swift',
  glyph: '103',
  hub: 'payments',
  name: 'MT103 viewer',
  h1: 'MT103 viewer and checker',
  title: 'MT103 Viewer and Validator: Read a SWIFT Payment',
  description: 'Read a SWIFT MT103 payment message field by field, with payer, payee, banks and charges in plain words, and check its network rules. Runs offline.',
  blurb: 'Read a SWIFT payment and check its rules.',
  frameHeight: 1326,
  intro: 'Paste an MT103, the SWIFT message for a single customer credit transfer, to read it in plain words: who is paying whom, through which banks, how much, on which value date, and who pays the charges. Every field is listed with its name. The viewer then runs the checks that commonly cause rejections or repairs: mandatory fields, the date, currency and amount format, decimal places for the currency, BIC formats, line lengths, characters outside the SWIFT character set, the UETR’s format, and the rules between fields, such as an exchange rate when the instructed and settled currencies differ, or the charge fields allowed with OUR, SHA and BEN. Any other MT message is shown as a list of named fields. Nothing you paste leaves your browser.',
  steps: [
    'Paste the message, with or without its {1:} {2:} {3:} blocks, or open a file.',
    'Read the summary: payer, payee, their banks, amount, charges and remittance.',
    'Check the rule results and any problems, each with the line it is on.',
  ],
  faq: [
    ['Is MT103 still used after the move to ISO 20022?', 'Cross-border payments between banks on SWIFT moved to the ISO 20022 pacs.008 message, with the MT103 coexistence period ending in November 2025. MT103s remain in archives, in some domestic and correspondent arrangements, and as customer-facing payment confirmations, so reading them is still a daily task for many payment teams.'],
    ['What does "characters SWIFT MT does not allow" mean?', 'MT text fields use a restricted character set: letters, digits, space and / - ? : ( ) . , \' +. Accented letters, & and @ are not allowed, and are a common reason for repair or rejection. Replace them, for example É with E and & with AND.'],
    ['Does it check the BICs exist?', 'No. It checks their format only: 8 or 11 characters, with letters where letters belong. No directory is used.'],
    ['Which charge rules does it check?', 'With OUR, field 71F (sender’s charges) is not allowed. With SHA, 71G (receiver’s charges) is not allowed. With BEN, at least one 71F is required and 71G is not allowed. Whenever 71F or 71G appears, 33B (instructed amount) must be present.'],
  ],
  related: ['mt103-to-pacs008', 'bic-validator', 'iban-validator', 'iso20022-viewer', 'mt940-to-csv'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'The fields of an MT103',
    list: [
      ':20: the sender’s reference for the payment, at most 16 characters.',
      ':23B: the bank operation code, normally CRED.',
      ':32A: value date, currency and the amount to be settled between the banks.',
      ':33B: the amount the payer originally instructed, which can differ from 32A by currency or by charges deducted on the way.',
      ':50A:, :50F: or :50K: the payer (ordering customer): a BIC, structured lines, or account, name and address.',
      ':52A: the payer’s bank, :56A: an intermediary bank, :57A: the payee’s bank (account with institution).',
      ':59:, :59A: or :59F: the payee (beneficiary customer), with their account on the first line.',
      ':70: remittance information, such as an invoice number, in up to four lines of 35 characters.',
      ':71A: who pays the charges: OUR, SHA or BEN. :71F: and :71G: list charges taken.',
      ':72: instructions from the sender to the receiver.',
    ],
    p: [],
  },
  {
    h: 'The blocks around the text',
    p: [
      'A complete message starts with headers. Block 1 holds the sending bank’s address, block 2 the message type and the receiving bank, and block 3 optional user headers, among them field 121, the UETR: a unique end-to-end reference in UUID form that lets every bank on the route track the payment. Block 4 is the text, ending with a line holding only a dash. The viewer reads the sender, receiver and UETR when they are there, and works on the text alone when they are not.',
    ],
  },
  {
    h: 'OUR, SHA and BEN',
    p: [
      'OUR means the payer covers every bank’s charges, so the payee should receive the full amount. SHA means each side pays its own bank, and intermediaries may deduct theirs from the amount. BEN means the payee pays everything, and the charges deducted so far are listed in 71F. Disputes about short payments often come down to this one field.',
    ],
  },
  {
    h: 'From MT103 to pacs.008',
    p: [
      'In ISO 20022 the same payment is a pacs.008 message. The payer and payee become Dbtr and Cdtr, their banks DbtrAgt and CdtrAgt, field 70 becomes RmtInf, and structured addresses replace free-text lines. The ISO 20022 viewer reads pacs.008 messages in the same plain way as this page reads MT103s.',
    ],
  },
  {
    h: 'Why offline matters here',
    p: [
      'A payment message names the payer and payee, their accounts and addresses, and what the payment was for. This viewer runs as WebAssembly in a sandboxed frame that cannot make network requests, so production messages can be inspected without the data leaving your computer. Your organisation’s own data rules still apply.',
    ],
  },
];
