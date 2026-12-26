import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'camt-053-to-csv', crate: 'sit-iso20022', ui: 'iso20022-viewer', variantOf: 'iso20022-viewer', preset: { sample: 'camt.053 sample' },
  glyph: 'camt', hub: 'payments', name: 'camt.053 to CSV', h1: 'camt.053 to CSV: bank statement XML to a spreadsheet',
  title: 'camt.053 to CSV Converter (camt.052, camt.054), Offline',
  description: 'Convert a camt.053 XML bank statement to CSV for Excel, with every entry, its references and remittance text, and a check that the balances add up.',
  blurb: 'XML bank statements to a spreadsheet.', frameHeight: 820,
  intro: 'Banks now send end-of-day statements as camt.053 XML instead of MT940 or PDF. That is better for software and worse for people: a single statement can run to thousands of nested lines. Open the file here and get its entries as a table, then Export CSV for Excel, Google Sheets or an import into your bookkeeping. Each row has the booking date, amount, credit or debit, status, the bank’s reference, the EndToEndId your payer sent and the remittance text, so incoming payments can be matched to invoices. Before you rely on it, the converter checks that the opening balance plus the booked entries equals the closing balance, and that the number of entries matches the statement summary. Intraday camt.052 reports and camt.054 debit and credit notifications convert the same way. Statements reveal every customer and supplier you deal with, so the file is read in your browser and never uploaded.',
  steps: [
    'Open the camt.053 file from your online banking, or paste the XML. A sample is loaded to try.',
    'Check the balance line: opening plus booked entries should equal closing.',
    'Click Export CSV to save every entry, one row each, with its statement and account.',
  ],
  faq: [
    ['Are pending entries included?', 'They are listed, with their status, and exported, but left out of the balance check, because the bank has not booked them yet.'],
    ['One payment in my statement holds many transactions. How is it shown?', 'A batch entry, such as a salary run, is one entry with one total. The CSV has one row per entry, with the first transaction’s references; open the tree below the table to see every transaction inside it.'],
    ['Will Excel read the amounts as numbers?', 'Yes. Amounts use a full stop as the decimal mark, without thousands separators, and the file starts with a byte-order mark so Excel reads accents correctly.'],
    ['Can it read MT940 statements too?', 'Use the MT940 to CSV converter for SWIFT MT940 and MT942 statements; it produces the same kind of table.'],
  ],
  related: ['iso20022-viewer', 'mt940-to-csv', 'csv-json', 'pain-001-validator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'camt.053, camt.052 and camt.054',
    list: [
      'camt.053, the bank-to-customer statement: one per account per day, with opening and closing booked balances and every entry booked that day.',
      'camt.052, the account report: an intraday view of the same account, sent several times a day, often with interim balances.',
      'camt.054, the debit or credit notification: a message per incoming or outgoing payment or batch, with no balances at all.',
    ],
    p: ['All three describe entries the same way, so this page reads all of them and exports the same columns.'],
  },
  {
    h: 'What each CSV column holds',
    list: [
      'Statement and Account: which statement and account the entry belongs to, so files with many accounts stay usable.',
      'Booking date: the day the bank booked the entry; the value date is in the XML tree when you need it.',
      'Amount, Currency and Sign: the amount is always positive; Sign is CRDT for money in and DBIT for money out.',
      'Status: BOOK for booked entries, PDNG for pending ones.',
      'Servicer ref: the bank’s own reference, the one to quote when you call the bank.',
      'End-to-end ID and Remittance: what the payer sent, usually an invoice or customer number, which is what you match on.',
    ],
    p: [],
  },
  {
    h: 'If the balances do not add up',
    p: [
      'A difference usually means the file was cut short in transfer, or one statement was assembled from several pages and a page is missing. Compare the entry count with the summary first. A one-cent difference is real: amounts are added as exact decimals, never as floating-point numbers.',
    ],
  },
];
