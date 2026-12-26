import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'iso20022-viewer',
  crate: 'sit-iso20022',
  glyph: 'pacs',
  hub: 'payments',
  name: 'ISO 20022 viewer',
  h1: 'ISO 20022 message viewer: pacs.008, pain.001, camt.053 and more',
  title: 'ISO 20022 Viewer: pacs.008, pain.001, camt.053 (offline)',
  description: 'Read pacs.008, pain.001, camt.053, pain.002 and other ISO 20022 messages as tables, with totals, IBAN and balance checks. Runs offline in your browser.',
  blurb: 'Read pacs, pain and camt messages as tables.',
  frameHeight: 760,
  intro: 'Paste an ISO 20022 payment or statement message to read it as tables instead of nested XML. For pacs.008 and pacs.009 credit transfers you get each transaction’s references, amount, parties and agents, and checks that the header count and total match. For pain.001 payment files it checks counts and control sums per payment block, IBAN check digits, BICs, dates and amounts. For camt.053 statements, camt.052 reports and camt.054 notifications you get balances and entries, and a check that opening balance plus booked entries equals the closing balance. pain.002 and pacs.002 status reports show each transaction’s status with its reason code explained. Any other message shows as a tree. Messages often contain customer names and accounts, so this tool runs entirely offline.',
  steps: [
    'Paste a message (with or without a business application header) or open a file. Samples of the common messages are one click away.',
    'Read the summary, the checks and the transaction or entry table.',
    'Open the tree to see every element.',
  ],
  faq: [
    ['Which messages and versions are supported?', 'pacs.008, pacs.009, pacs.002, pain.001, pain.002, camt.052, camt.053 and camt.054 are summarised. The viewer reads by element name, so it works across their common versions. Anything else shows as a tree.'],
    ['Does it validate against the XSD?', 'Not yet. It checks that the XML is well formed and runs the arithmetic and reference checks shown.'],
    ['Is it safe for production messages?', 'The page cannot make network requests, so the message never leaves your browser. Follow your employer’s data rules all the same.'],
  ],
  related: ['pain-001-validator', 'camt-053-to-csv', 'pain-002-viewer', 'ca-address-iso20022', 'mt940-to-csv', 'mt103-viewer', 'mt103-to-pacs008', 'ach-file-viewer', 'xml-formatter', 'iban-validator', 'bic-validator', 'rf-creditor-reference', 'sepa-creditor-identifier'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'ISO 20022 in brief',
    p: [
      'ISO 20022 is the international standard for financial messages. Payments systems around the world have moved to it, including cross-border bank payments and Canada\'s Lynx high-value system. Messages are XML documents whose names describe their purpose: pain for payment initiation from a customer to a bank, pacs for clearing and settlement between banks, and camt for cash management such as statements and reports. The digits that follow name the message and its version, so pacs.008.001.08 is version 8 of the bank-to-bank customer credit transfer.',
    ],
  },
  {
    h: 'The messages this viewer summarises',
    list: [
      'pain.001: a customer’s payment file to its bank, in payment blocks per account and execution date. The pain.001 validator page starts with a sample.',
      'pain.002 and pacs.002: status reports, saying which payments were accepted or rejected and why.',
      'camt.052 and camt.054: intraday reports and debit or credit notifications, read like statements.',
      'pacs.008: a credit transfer between financial institutions on behalf of customers. Each transaction has a debtor, a creditor, their accounts and their banks (agents).',
      'pacs.009: a credit transfer between financial institutions for their own account, where the parties are banks rather than customers.',
      'camt.053: an end-of-day account statement from a bank to its customer, with balances and the entries booked to the account.',
    ],
    p: ['Any other ISO 20022 message is still parsed and shown as a tree of elements, which is often enough to find a field quickly.'],
  },
  {
    h: 'The identifiers you will look for',
    list: [
      'MsgId identifies the message as a whole and is set by the sender.',
      'EndToEndId is set by the original payer and travels unchanged to the payee, so it is the reference to search for when tracing a payment.',
      'TxId is set by the first bank to identify the transaction between banks.',
      'UETR is a unique end-to-end transaction reference in UUID form (version 4, lower case). The viewer warns if one does not have that shape.',
    ],
    p: [],
  },
  {
    h: 'The checks',
    p: [
      'For credit transfers the viewer compares the number of transactions and the total amount declared in the group header with the transactions actually present. A mismatch is a common reason for rejection, and it is easy to introduce by editing a test file by hand. It also warns when a party\'s address is given only as free-text lines; many payment networks are phasing those out during 2025 and 2026 in favour of structured or hybrid addresses with at least a town and country.',
      'For statements it reconciles each account: the opening booked balance, plus booked credits, minus booked debits, should equal the closing booked balance. Pending entries are listed but left out of the sum, as they are not yet booked. It also checks the entry count against the statement summary when one is present. Amounts are added as exact decimals, not floating point, so a one-cent difference is a real difference.',
    ],
  },
  {
    h: 'Why offline matters here',
    p: [
      'Payment messages carry names, account numbers, addresses and remittance text. Pasting them into a website that uploads them can breach bank policy and privacy law. This viewer runs as WebAssembly in a sandboxed frame that cannot make network requests, so production files can be inspected without the data leaving your computer. Your organisation\'s own data handling rules still apply.',
    ],
  },
];
