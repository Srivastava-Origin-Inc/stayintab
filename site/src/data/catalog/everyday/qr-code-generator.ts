import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'qr-code-generator',
  crate: 'sit-qr',
  glyph: 'QR',
  hub: 'everyday',
  name: 'QR code generator',
  h1: 'QR code generator',
  title: 'Free QR Code Generator: Links, Wi-Fi, Contacts, No Tracking',
  description: 'Make QR codes for links, Wi-Fi, contacts, email, phone and SMS. Static codes that never expire, PNG or SVG download, no sign-up and no scan tracking.',
  blurb: 'Links, Wi-Fi, contacts. PNG or SVG, never expires.',
  frameHeight: 760,
  intro: 'Make a QR code for a web link, a Wi-Fi network, a contact card, an email, a phone number or a text message. The code updates as you type and downloads as a sharp PNG for print or an SVG that scales to any size. These are static codes: the text itself is inside the code, not a short link through our server, so they never expire, never stop working if a subscription lapses, and nobody counts or tracks who scans them. You can change colours and the error correction level, and the tool warns you when a colour choice or a small margin would make the code hard to scan. What you type, including Wi-Fi passwords, stays in this tab.',
  steps: [
    'Choose what the code is for: Link, Text, Wi-Fi, Contact, Email, Phone or SMS.',
    'Fill in the details. The preview updates as you type.',
    'Optionally pick colours and an error correction level. Keep a dark code on a light background.',
    'Download PNG for documents and print, or SVG for designers and large signs.',
    'Scan the preview with your phone camera before you print it.',
  ],
  table: {
    caption: 'Error correction levels',
    head: ['Level', 'Use it when'],
    rows: [
      ['L, about 7% recoverable', 'Screens and clean prints where the smallest, simplest code matters'],
      ['M, about 15% (default)', 'Most uses: flyers, menus, business cards'],
      ['Q, about 25%', 'Codes that may get scuffed, folded or printed on textured paper'],
      ['H, about 30%', 'Stickers outdoors, or when a small logo will be placed over the middle'],
    ],
  },
  faq: [
    ['Do these QR codes expire?', 'No. The link or text is stored in the code itself, so it works for as long as the printed code is readable. Codes from services that send you through their own short link stop working when that service or your plan ends.'],
    ['Can I track how many people scanned it?', 'Not with a static code, and that is deliberate: a scan goes straight to your link. If you need counts, point the code at a link with your own analytics, such as a UTM-tagged URL.'],
    ['Is my Wi-Fi password sent anywhere?', 'No. The code is made by WebAssembly inside the page, which is blocked from making network requests. The password is only inside the image you download.'],
    ['What size should I print it?', 'At least 2 cm (0.8 in) wide for a code read from arm’s length, and about one tenth of the scanning distance for posters. Keep the white margin around it.'],
  ],
  related: ['wifi-qr-code', 'vcard-qr-code', 'whatsapp-qr-code', 'word-counter', 'url-encoder', 'password-generator', 'barcode-generator', 'qr-scanner'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'What each type of code does',
    p: ['A QR code is only text. What a phone does with it depends on how that text starts, so each type here writes the format phone cameras recognise:'],
    list: [
      'Link: the address itself. Phones offer to open it in the browser. Include https:// so it is recognised as a link everywhere.',
      'Wi-Fi: WIFI:T:WPA;S:name;P:password;; Phones offer to join the network without typing the password. Special characters in the name or password are escaped for you.',
      'Contact: a vCard 3.0 card with name, company, title, phone, email and website. Phones offer to save it to contacts.',
      'Email: a mailto: link with the subject and message filled in. The phone opens a draft; nothing is sent until the person taps send.',
      'Phone: a tel: link that offers to call the number. Use the international format, such as +1 555 0100, for codes seen abroad.',
      'SMS: SMSTO:number:message, which opens a text message ready to send.',
      'Text: anything else, shown as plain text. Useful for table numbers, serial numbers or a short note.',
    ],
  },
  {
    h: 'Making a code that scans first time',
    p: [
      'Scanners need contrast and a quiet margin. Keep the code dark on a light background: many phone cameras and older scanners cannot read light-on-dark codes, so the tool warns you if you invert the colours. Keep the margin at 4 modules (the default) when the code is printed on a busy background, and do not crop it in a design tool.',
      'Shorter content makes a smaller, simpler code that scans from further away. A link such as https://example.com/menu is far easier to scan than one with long tracking parameters. The line under the preview shows the version (1 is the smallest, 40 the largest) and the number of modules across; when that number climbs above 50 or so, print the code larger.',
      'Error correction adds redundant data so a code still scans when part of it is dirty, torn or covered. Higher levels make the code denser. Medium suits most uses; choose High if you plan to put a small logo in the middle, and test the result.',
    ],
  },
  {
    h: 'PNG or SVG',
    p: [
      'PNG is a picture made of pixels. It works everywhere: Word, Google Docs, email, slides, label printers. Choose 1024 or 2048 pixels for print so edges stay sharp. SVG is a vector drawing that stays crisp at any size, which designers and sign makers prefer, and it is a very small file. Both are drawn with square modules and exact edges, with no blur.',
    ],
  },
  {
    h: 'Static codes and privacy',
    p: [
      'Many QR sites make “dynamic” codes: the code holds their short link, which forwards to yours. That lets them count scans, but the code stops working if the service shuts down or your plan ends, and every scan passes through their server. The codes made here are static: the link or text is inside the code. Nothing is counted, nothing expires, and your Wi-Fi password or contact details are never sent anywhere. The code is made by WebAssembly in a sandbox with no network access.',
      'If you need scan counts, put a link you control in the code, for example one with UTM parameters that your own analytics already reads.',
    ],
  },
];
