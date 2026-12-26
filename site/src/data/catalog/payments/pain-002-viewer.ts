import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'pain-002-viewer', crate: 'sit-iso20022', ui: 'iso20022-viewer', variantOf: 'iso20022-viewer', preset: { sample: 'pain.002 sample' },
  glyph: 'sts', hub: 'payments', name: 'pain.002 / pacs.002 viewer', h1: 'pain.002 and pacs.002 status report viewer',
  title: 'pain.002 and pacs.002 Viewer: Payment Status and Reasons',
  description: 'Read a pain.002 or pacs.002 payment status report: which payments were accepted or rejected, with reason codes like AC04 and AM04 explained.',
  blurb: 'Why a payment was rejected, in plain words.', frameHeight: 760,
  intro: 'After you send a payment file, your bank replies with a status report: a pain.002 to you as a customer, or a pacs.002 between banks. It says whether the whole file was accepted, partly accepted or rejected, and for each transfer gives a status such as ACCP or RJCT and a reason code such as AC04 or AM04. The codes are short and the XML is long. Paste the report here to see each transaction’s EndToEndId, status, amount and creditor, with the status and the reason written out in plain words, a count per status, and a check that those counts match the summary at the top of the report. Export the list as CSV to work through rejected payments with your team. The report stays in your browser.',
  steps: [
    'Paste the pain.002 or pacs.002, or open the XML file. A sample is loaded to try.',
    'Read the overall status, then the count per status.',
    'For rejected transactions, read the reason and fix the payment at its source before resending.',
  ],
  faq: [
    ['What is the difference between pain.002 and pacs.002?', 'pain.002 goes from a bank to its customer about a pain.001 the customer sent. pacs.002 goes between banks about a pacs.008 or another interbank message. Their status and reason codes are the same.'],
    ['Does ACCP mean the money has arrived?', 'No. ACCP means the bank accepted the instruction after its checks. ACSC means settlement on the debtor side is complete, and ACCC that the creditor’s account was credited. Not every bank sends all of these.'],
    ['A rejection reason is not explained. Why?', 'The page explains the common external codes. Banks also use proprietary codes and the full code list is long; the additional information text, shown with each reason, often says more.'],
    ['How do I match a rejection to my payment?', 'By the original EndToEndId, the reference your system put in the pain.001. The CSV includes it in the second column.'],
  ],
  related: ['iso20022-viewer', 'pain-001-validator', 'mt103-viewer'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Status codes',
    list: [
      'RCVD: received, nothing checked yet.',
      'ACTC: passed technical checks, such as the format and the schema.',
      'ACCP: passed the bank’s checks on you as a customer, such as limits and authorisation.',
      'ACSP: accepted, settlement in process. ACSC: settled on your side.',
      'ACCC: credited to the creditor’s account.',
      'PDNG: pending further checks. PART: some transactions accepted, some rejected.',
      'RJCT: rejected. The reason code says why.',
    ],
    p: [],
  },
  {
    h: 'Common reason codes',
    list: [
      'AC01, AC03: the account number is wrong or not valid. AC04: the account is closed. AC06: the account is blocked.',
      'AM04: insufficient funds. AM05 and DUPL: a duplicate payment.',
      'BE04: the creditor’s address is missing or wrong, increasingly common as banks require structured addresses.',
      'CH03: the execution date is too far in the future or the past. DT01: a date is not valid.',
      'FF01: the file or message format is not valid. RC01: a BIC is not valid.',
      'MS02, MS03: no reason given, by the customer or by the bank. NARR: see the text.',
    ],
    p: ['Reason codes come from the ISO 20022 external code lists, which are updated regularly; the explanations here are our own short summaries.'],
  },
  {
    h: 'Working through rejections',
    p: [
      'Sort the CSV by status and deal with RJCT first. Account and BIC problems need corrected details from the creditor; confirm them through a channel you already trust, since changed bank details are a common fraud. Format and date problems need fixing in the system that made the pain.001; run the corrected file through the pain.001 validator before resending, and keep the original EndToEndIds where your bank allows it so the history stays linked.',
    ],
  },
];
