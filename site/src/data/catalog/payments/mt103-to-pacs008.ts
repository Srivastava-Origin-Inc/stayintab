import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'mt103-to-pacs008',
  crate: 'sit-swift',
  glyph: 'MX',
  hub: 'payments',
  name: 'MT103 to pacs.008',
  h1: 'MT103 to pacs.008 converter',
  title: 'MT103 to pacs.008 Converter (MT to MX), Offline',
  description: 'Convert a SWIFT MT103 into a draft ISO 20022 pacs.008 message, with every field mapping shown and the gaps you must fill flagged. Runs offline.',
  blurb: 'Turn an MT103 into a draft pacs.008.',
  frameHeight: 1340,
  intro: 'Paste an MT103 to get the same payment as an ISO 20022 pacs.008.001.08 message, the format cross-border payments on SWIFT use under CBPR+. Reference, UETR, value date and amount, instructed amount and exchange rate, charge bearer and charges, the sending and receiving banks, debtor, creditor, their accounts and banks, an intermediary, and the remittance text are all carried over, and a table shows which MT field went where. MT and MX do not map one to one, so the converter also lists what needs a person: free-text addresses that CBPR+ no longer accepts on their own, fields given by name instead of BIC, sender-to-receiver instructions in field 72, and regulatory reporting. Use it to build test messages, to see how an archived payment would look in ISO 20022, or to learn the mapping. Nothing you paste leaves this tab.',
  steps: [
    'Paste an MT103, ideally with its {1:} {2:} {3:} blocks so the banks and UETR carry over.',
    'Read the list of things to review, then the XML.',
    'Copy the XML or download it, and open it in the ISO 20022 viewer to read it back as tables.',
  ],
  faq: [
    ['Is the result ready to send?', 'Treat it as a draft. It is well formed and follows the common mapping, but CBPR+ rules go further than any automatic conversion can: structured addresses, purpose and regulatory codes, and your bank’s market practice. Review everything flagged before using it for real.'],
    ['Why is EndToEndId NOTPROVIDED?', 'An MT103 has no separate end-to-end reference; field 20 is the sending bank’s own reference, which becomes the instruction ID. CBPR+ uses NOTPROVIDED when the originator gave no end-to-end reference.'],
    ['How are charges mapped?', 'OUR becomes DEBT, SHA becomes SHAR and BEN becomes CRED. Each 71F charge becomes a ChrgsInf entry with the sending bank as agent, and 71G one with the receiving bank.'],
    ['What about the address of a 50K or 59 party?', 'Free-format lines become AdrLine elements, because the converter cannot know which line is the town. Since November 2026 CBPR+ no longer accepts address lines alone, so add at least the town and country. A 50F or 59F party, which numbers its lines, converts to town and country directly.'],
  ],
  related: ['mt103-viewer', 'iso20022-viewer', 'ca-address-iso20022', 'bic-validator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'The main mappings',
    list: [
      ':20: sender’s reference → MsgId and InstrId.',
      'UETR from block 3 → PmtId/UETR.',
      ':32A: → IntrBkSttlmDt and IntrBkSttlmAmt; :33B: → InstdAmt; :36: → XchgRate.',
      ':50a: → Dbtr and DbtrAcct; :52A: → DbtrAgt; :56A: → IntrmyAgt1; :57A: → CdtrAgt; :59a: → Cdtr and CdtrAcct.',
      ':70: → RmtInf/Ustrd, up to 140 characters.',
      ':71A: → ChrgBr; :71F: and :71G: → ChrgsInf.',
      'Block 1 and block 2 banks → InstgAgt and InstdAgt.',
    ],
    p: [],
  },
  {
    h: 'What does not map by itself',
    p: [
      'Field 72 carries coded and free-text instructions between banks, which in pacs.008 are split across several elements depending on their meaning. Field 77B holds regulatory reporting, which has its own structure in ISO 20022. Banks given as name and address (options B, C and D) need their identifiers checked. The converter flags each of these instead of guessing.',
    ],
  },
  {
    h: 'Addresses after November 2026',
    p: [
      'ISO 20022 lets an address be fully structured (street, building number, postcode, town, country in their own elements) or hybrid (town and country structured, the rest in up to two address lines). CBPR+ stopped accepting addresses made only of free lines in November 2026. MT103 addresses are mostly free lines, so most converted messages need the town and country added; the Canadian address tool shows the structured form for Canadian addresses.',
    ],
  },
];
