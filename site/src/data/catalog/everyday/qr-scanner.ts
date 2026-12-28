import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'qr-scanner', crate: 'sit-qrscan', glyph: 'QR?', hub: 'everyday', name: 'QR code scanner', h1: 'Scan a QR code from an image',
  title: 'QR Code Scanner: Scan with Your Camera or from an Image',
  description: 'Scan a QR code with your camera or from a photo or screenshot: links, Wi-Fi details, contacts and text. Shows the real website before you visit. No upload.',
  blurb: 'Scan with the camera, or from a screenshot.', camera: true, frameHeight: 1023,
  intro: 'Scan a QR code with your camera, or read one from a picture you already have: a screenshot of a code someone sent you, a photo of a poster, a code on a PDF ticket, or a Wi-Fi sign. Press Use camera and point it at the code, or open the image, drop it here or paste a screenshot, and the tool shows what the code contains in plain words: the website it leads to, a Wi-Fi network and its password, a contact card, an email or a phone number. For links it shows the website name before you go there, which helps you spot a swapped code that leads to a fake site. Several codes in one picture are all read, and the camera picture or image never leaves your device.',
  steps: ['Press Use camera and point it at the code, or open a photo or screenshot, drop it onto the tool, or paste a screenshot. A sample Wi-Fi sign is loaded to try.', 'Read what the code contains, laid out in plain words.', 'For a link, check the website name before visiting it.', 'Copy the text or the details you need.'],
  faq: [
    ['Can I scan with my camera?', 'Yes. Press Use camera and allow it when your browser asks: the code is read from the live picture as soon as it is in view, and the camera turns off. The picture is read in this tab, a few times a second, and never recorded or sent anywhere. The camera is only asked for when you press the button, and it stops if you switch tabs. You can also open a photo or screenshot instead.'],
    ['Why was no code found?', 'The code may be blurry, cut off, too small in the picture or partly covered. Take a closer, sharper photo with the whole code and some space around it, or crop the screenshot.'],
    ['Is it safe to scan codes from strangers?', 'Reading a code is safe; visiting where it leads may not be. Check the website name shown here, and be wary of codes stuck over original ones on parking meters and posters.'],
    ['Is my picture uploaded?', 'No. Photos, screenshots and the camera picture are read in this tab.'],
  ],
  related: ['qr-code-generator', 'barcode-generator', 'url-encoder'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'What a QR code can contain', p: ['A QR code is just text, but apps recognise a few standard forms, and so does this scanner.'], list: ['Links: shown with the website name, which is what matters for safety.', 'Wi-Fi: network name, password and security type, ready to copy.', 'Contact cards (vCard and MeCard): name, phone, email and organisation.', 'Email, phone and SMS: the address or number and any prepared message.', 'Payment codes: shown as text, so you can check the details before paying.', 'Anything else: shown as plain text to copy.'] },
  { h: 'Spotting a malicious code', p: ['Fake QR stickers on parking meters, posters and restaurant tables send people to look-alike sites that take card details. Before you open a link, check the website name shown here: it should be the organisation’s real domain, not a near spelling, an unexpected country ending or a long random name. The scanner points out link shorteners and raw IP addresses, which hide where a link really goes.'] },
  { h: 'Getting a good read', p: ['Codes are found in photos at an angle, in inverted (light on dark) designs and at small sizes, and several codes in one picture are all listed with an outline on the image. If nothing is found, crop closer, make sure the whole square including the three corner markers is in the picture, and avoid glare. Very damaged codes may still fail; QR codes can only repair up to about 30% of damage.'] },
];
