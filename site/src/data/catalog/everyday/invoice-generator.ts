import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'invoice-generator', crate: 'sit-pdf',
  glyph: 'INV', hub: 'everyday', name: 'Invoice generator', h1: 'Free invoice generator',
  title: 'Free Invoice Generator: PDF Invoices, No Sign-up, No Upload',
  description: 'Make a professional PDF invoice in your browser: line items, tax, discount and payment notes, in any currency. No account, no watermark, nothing uploaded.',
  blurb: 'PDF invoices with tax, no sign-up.', frameHeight: 1100,
  intro: 'Fill in your business details, your client, the work and the prices, and download a clean PDF invoice ready to email. Line totals, subtotal, discount, tax and the amount due are worked out as you type, in exact cents rather than rounded decimals. Choose the currency, name the tax (HST, GST, VAT or sales tax) and its rate, add payment details and notes, and pick Letter or A4 paper. Tick one box and your own details, tax and notes are remembered in this browser, with the next invoice number ready for next time. There is no account and no watermark, and your clients and amounts never leave your device: the invoice is made in this tab.',
  steps: [
    'Replace the sample with your business details and your client’s.',
    'Add a line for each product or piece of work: description, quantity and unit price.',
    'Set the currency, the tax name and rate, and any discount.',
    'Download the PDF invoice. Tick “Remember my business details” to start faster next time.',
  ],
  faq: [
    ['Is it really free?', 'Yes, with no account, limit or watermark. The page may show ads around the tool, never on your invoice.'],
    ['Where are my invoices stored?', 'Nowhere but your own computer: the PDF is saved where your browser saves downloads. If you tick Remember, only your own business details, tax setting, notes and next invoice number are kept, in this browser’s storage, never your clients or amounts.'],
    ['How is tax worked out?', 'The tax rate is applied to the subtotal after any discount, and rounded to the cent once, on the total. If you charge different taxes on different lines, or must show taxes separately (such as GST and PST), make separate invoices or check with your accountant how to present them.'],
    ['Which characters can I use?', 'Latin letters with accents, digits, punctuation and the €, £ and ¥ signs. Other scripts cannot be shown in the PDF’s standard fonts; the page warns you if you use them.'],
  ],
  related: ['sales-tax-calculator', 'hst-calculator', 'sign-pdf', 'merge-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'What an invoice should include',
    list: [
      'Your business name and address, and your tax registration number if you charge sales tax.',
      'The client’s name and address.',
      'A unique invoice number, and the invoice date.',
      'A description of each product or service, with quantity, unit price and line total.',
      'The subtotal, each tax with its rate and amount, and the total due.',
      'When and how to pay: the due date and your payment details.',
    ],
    p: ['Tax authorities set their own rules for what a tax invoice must show, often depending on the amount. Check the rules where you are registered.'],
  },
  {
    h: 'Invoice numbers',
    p: [
      'Each invoice needs a number that is never reused, and most accountants expect them to run in order. A prefix and a padded number, such as INV-0001, sorts correctly and leaves room to grow. With Remember ticked, the number goes up by one each time you download an invoice, so the next one is ready.',
    ],
  },
  {
    h: 'Sending and getting paid',
    p: [
      'Email the PDF rather than a link to an online invoice: your client keeps a copy, and nothing about the job sits on someone else’s server. Payment terms such as “due in 30 days” and clear payment details in the notes get invoices paid sooner. To sign an invoice, open the PDF in Sign PDF.',
    ],
  },
  {
    h: 'Why make it here',
    p: [
      'Online invoice makers usually keep every invoice, client and amount in their account system. That is convenient, and also a record of your business that lives with someone else. This one works like a desktop program in a browser tab: the PDF is made on your device by code that is blocked from sending anything over the network.',
    ],
  },
];
