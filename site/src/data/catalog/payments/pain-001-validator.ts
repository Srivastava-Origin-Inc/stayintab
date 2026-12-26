import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'pain-001-validator', crate: 'sit-iso20022', ui: 'iso20022-viewer', variantOf: 'iso20022-viewer', preset: { sample: 'pain.001 sample' },
  glyph: 'pain', hub: 'payments', name: 'pain.001 validator', h1: 'pain.001 validator: check a payment file before sending',
  title: 'pain.001 Validator: Check a Payment File, Offline',
  description: 'Check a pain.001 credit transfer file before uploading it to your bank: counts, control sums, IBANs, BICs, dates, amounts and duplicates. Offline.',
  blurb: 'Check a payment file before the bank does.', frameHeight: 820,
  intro: 'A pain.001 is the file your accounting or ERP system produces to pay suppliers or staff: one XML document with payment blocks, each drawn from one of your accounts on one execution date, holding the individual transfers. Banks reject the whole file for small mistakes, often hours later. Paste or open the file here first. It checks the group header’s NbOfTxs and CtrlSum against the transfers, does the same for every payment block, tests the check digits of every IBAN, the format of every BIC, the execution date, decimal places for the currency, missing creditor names or accounts, and EndToEndIds that are missing, too long or repeated. Then it lists every transfer in a table you can export to CSV for a second pair of eyes. The file stays in your browser: supplier bank details never leave this tab.',
  steps: [
    'Paste the pain.001 or open the XML file your system exported. A sample is loaded to try.',
    'Fix anything listed under Problems; each says which payment block and transaction it is in.',
    'Check the totals per payment block, then export the transfers as CSV for approval if you need to.',
  ],
  faq: [
    ['Which pain.001 versions does it read?', 'It reads by element name, so the common versions work: 001.001.03, still widely used for SEPA, and the newer 001.001.09 and later that banks are moving to with structured addresses.'],
    ['Does passing mean my bank will accept it?', 'It means the file is consistent and the details are well formed. Banks add rules of their own: allowed services, cut-off times, the name you are registered under, character sets and limits. Use your bank’s test channel for a first file.'],
    ['Does it check the XSD schema?', 'Not yet. It checks the XML is well formed and runs the checks above, which cover the mistakes that most often cause rejections. A schema check would also catch elements in the wrong order.'],
    ['Why is a repeated EndToEndId only a warning?', 'The standard does not forbid it, but your reconciliation will suffer: the EndToEndId comes back on statements and status reports, and two payments with one ID cannot be told apart.'],
  ],
  related: ['iso20022-viewer', 'iban-validator', 'pain-002-viewer', 'bic-validator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How a pain.001 is laid out',
    list: [
      'GrpHdr, the group header: a MsgId unique to this file, the creation time, NbOfTxs (all transfers in the file) and an optional CtrlSum (all amounts added up).',
      'PmtInf, one or more payment information blocks: a PmtInfId, the requested execution date, the debtor (you), the account to debit and your bank. Each block may repeat NbOfTxs and CtrlSum for its own transfers.',
      'CdtTrfTxInf inside each block, one per transfer: the EndToEndId, the instructed amount and currency, the creditor’s name, account and bank, and remittance information.',
    ],
    p: [],
  },
  {
    h: 'The mistakes that get files rejected',
    list: [
      'Header counts or control sums that no longer match after someone removed or edited a payment by hand.',
      'An IBAN with a typing mistake: its two check digits catch almost all of them.',
      'Amounts with too many decimals, such as 10.505 euros, or zero amounts.',
      'A missing or past execution date, or one written in the wrong form.',
      'A creditor without a name or account, or a BIC with the wrong number of characters.',
    ],
    p: ['Each problem is reported with the payment block and the position of the transfer inside it, so you can find it in your system.'],
  },
  {
    h: 'After you send it',
    p: [
      'Your bank answers with a pain.002 status report: accepted, partly accepted or rejected, with a reason code for each rejected transfer. Open it in the pain.002 viewer to see which transfers failed and why, matched by EndToEndId. The money then shows on your statement as camt.053 entries, which carry the same EndToEndId.',
    ],
  },
];
