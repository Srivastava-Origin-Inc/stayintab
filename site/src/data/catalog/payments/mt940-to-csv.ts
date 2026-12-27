import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'mt940-to-csv',
  crate: 'sit-swift',
  glyph: '940',
  hub: 'payments',
  name: 'MT940 to CSV',
  h1: 'MT940 to CSV converter and statement checker',
  title: 'MT940 to CSV Converter (MT942, MT950), Offline',
  description: 'Convert SWIFT MT940 and MT942 bank statements to CSV for Excel, and check that every statement’s balances add up. Runs offline in your browser.',
  blurb: 'Bank statements to a spreadsheet, with balance checks.',
  frameHeight: 1129,
  intro: 'Paste or open an MT940 bank statement file, the SWIFT format many banks still send for end-of-day statements, to read it as a table and export the entries as CSV for Excel, Google Sheets or your accounting software. Each statement shows its account, opening and closing balances, and entries with their value date, booking date, amount, transaction type, references and the information text from field 86. The converter then checks the arithmetic: the opening balance plus the entries must equal the closing balance, and each statement must open where the previous one closed. MT942 interim reports and MT950 statements are read too. Statements hold account numbers and payment details, so the file is read entirely in your browser and never uploaded.',
  steps: [
    'Paste the statement or open the file (.sta, .940, .txt and similar); files with many statements are fine.',
    'Read the checks: balances, statement sequence, and any line the converter could not read.',
    'Export CSV: one row per entry, with the account, statement number and a signed amount column ready for sums.',
  ],
  faq: [
    ['Does it work without the {1:} {2:} {4:} blocks?', 'Yes. Many banks deliver only the text of the statement, starting at :20:. The converter reads both, and a file with many statements one after another.'],
    ['How are reversals handled?', 'RC (reversal of a credit) counts as a debit and RD (reversal of a debit) as a credit, as the standard intends, and they are marked as reversals in the table.'],
    ['Why is the booking date in a different year?', 'Field 61 gives the booking date as month and day only. When a statement line is valued in December and booked in January (or the other way round), the year is moved accordingly.'],
    ['Can it read the structured codes some banks put in field 86?', 'It keeps field 86 as one line of text in the Information column, so bank-specific subfields such as ?20 or /EREF/ stay intact for you to split in a spreadsheet.'],
    ['What about camt.053, the XML statement?', 'Use the ISO 20022 viewer, which reads camt.053 statements and exports their entries as CSV too.'],
  ],
  related: ['camt-053-to-csv', 'iso20022-viewer', 'mt103-viewer', 'csv-json', 'ach-file-viewer'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'What is in an MT940',
    p: [
      'An MT940 is a customer statement message: the end-of-day record of one account, sent by the bank to its customer or to the customer’s other bank. Each field starts with a tag between colons. The ones that matter most for reconciliation are:',
    ],
    list: [
      ':20: the statement’s reference, and :25: the account.',
      ':28C: the statement number and page, such as 362/1.',
      ':60F: the opening balance: C or D for credit or debit, the date, the currency and the amount. :60M: is used on a continuation page.',
      ':61: one line per entry: value date, optional booking date, C or D, amount, a four-character transaction type such as NTRF, then the customer’s and the bank’s references.',
      ':86: free text about the entry above it: often the counterparty, remittance text or bank codes.',
      ':62F: the closing balance, and :64: the closing available balance.',
    ],
  },
  {
    h: 'MT942 and MT950',
    p: [
      'An MT942 is an interim report: entries posted so far today, often sent several times a day for cash positioning. It has no opening balance; instead fields 90D and 90C give the number and total of debits and credits, which the converter checks against the entries. An MT950 is a statement between banks for their own accounts; it has the same shape as an MT940 without field 86.',
    ],
  },
  {
    h: 'Amounts and dates in SWIFT format',
    p: [
      'Amounts use a comma as the decimal mark and have no thousands separators: 1250,00 or simply 1250, for a whole amount. Dates are YYMMDD. The CSV converts both to the forms spreadsheets expect, 1250.00 and 2026-12-28, and adds a signed amount column, negative for debits, so a column total gives the net movement directly.',
    ],
  },
  {
    h: 'MT940 and the move to ISO 20022',
    p: [
      'Banks are replacing MT statements with camt.053 (end of day) and camt.052 (intraday) in ISO 20022 XML. Many corporate customers will keep receiving MT940 for some time, and old statements stay in archives for years, so being able to read and convert them is still useful. For the XML formats, use the ISO 20022 viewer.',
    ],
  },
  {
    h: 'Why offline matters here',
    p: [
      'A bank statement lists every payment in and out of an account, with names and references. Converting it with an online tool sends all of that to a server you do not control. This converter runs as WebAssembly in a sandboxed frame that cannot make network requests, so the statement stays on your computer.',
    ],
  },
];
