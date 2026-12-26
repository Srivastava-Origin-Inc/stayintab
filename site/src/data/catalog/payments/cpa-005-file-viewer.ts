import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'cpa-005-file-viewer',
  crate: 'sit-cpa005',
  glyph: '005',
  hub: 'payments',
  name: 'CPA 005 file viewer',
  h1: 'CPA 005 file viewer and checker (Canadian EFT / AFT)',
  title: 'CPA 005 File Viewer and Validator: Canadian EFT, Offline',
  description: 'Open a CPA 005 (1464-byte AFT) direct deposit or debit file to read every payment and check record counts, dates, transit numbers and trailer totals.',
  blurb: 'Read a Canadian EFT file and check its totals.',
  frameHeight: 760,
  intro: 'Canadian payroll systems and accounting software produce CPA 005 files, the Payments Canada standard for automated funds transfer (AFT), to pay employees and suppliers by direct deposit or collect pre-authorised debits. The format is fixed-width with 1464-character records and up to six payments per record, so it is hard to read by eye and easy to break by hand. Paste or open a file here to list every payment with its payee, institution and transit, account, amount and due date. The viewer checks the record counts, that the originator ID and file creation number agree on every record, the Julian dates, the 0IIITTTTT institution and transit numbers, and that the trailer’s total values and numbers of credits and debits match the payments. Export the payments as CSV for approval. Payroll files hold everyone’s bank details, so the file is read in your browser and never uploaded.',
  steps: [
    'Paste the file, or open it. A sample payroll file is loaded to try.',
    'Read the result: problems by record number, then the trailer totals.',
    'Check the payments table, or export it as CSV for whoever approves the run.',
  ],
  faq: [
    ['My bank calls it an EFT or AFT file. Is that this?', 'Usually, yes: most Canadian banks accept the 1464-byte CPA 005 layout for direct deposits and pre-authorised debits, under names such as EFT, AFT or direct deposit file. Some banks also offer an 80-byte variant of their own; the viewer tells you when a file has short records like that, because it does not read them.'],
    ['Does my bank add its own rules?', 'Often. Banks set the originator ID and the destination data centre, decide what goes in the header’s reserved area, and limit which transaction types you may use. Your bank’s CPA 005 guide has the final word; this viewer checks the layout and arithmetic common to all of them.'],
    ['What is the 0IIITTTTT number?', 'The payee’s institution and branch in electronic form: a leading zero, the three-digit institution number and the five-digit transit number. The Canadian routing number tool converts it to and from the cheque form.'],
    ['What do the transaction type codes mean?', 'The three-digit code says what kind of payment it is, such as payroll or a supplier payment. The codes come from the Payments Canada list your bank supplies, and the viewer shows them as written rather than guessing their names.'],
  ],
  related: ['canadian-routing-number', 'ach-file-viewer', 'ca-address-iso20022', 'pain-001-validator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How a CPA 005 file is built',
    list: [
      'A header record, type A: originator ID, file creation number, creation date (0YYDDD, the day of the year), the destination data centre and, at most banks, the currency.',
      'Detail records: C for credits (deposits to payees) and D for debits (pre-authorised debits from payors). Each holds up to six payments in 240-character segments.',
      'A trailer record, type Z: the total value and number of debits, then of credits.',
    ],
    p: ['Every record starts with its type, a nine-digit running count (the header is 000000001), the originator ID and the file creation number, and is padded to exactly 1464 characters.'],
  },
  {
    h: 'What a payment segment holds',
    list: [
      'Transaction type: three digits from the Payments Canada list.',
      'Amount in cents, ten digits, with no decimal point.',
      'The date funds are due, as 0YYDDD.',
      'Institution and transit, as 0IIITTTTT, and the payee’s or payor’s account number.',
      'The originator’s short and long names, the payee’s name and your cross-reference number, which comes back on returns.',
      'An institution, transit and account for returned items: where money goes if the payment cannot be delivered.',
    ],
    p: [],
  },
  {
    h: 'Julian dates',
    p: [
      'Dates in CPA 005 are written as a zero, the last two digits of the year and the day of the year: 026365 is the 365th day of 2026, December 31. The viewer converts every date, flags day numbers the year does not have, and warns when a payment is due before the file was created.',
    ],
  },
  {
    h: 'Before you upload a payroll file',
    p: [
      'Compare the trailer total with the payroll register, check the number of credits against the number of employees paid, and look for any payee whose transit or account changed since the last run: a changed account on a payroll file is a common sign of fraud. The CSV export makes that comparison quick in a spreadsheet.',
    ],
  },
];
