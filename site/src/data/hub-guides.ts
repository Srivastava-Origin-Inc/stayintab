// The guide on each group page: which tool fits which job, and advice for choosing between them.
// Our own writing; statements about a tool must match that tool's page. Links are tool slugs, so a
// tool that is renamed or removed fails the build (see components/HubPage.astro).

import type { Hub } from './types.ts';

export interface HubGuide {
  choose: { need: string; slug: string; why: string }[]; // "which tool do I need?"
  sections: { h: string; p: string[] }[];
}

export const hubGuides: Record<Hub, HubGuide> = {
  developer: {
    choose: [
      { need: 'Find why JSON will not parse', slug: 'json-formatter', why: 'shows the exact line and column of the error, then formats or minifies.' },
      { need: 'See what changed between two API responses', slug: 'json-compare', why: 'lists each difference with its path and ignores key order.' },
      { need: 'Compare two configs, logs or contracts', slug: 'text-compare', why: 'marks added and removed lines, and the words that differ inside a line.' },
      { need: 'Move a config between YAML and JSON', slug: 'yaml-json', why: 'expands anchors and quotes strings that would change type.' },
      { need: 'Read what is inside a token', slug: 'jwt-decoder', why: 'shows the claims and expiry, and checks HMAC signatures.' },
      { need: 'Check a download against its checksum', slug: 'hash-generator', why: 'gives SHA-256, SHA-512, SHA-3, SHA-1 and MD5 at once.' },
      { need: 'Understand a cron schedule', slug: 'cron-expression', why: 'explains it in plain English and lists the next run times.' },
      { need: 'Make a long query readable', slug: 'sql-formatter', why: 'lays out PostgreSQL, MySQL and SQL Server without changing the SQL.' },
      { need: 'Test a pattern before using it', slug: 'regex-tester', why: 'highlights matches as you type and explains each piece.' },
    ],
    sections: [
      { h: 'Formatting, validating or comparing', p: [
        'A formatter changes only the layout, so use one when something is hard to read. A validator tells you whether it is correct at all: the JSON and XML formatters do both, and stop at the first mistake with its position.',
        'To find what changed, choose the comparison that understands your data. A plain text comparison reports every moved line, while JSON compare ignores key order and number formatting, because neither changes what the JSON means. Compare CSV, in the everyday tools, does the same for tables by matching rows on an ID.',
      ] },
      { h: 'Encoding, hashing and encryption are different things', p: [
        'Base64 and URL encoding only rewrite data so it survives being sent, and anyone can reverse them. A hash is one-way: it proves that a file or text has not changed, but cannot be turned back. A signed JWT is readable by everyone who has it; the signature only shows who made it. None of these hides a secret.',
      ] },
      { h: 'Why it matters where you paste', p: [
        'What people paste into developer tools is often live: tokens that still work, customer records from production, connection strings in a config file. Here each tool runs in a frame the browser blocks from making network requests, so that data has nowhere to go.',
      ] },
    ],
  },
  pdf: {
    choose: [
      { need: 'Do several things to one document', slug: 'pdf-workspace', why: 'arranges, edits, signs, redacts and compresses, then builds the file once.' },
      { need: 'Join files into one', slug: 'merge-pdf', why: 'combines PDFs in any order, with only the pages you want.' },
      { need: 'Get under an upload limit', slug: 'compress-pdf', why: 'shrinks the pictures inside the PDF and leaves the text sharp.' },
      { need: 'Sign and send back', slug: 'sign-pdf', why: 'places a typed, drawn or uploaded signature.' },
      { need: 'Fill in a form with fields', slug: 'fill-pdf-form', why: 'keeps the fields editable, or flattens them if an office asks.' },
      { need: 'Fill in a form without fields', slug: 'edit-pdf', why: 'lets you type and tick anywhere on the page.' },
      { need: 'Hide account numbers or names', slug: 'redact-pdf', why: 'removes the text underneath as well as covering it.' },
      { need: 'Search or copy from a scan', slug: 'ocr-pdf', why: 'adds an invisible layer of text over the scanned page.' },
      { need: 'Edit the wording in Word', slug: 'pdf-to-word', why: 'rebuilds paragraphs, headings and lists as a .docx.' },
      { need: 'Take pages out', slug: 'split-pdf', why: 'saves the pages you pick, or cuts a long file into parts.' },
    ],
    sections: [
      { h: 'Is your PDF text or a scan?', p: [
        'Try to select a sentence in it. If you can, the PDF holds real text: it can be searched, copied with PDF to text or turned into a Word document, and it is usually small already. If you cannot, each page is a picture. Run OCR first to make it searchable, and expect compression to save much more, because pictures take up most of the space.',
      ] },
      { h: 'The order to do things in', p: [
        'When a document needs several steps, arrange the pages first, then redact, then add text and signatures, then page numbers, then reduce the size, and set the password last. A password set early locks you out of the later steps. The PDF workspace always applies your changes in this order.',
      ] },
      { h: 'Covering is not redacting', p: [
        'A black or white box drawn over text hides it on screen, but the text stays in the file and can be copied out. Use Redact PDF for anything private: it replaces each page you mark with a picture of the page, with those areas painted black, and deletes that page’s original text. White-out in Edit PDF is for correcting a detail, not for hiding one.',
      ] },
    ],
  },
  image: {
    choose: [
      { need: 'Make photos smaller to send or upload', slug: 'compress-image', why: 'shows each file before and after, with the saving.' },
      { need: 'Make a passport or visa photo', slug: 'passport-photo', why: 'sizes your head to the rules, whitens the background and lays out a print sheet.' },
      { need: 'Meet an exact size in pixels', slug: 'resize-image', why: 'resizes and crops, with presets for social sites and passport photos.' },
      { need: 'Open a WebP or AVIF somewhere that refuses it', slug: 'convert-image', why: 'converts many files at once to JPG, PNG, WebP or ICO.' },
      { need: 'Cut out a person or product', slug: 'remove-background', why: 'finds the subject and saves a transparent PNG.' },
      { need: 'Use your signature in documents', slug: 'transparent-signature', why: 'lifts the ink off a photo of paper, shadows included.' },
      { need: 'Remove location before sharing', slug: 'remove-exif', why: 'shows what a photo reveals, then strips it without losing quality.' },
      { need: 'Hide faces in a group photo', slug: 'blur-face', why: 'finds faces for you and blurs, pixelates or covers them.' },
      { need: 'Copy the text out of a screenshot', slug: 'image-to-text', why: 'reads printed text in several languages.' },
      { need: 'Mark photos as yours', slug: 'watermark-image', why: 'puts text or a logo on a whole batch.' },
    ],
    sections: [
      { h: 'Which format to choose', p: [
        'JPG suits photos: small files that open everywhere, but no transparency. PNG suits screenshots, logos and anything with text or a clear background, because nothing is lost when it is saved. WebP is often smaller than both and works in current browsers, though some apps and upload forms still refuse it. SVG is a drawing, not a grid of pixels, so export it to PNG at the size you need.',
      ] },
      { h: 'Resize first, then compress', p: [
        'A phone photo is often several thousand pixels wide, far more than a form or web page shows. Reducing the width usually saves more than lowering the quality, and looks better. If a form gives an exact limit, the pages for 20 KB, 50 KB and 100 KB look for the best quality that fits.',
      ] },
      { h: 'What a photo says about you', p: [
        'Photos can carry the place they were taken, the time and the phone model. Remove EXIF deletes that hidden data. It does not change the picture itself, so blur faces, number plates and addresses separately, and use a solid cover for text that must never be read.',
      ] },
    ],
  },
  everyday: {
    choose: [
      { need: 'Bill a client', slug: 'invoice-generator', why: 'makes a PDF invoice with tax and payment details, without an account.' },
      { need: 'Trim a song, voice memo or podcast clip', slug: 'mp3-cutter', why: 'cuts MP3s without re-encoding, so nothing is lost.' },
      { need: 'Share Wi-Fi, a link or a contact card', slug: 'qr-code-generator', why: 'makes a code that never expires and is not tracked.' },
      { need: 'See where a QR code leads first', slug: 'qr-scanner', why: 'reads it from a photo or screenshot and names the website.' },
      { need: 'Label a product', slug: 'barcode-generator', why: 'makes EAN, UPC, Code 128 and Code 39 with the check digit worked out.' },
      { need: 'Stay under a word or character limit', slug: 'word-counter', why: 'counts as you type, with reading time.' },
      { need: 'Fix capital letters', slug: 'case-converter', why: 'switches between title, sentence, upper, lower and code cases.' },
      { need: 'Clean up a list', slug: 'remove-duplicate-lines', why: 'keeps one copy of each line, in order.' },
      { need: 'Compare two exports of a list', slug: 'compare-csv', why: 'matches rows by ID and shows the cells that changed.' },
      { need: 'Open a CSV in Excel without damage', slug: 'csv-to-excel', why: 'keeps leading zeros and long numbers.' },
      { need: 'Make a fair random choice', slug: 'spin-the-wheel', why: 'picks from your own list of names or options.' },
    ],
    sections: [
      { h: 'Working with lists and spreadsheets', p: [
        'For a simple list with one item on each line, use Sort lines and Remove duplicate lines. For a table, use the CSV tools instead: they understand columns, so you can match rows on an email address or ID even when the rest differs.',
        'Opening a CSV directly in Excel can damage it. Postal codes such as 02134 lose their zero, and long account numbers turn into 4.1E+15. CSV to Excel keeps both as they were written.',
      ] },
      { h: 'QR codes and barcodes are not the same', p: [
        'A shop’s till reads a barcode such as EAN-13 or UPC-A, which holds only a product number. A QR code holds text a phone can act on, such as a web address or Wi-Fi password. Print a small test and scan it before ordering labels or posters.',
      ] },
      { h: 'Private lists stay private', p: [
        'Mailing lists, class names and customer exports are personal information. These tools work on them inside your browser tab, so the list is not handed to another company just to sort it.',
      ] },
    ],
  },
  calculators: {
    choose: [
      { need: 'Know what a salary leaves after tax', slug: 'income-tax-calculator', why: 'covers federal and provincial tax, CPP and EI for 2026.' },
      { need: 'Turn an hourly wage into a paycheque', slug: 'take-home-pay-calculator', why: 'gives net pay by week, two weeks, month and year.' },
      { need: 'Plan a home purchase in Canada', slug: 'mortgage-calculator', why: 'uses Canadian compounding, mortgage insurance and accelerated payments.' },
      { need: 'Compare car or personal loans', slug: 'loan-calculator', why: 'shows total interest and what extra payments save.' },
      { need: 'Add or take off sales tax', slug: 'sales-tax-calculator', why: 'handles GST, HST, PST and QST in every province.' },
      { need: 'Find your TFSA room', slug: 'tfsa-calculator', why: 'adds up each year’s limit since you turned 18.' },
      { need: 'See what an RRSP contribution saves', slug: 'rrsp-calculator', why: 'works out the drop in your 2026 income tax.' },
      { need: 'Count days to a deadline', slug: 'date-difference-calculator', why: 'counts calendar or business days, and adds days to a date.' },
      { need: 'Find a meeting time across cities', slug: 'time-zone-converter', why: 'lines up everyone’s working hours, daylight saving included.' },
      { need: 'Work out any percentage', slug: 'percentage-calculator', why: 'covers percent of, change, increase and decrease.' },
    ],
    sections: [
      { h: 'Made for Canada where it matters', p: [
        'Many calculators online assume US rules. Fixed-rate mortgages in Canada are compounded twice a year, not monthly, so a US calculator slightly overstates the payment. Sales tax depends on the province, and pay is reduced by CPP and EI as well as income tax. The tax and savings calculators here use Canada Revenue Agency figures for 2026. Income tax for Quebec is not included, because Quebec runs its own system.',
      ] },
      { h: 'TFSA or RRSP?', p: [
        'An RRSP contribution lowers your taxable income now, and withdrawals are taxed later. A TFSA gives no refund, but growth and withdrawals are tax-free. An RRSP tends to suit people who expect a lower tax rate in retirement than today. Try the same amount in both calculators to see the difference for your income.',
      ] },
      { h: 'Use the result as an estimate', p: [
        'These calculators are for planning, not financial or tax advice. Your own credits, deductions, benefits and lender’s terms change the final figure, so confirm it before you sign or file. What you type, such as your salary or mortgage, stays in your browser.',
      ] },
    ],
  },
  payments: {
    choose: [
      { need: 'Check an IBAN before sending', slug: 'iban-validator', why: 'tests the country, length and check digits, and shows the digits it expected.' },
      { need: 'Read a BIC or SWIFT code', slug: 'bic-validator', why: 'splits it into its parts and flags test codes.' },
      { need: 'Set up a Canadian direct deposit or payroll file', slug: 'canadian-routing-number', why: 'converts transit and institution numbers between the cheque and electronic forms.' },
      { need: 'Check a US routing number', slug: 'aba-routing-number', why: 'tests the check digit and explains the Federal Reserve prefix.' },
      { need: 'Put a payment reference on an invoice', slug: 'rf-creditor-reference', why: 'makes an RF reference from your invoice number, or checks one.' },
      { need: 'Check who is collecting a SEPA direct debit', slug: 'sepa-creditor-identifier', why: 'tests the creditor identifier’s country and check digits.' },
      { need: 'Check a card, SIN or IMEI for typing mistakes', slug: 'luhn-check', why: 'tests the last digit and works out the right one.' },
      { need: 'Check a Canadian direct deposit (EFT) file before sending it', slug: 'cpa-005-file-viewer', why: 'reads a CPA 005 file and checks counts, dates, transit numbers and trailer totals.' },
      { need: 'Check a US payroll or vendor payment file before sending it', slug: 'ach-file-viewer', why: 'reads a NACHA ACH file and recomputes every count, total and entry hash.' },
      { need: 'Turn an MT940 bank statement into a spreadsheet', slug: 'mt940-to-csv', why: 'exports the entries as CSV and checks that the balances add up.' },
      { need: 'Read a SWIFT MT103 payment', slug: 'mt103-viewer', why: 'names every field and checks the rules banks reject payments for.' },
      { need: 'Check a pain.001 payment file before uploading it', slug: 'pain-001-validator', why: 'checks counts, control sums, IBANs, BICs and dates per payment block.' },
      { need: 'See an MT103 as an ISO 20022 pacs.008', slug: 'mt103-to-pacs008', why: 'converts it to a draft pacs.008, shows the mapping and flags what needs review.' },
      { need: 'Read a pacs.008, pacs.009 or camt.053 message', slug: 'iso20022-viewer', why: 'shows it as tables and checks totals and balances.' },
      { need: 'Structure a Canadian address', slug: 'ca-address-iso20022', why: 'splits it into ISO 20022 fields with the XML ready to paste.' },
    ],
    sections: [
      { h: 'What a valid result does and does not mean', p: [
        'Check digits catch typing mistakes: those in IBANs, US routing numbers, RF references and SEPA creditor identifiers, and the Luhn digit at the end of a card number. Canadian routing numbers and BICs have no check digit at all, so only their format can be tested. Passing means the number is well formed, not that the account or card exists, is open or belongs to the person you expect. Confirm new payment details with the recipient, using a phone number you already trust.',
      ] },
      { h: 'When a payment message does not add up', p: [
        'Open it in the ISO 20022 viewer first. For credit transfers it compares the header’s count and total with the transactions; for camt.053 statements it checks that the opening balance plus the booked entries equals the closing balance. If the file will not open at all, the XML formatter in the developer tools shows where the XML is broken.',
      ] },
      { h: 'Checking a payment file before it goes to the bank', p: [
        'Every bulk payment format repeats its totals in a control record: the ACH batch and file control, the CPA 005 trailer, the pain.001 group header and payment blocks. The file viewers recompute those totals from the payments themselves and report any difference, along with records of the wrong length, bad routing numbers or IBANs, and dates that do not exist. Run a file through the matching viewer whenever it has been edited by hand or produced by a new system, and export the payments as CSV for whoever approves the run.',
      ] },
      { h: 'Test data without real accounts', p: [
        'The IBAN and Luhn tools can make synthetic numbers with correct check digits for testing. The Luhn generator will not make numbers in payment card ranges; use the test cards your payment provider publishes.',
      ] },
      { h: 'Safe for customer data', p: [
        'Payment files hold names, addresses and account numbers. Every tool here runs in a frame the browser blocks from the network, so a message can be checked without giving it to another website. Follow your employer’s own rules on handling it too.',
      ] },
    ],
  },
};

// Hubs whose tools are shown in groups, in this order (HubPage.astro). The single-job pages listed
// here (Stopwatch, Flip a coin) get a card of their own, since many people search for them by name.
export const hubGroups: Partial<Record<Hub, { name: string; slugs: string[] }[]>> = {
  everyday: [
    { name: 'Text', slugs: ['word-counter', 'case-converter', 'find-and-replace', 'sort-lines', 'remove-duplicate-lines', 'fancy-text-generator', 'lorem-ipsum-generator', 'typing-test'] },
    { name: 'Spreadsheets', slugs: ['csv-to-excel', 'excel-to-csv', 'compare-csv', 'merge-csv', 'remove-duplicate-rows'] },
    { name: 'QR codes and barcodes', slugs: ['qr-code-generator', 'wifi-qr-code', 'qr-scanner', 'barcode-generator'] },
    { name: 'Timers and random picks', slugs: ['online-timer', 'stopwatch', 'countdown-timer', 'spin-the-wheel', 'random-number-generator', 'dice-roller', 'flip-a-coin'] },
    { name: 'Documents and audio', slugs: ['invoice-generator', 'mp3-cutter'] },
  ],
};
