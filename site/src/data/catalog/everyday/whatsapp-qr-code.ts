import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'whatsapp-qr-code', crate: 'sit-qr', ui: 'qr-code-generator', variantOf: 'qr-code-generator', preset: { kind: 'whatsapp' },
  glyph: 'WA', hub: 'everyday', name: 'WhatsApp QR code', h1: 'WhatsApp QR code generator',
  title: 'WhatsApp QR Code Generator: Start a Chat by Scanning, Free',
  description: 'Make a QR code that opens a WhatsApp chat with your number, with an optional message already typed. For shops, flyers and cards. Free, no upload.',
  blurb: 'Scan to start a WhatsApp chat.', frameHeight: 820,
  intro: 'Print a code that opens a WhatsApp chat with you when scanned: customers do not need to save your number first, and you can have a first message typed for them, such as “I would like to order”. Enter your number with its country code and an optional message, check the preview with your phone, and download it as PNG or SVG for your shop window, menu, flyer or packaging. The code holds a click-to-chat link of the form wa.me/your-number, the format WhatsApp itself documents, so it works with WhatsApp and WhatsApp Business alike.',
  steps: [
    'Type your WhatsApp number with the country code, such as +1 555 0100; spaces and dashes are fine.',
    'Optionally type the message people will see ready to send.',
    'Scan the preview to check it opens a chat with you.',
    'Download and print.',
  ],
  faq: [
    ['Why must the number include the country code?', 'The link uses the international form of the number. Without the country code, WhatsApp cannot tell which country the number is in.'],
    ['Does the person need to save my number?', 'No. Scanning opens a chat with you straight away; they can save you afterwards.'],
    ['Can I change the message later?', 'The message is part of the code, so a new message needs a new code. The number stays the same.'],
  ],
  related: ['qr-code-generator', 'vcard-qr-code', 'wifi-qr-code'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How the link works',
    p: [
      'WhatsApp’s click-to-chat links look like https://wa.me/15550100?text=Hello. The number is written in international form with digits only: no plus sign, spaces, brackets or leading zeros. The message is optional and is encoded so spaces and punctuation survive. The page builds this link from what you type and shows it under the preview.',
    ],
  },
  {
    h: 'Using it for a business',
    list: [
      'Put the code where people already think of contacting you: the shop window, the receipt, the delivery bag.',
      'A prepared message, such as “I would like to book a table for”, tells you why they are writing.',
      'Say what it does next to the code: “Scan to chat on WhatsApp”.',
    ],
    p: [],
  },
];
