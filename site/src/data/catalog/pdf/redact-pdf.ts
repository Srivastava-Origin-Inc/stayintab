import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'redact-pdf', crate: 'sit-pdf', glyph: 'RDCT', hub: 'pdf', name: 'Redact PDF', h1: 'Redact a PDF: black out private information for good',
  title: 'Redact PDF Free: Black Out Text Permanently, No Upload',
  description: 'Permanently black out account numbers, SINs and emails in a PDF. Find text to mark automatically; the hidden text is removed, not just covered.',
  blurb: 'Black out private details permanently.', frameHeight: 1180, modules: ['/sandbox/pdfjs-boot.mjs'],
  intro: 'Before you send a bank statement, pay stub, tax slip, medical letter or contract to a landlord, lender or company, you often want to hide some of it: account numbers, your Social Insurance Number, other people’s names, balances, addresses. Drawing a black box in a normal PDF editor is not enough, because the text underneath stays in the file and can be copied out. This tool removes it: each page you mark is replaced with a picture of the page with the areas painted black, and the original text, fonts and form fields of that page are deleted. It can find words, email addresses, phone numbers and long account-style numbers for you on every page. The document is processed in your browser and never uploaded, which is the whole point of redacting it.',
  steps: ['Open the PDF. A sample statement, with its account number already marked, is loaded to try.', 'Type words or numbers and press Find and mark, or use the buttons to find all email addresses, phone numbers or long numbers. Drag on the page to draw boxes by hand.', 'Go through every page and adjust or remove boxes.', 'Click Redact and download. The tool checks that the redacted pages contain no text before saving.'],
  faq: [
    ['Why do redacted pages lose their selectable text?', 'Because that is what makes the redaction safe. The page becomes a picture at about 200 dpi, so it looks the same and prints well, but there is no text left on it to copy or search, including what was under the boxes. Pages you did not mark are kept exactly as they were.'],
    ['Does it find everything automatically?', 'It finds what you search for in the PDF’s text, on every page. It cannot find text inside scanned pages, which are pictures, so draw boxes on those by hand, and always check every page before sending.'],
    ['What about the title, author and hidden data?', 'With the option ticked, document properties such as title and author are removed. Comments and form fields on redacted pages are removed with the page content. Bookmark titles are kept, so check them if they contain names.'],
    ['Is my document uploaded?', 'No. Redaction happens in this tab, which has no network access.'],
  ],
  related: ['pdf-metadata', 'edit-pdf', 'delete-pdf-pages', 'protect-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Why black boxes are not enough', p: ['Many leaks happen because someone drew black rectangles over text in a PDF editor or covered it with a highlight. The text is still there underneath: anyone can select and copy it, or remove the boxes. Proper redaction removes the content itself. This tool does that by replacing each marked page with a flattened picture of it, then deleting everything the page used to contain, and finally checking that no text remains on those pages.'] },
  { h: 'What to look for before sending', p: ['Go through the document with the recipient in mind and hide anything they do not need, such as:'], list: ['Account, card, transit and branch numbers on statements and cheques.', 'Social Insurance Number, health card, driver’s licence and passport numbers.', 'Dates of birth, home addresses, phone numbers and email addresses.', 'Balances, salaries and transactions that are not needed.', 'Names of other people, such as family members or other customers.', 'Signatures, which can be copied.'] },
  { h: 'Tips', p: ['Use Find and mark for anything that appears more than once, then page through the whole document. Marks are slightly larger than the words to cover descenders and accents. If only some pages matter, delete the rest with Delete PDF pages first. Redaction cannot be undone in the downloaded file, so keep your original somewhere safe.'] },
];
