import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'wifi-qr-code', crate: 'sit-qr', ui: 'qr-code-generator', variantOf: 'qr-code-generator', preset: { kind: 'wifi' },
  glyph: 'WiFi', hub: 'everyday', name: 'Wi-Fi QR code', h1: 'Wi-Fi QR code generator',
  title: 'Wi-Fi QR Code Generator: Guests Join Without Typing, No Upload',
  description: 'Make a QR code that joins your Wi-Fi when scanned: network name, password and security type. Print it for guests. Your password never leaves this tab.',
  blurb: 'Scan to join the Wi-Fi, no typing.', frameHeight: 820,
  intro: 'Guests scan it with their phone camera and join your network, without asking for the password or typing it wrong. Enter the network name (SSID) exactly as it appears in the Wi-Fi list, the password, and the security type, usually WPA, and the code updates as you type. Download it as a PNG to print, or as an SVG that stays sharp at any size for a sign or table tent. Built-in cameras on iPhone and Android recognise Wi-Fi codes directly. A Wi-Fi password is exactly what you should not paste into a website: here the code is made in your browser, in a frame that cannot send anything over the network.',
  steps: [
    'Type the network name exactly, including capitals and spaces.',
    'Type the password and choose the security type (WPA covers WPA2 and WPA3).',
    'Scan the preview with your phone to check it joins.',
    'Download the PNG or SVG and print it.',
  ],
  faq: [
    ['Do guests need an app?', 'No. The camera app on current iPhones and Android phones offers to join the network when it sees a Wi-Fi code.'],
    ['What if I change the password?', 'Make a new code: the password is written into the code itself, so the old one stops working.'],
    ['Is it safe to print my password like this?', 'Anyone who can scan the code can join, the same as anyone who can read the password on a card. For a café or office, use a separate guest network.'],
    ['Does it work for hidden networks?', 'Yes: tick Hidden network so the phone looks for it by name.'],
  ],
  related: ['qr-code-generator', 'vcard-qr-code', 'password-generator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'What is inside a Wi-Fi QR code',
    p: [
      'The code holds a short line of text in a format phones recognise: WIFI:T:WPA;S:network name;P:password;; with the security type, network name and password. Special characters such as semicolons and commas in the name or password are escaped, so they are read correctly. You can see the exact text under the preview.',
    ],
  },
  {
    h: 'Printing it well',
    list: [
      'Print at least 3 cm (just over an inch) across for a table card, larger for a wall sign read from further away.',
      'Keep the white margin around the code: phones need it to find the edges.',
      'Dark code on a light background scans best; avoid light colours for the code itself.',
      'Write the network name next to it, so people know which network they are joining.',
    ],
    p: [],
  },
];
