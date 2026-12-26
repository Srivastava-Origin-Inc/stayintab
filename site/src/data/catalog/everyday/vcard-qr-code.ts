import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'vcard-qr-code', crate: 'sit-qr', ui: 'qr-code-generator', variantOf: 'qr-code-generator', preset: { kind: 'contact' },
  glyph: 'vCard', hub: 'everyday', name: 'vCard QR code', h1: 'vCard QR code generator (contact card)',
  title: 'vCard QR Code Generator: Contact Card QR, Free, No Upload',
  description: 'Make a QR code that saves your contact details to a phone: name, company, phone, email and website, as a vCard. For business cards and badges. No sign-up.',
  blurb: 'Scan to save your contact details.', frameHeight: 860,
  intro: 'Put a QR code on your business card, badge, email signature or stand, and anyone who scans it gets your name, company, job title, phone, email and website as a new contact, ready to save, with nothing to type. The code holds a vCard, the standard contact format every phone and email program understands, so it works without an app and without any web page in between: the details are in the code itself, which means it keeps working even if your website changes. Fill in what you want to share, scan the preview to check, and download it as PNG or SVG for print.',
  steps: [
    'Fill in your name and the details you want to share; leave the rest empty.',
    'Scan the preview with your phone and check the contact it offers to save.',
    'Download the SVG for printing, or the PNG for screens and email signatures.',
  ],
  faq: [
    ['Does it need an internet connection to scan?', 'No. The contact details are inside the code, so a phone can read them offline. Nothing points to a website that could go away.'],
    ['Why does the code get denser as I add details?', 'More text needs more squares. A code with fewer details is quicker to scan and can be printed smaller; leave out what people do not need.'],
    ['Can I add a photo?', 'No: a photo is far too large for a QR code.'],
  ],
  related: ['qr-code-generator', 'wifi-qr-code', 'whatsapp-qr-code'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'vCard in brief',
    p: [
      'A vCard is a block of text that starts with BEGIN:VCARD and lists contact fields, one per line: N for the name, ORG for the company, TEL, EMAIL and URL. Phones, Outlook, Gmail and Apple Contacts all import it. The text this page puts in the code is shown under the preview.',
    ],
  },
  {
    h: 'On a business card',
    list: [
      'Print the code at least 2 cm (about ¾ inch) across, with its white margin.',
      'Use the SVG file so the printer gets sharp edges at any size.',
      'Keep the details short: a code with name, phone and email scans faster than one with everything.',
      'Test a printed proof with two different phones before printing the whole batch.',
    ],
    p: [],
  },
];
