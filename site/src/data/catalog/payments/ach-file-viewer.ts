import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'ach-file-viewer',
  crate: 'sit-nacha',
  glyph: 'ACH',
  hub: 'payments',
  name: 'ACH file viewer',
  h1: 'NACHA ACH file viewer and checker',
  title: 'ACH File Viewer and Validator (NACHA), Offline',
  description: 'Open a NACHA ACH file to read its batches and entries, and check every count, total, entry hash and routing number. Runs offline in your browser.',
  blurb: 'Read a NACHA file and check its totals.',
  frameHeight: 1112,
  intro: 'Paste or open a NACHA ACH file, the fixed-width format US banks use for payroll, direct deposits, vendor payments and direct debits. The viewer splits it into batches and entries, explains each transaction code and entry class, and lists addenda, returns and notifications of change in plain words. It then recomputes what the control records declare: entry and addenda counts, the entry hash, total debits and credits, and the block count, and checks every receiving routing number’s check digit. Problems are reported with their line number, so you can fix a file before your bank rejects it. ACH files hold names and account numbers, so this runs entirely in your browser and the file never leaves this tab.',
  steps: [
    'Paste the file, or open it (.ach, .txt or .dat).',
    'Read the result: problems with line numbers, then the control checks for the file and each batch.',
    'Browse each batch’s entries and their addenda, or export every entry as CSV.',
  ],
  faq: [
    ['Can it check a file before I upload it to my bank?', 'Yes, that is what it is for. It catches the mistakes that make banks reject a file: wrong totals or counts, a broken entry hash, short or long records, bad routing numbers and entries that do not belong in their batch. Your bank may also have rules of its own, such as cut-off times or which company ID to use.'],
    ['Does it change or fix the file?', 'No. It only reads. The line numbers tell you where to look, and the control checks show both the value the file declares and the value worked out from its entries.'],
    ['Does it read return and notification of change files?', 'Yes. Return addenda show the R code and what it means, with the original trace number; notifications of change show the C code and the corrected data.'],
    ['What about IAT (international) entries?', 'IAT batches are read and checked for counts and totals, and the receiver’s name is taken from the first IAT addenda record. The other IAT addenda are listed as they are.'],
    ['Why does it say my file is not padded?', 'ACH files are grouped in blocks of ten records, and the last block is filled with records of nines. Many banks insist on it; some do not. It is a warning, not an error.'],
  ],
  related: ['aba-routing-number', 'cpa-005-file-viewer', 'iso20022-viewer', 'canadian-routing-number', 'csv-json'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How an ACH file is built',
    p: [
      'Every line, called a record, is exactly 94 characters, and its first character says what it is. A file starts with one file header (1) and ends with one file control (9). In between are batches: a batch header (5), its entries (6), any addenda (7) attached to the entry before them, and a batch control (8). The file is then padded with lines of nines until the number of records is a multiple of ten.',
      'A batch groups entries from one company with the same entry class, description and effective date. A payroll file might have one batch of PPD credits for employees; a supplier run might have a batch of CCD credits to other businesses.',
    ],
  },
  {
    h: 'What the control records check',
    list: [
      'Entry and addenda count: how many 6 and 7 records the batch, or the whole file, contains.',
      'Entry hash: the sum of the first eight digits of every receiving routing number, keeping only the last ten digits. It changes if any routing number is altered, added or removed.',
      'Total debits and total credits, in cents, with no decimal point.',
      'Batch count and block count in the file control: how many batches there are and how many blocks of ten records the file fills.',
    ],
    p: ['Hand-edited files usually fail here first. Change one amount without updating both control records and the bank will reject the file, or worse, the batch.'],
  },
  {
    h: 'Transaction codes',
    p: [
      'The two-digit code on each entry says which kind of account it goes to and what it does. The first digit is the account: 2 checking, 3 savings, 4 general ledger, 5 loan. The second digit is the action: 2 a credit, 7 a debit, 3 and 8 prenotes (zero-amount test entries sent before the first real payment), 4 and 9 zero-amount entries that only carry remittance information, and 1 and 6 returns or notifications of change. So 22 is a deposit to a checking account and 37 a withdrawal from savings.',
      'A batch’s service class must agree with its entries: 220 allows only credits, 225 only debits, and 200 both. The viewer flags an entry that does not fit, and a prenote or zero-amount entry that carries an amount.',
    ],
  },
  {
    h: 'Entry classes (SEC codes)',
    list: [
      'PPD: payments to and from consumer accounts that the person agreed to in advance, such as payroll and recurring bills.',
      'CCD: credits and debits between businesses, often with one addenda record for an invoice reference.',
      'CTX: business payments carrying full remittance detail in many addenda records.',
      'WEB and TEL: consumer debits authorised online or by phone.',
      'IAT: payments that come from or go to a bank outside the United States.',
    ],
    p: ['The viewer names the class of every batch and lists the less common ones too.'],
  },
  {
    h: 'Returns and notifications of change',
    p: [
      'When a receiving bank cannot post an entry it sends it back as a return, with an addenda record carrying a reason code such as R01 (insufficient funds), R02 (account closed) or R03 (no account, or the name and number do not match). When an entry posts but some detail is out of date, it sends a notification of change instead, such as C01 for a wrong account number, with the corrected value. Originators are expected to update their records before the next payment. The viewer explains the common codes and shows the original trace number so you can match each one to the payment it refers to.',
    ],
  },
  {
    h: 'Why offline matters here',
    p: [
      'An ACH file is a list of people, their bank accounts and the amounts paid to them. Uploading it to a website to check it would put all of that on someone else’s server. This viewer runs as WebAssembly inside a sandboxed frame that cannot make network requests, so payroll and vendor files can be checked without the data leaving your computer.',
    ],
  },
];
